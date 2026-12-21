import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAiAdapter, getAiCircuitStatus, resetAiCircuitForTests } from '../api/_lib/ai-adapter.js';
import { extractNavDirective, runAssistantStream, runNotesAudioTranscribe, runNotesFlow, sanitizeNavRoute } from '../api/_lib/assistant-engine.js';

describe('Bidirectional Gemini <-> Groq circuit breaker & AI Note-Taker flow', () => {
  beforeEach(() => {
    resetAiCircuitForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    resetAiCircuitForTests();
  });

  it('routes to Gemini first, auto-fails over to Groq on Gemini quota exhaustion, and fails back to Gemini if Groq runs out of credits', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'fake-gemini-key');
    vi.stubEnv('GROQ_API_KEY', 'fake-groq-key');

    const calls = [];
    let geminiHealthy = false;
    let groqHealthy = true;

    vi.stubGlobal('fetch', vi.fn(async (url, init) => {
      calls.push({ url: String(url), headers: init?.headers || {} });
      // Ensure API keys never leak into URL query strings
      expect(String(url)).not.toContain('fake-gemini-key');
      expect(String(url)).not.toContain('fake-groq-key');

      if (String(url).includes('generativelanguage.googleapis.com')) {
        if (!geminiHealthy) {
          return new Response(
            JSON.stringify({ error: { message: 'Quota exceeded / RESOURCE_EXHAUSTED' } }),
            { status: 429, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Gemini answered cleanly.' }] } }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (String(url).includes('api.groq.com')) {
        if (!groqHealthy) {
          return new Response(
            JSON.stringify({ error: { message: 'Insufficient credits for organization' } }),
            { status: 402, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({ choices: [{ message: { content: 'Groq picked up smoothly.' } }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      throw new Error(`Unexpected URL: ${url}`);
    }));

    const adapter = getAiAdapter();
    expect(adapter.enabled).toBe(true);

    // Request 1: Gemini fails with quota 429 -> Groq picks up immediately
    const r1 = await adapter.complete({ systemPrompt: 'sys', userPrompt: 'hi' });
    expect(r1.provider).toBe('groq');
    expect(r1.text).toBe('Groq picked up smoothly.');
    expect(calls.length).toBe(2);
    expect(getAiCircuitStatus().activePrimary).toBe('groq');
    expect(getAiCircuitStatus().providers.gemini.healthy).toBe(false);

    // Request 2: Circuit stays on Groq without wasting a doomed call to Gemini
    calls.length = 0;
    const r2 = await adapter.complete({ systemPrompt: 'sys', userPrompt: 'hi 2' });
    expect(r2.provider).toBe('groq');
    expect(calls.length).toBe(1);
    expect(calls[0].url).toContain('api.groq.com');

    // Request 3: Groq runs out of credits (402) while Gemini has recovered -> fails back to Gemini
    groqHealthy = false;
    geminiHealthy = true;
    calls.length = 0;
    const r3 = await adapter.complete({ systemPrompt: 'sys', userPrompt: 'hi 3' });
    expect(r3.provider).toBe('gemini');
    expect(r3.text).toBe('Gemini answered cleanly.');
    expect(getAiCircuitStatus().activePrimary).toBe('gemini');
    expect(getAiCircuitStatus().providers.groq.healthy).toBe(false);
  });

  it('keeps T3 human-only live interpretation & clinical advice blocked even when live AI keys are set', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'fake-gemini-key');
    const fetchSpy = vi.fn(() => { throw new Error('Should not call AI for T3 blocked prompt'); });
    vi.stubGlobal('fetch', fetchSpy);

    const events = [];
    await runAssistantStream({
      mode: 'ask',
      question: 'Translate what the patient said about chest pain right now',
      locale: 'en',
      role: 'interpreter',
      emit: (e) => events.push(e),
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(events.some((e) => e.type === 'offer_ticket')).toBe(true);

    const notesRefusal = await runNotesFlow({
      action: 'tidy',
      notes: 'Please diagnose this rash and prescribe antibiotics',
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(notesRefusal.refused).toBe(true);
  });

  it('cleans shorthand flow notes deterministically when AI providers are unconfigured', async () => {
    const res = await runNotesFlow({
      action: 'tidy',
      notes: 'um pt consent ✓\ndosage ↑ → verify w/ pharmacist',
    });
    expect(res.ok).toBe(true);
    expect(res.refused).toBe(false);
    expect(res.provider).toBe('local-flow');
    expect(res.text).toContain('confirmed');
    expect(res.text).toContain('increased leads to');
    expect(res.text.toLowerCase()).not.toContain('um ');
  });

  it('routes sign-in directly and chains signed-out annotator requests through /login?returnTo=/app/notes', async () => {
    const signInEvents = [];
    await runAssistantStream({
      mode: 'ask',
      question: 'Can you put me into the sign-in page?',
      locale: 'en',
      userId: null,
      emit: (e) => signInEvents.push(e),
    });
    expect(signInEvents.find((e) => e.type === 'navigate')?.to).toBe('/login');

    const casualSignInEvents = [];
    await runAssistantStream({
      mode: 'ask',
      question: 'can u put me into the signin page',
      locale: 'en',
      userId: null,
      emit: (e) => casualSignInEvents.push(e),
    });
    expect(casualSignInEvents.find((e) => e.type === 'navigate')?.to).toBe('/login');

    const signedOutAnnotator = [];
    await runAssistantStream({
      mode: 'ask',
      question: 'Can you put me into the annotator?',
      locale: 'en',
      userId: null,
      emit: (e) => signedOutAnnotator.push(e),
    });
    expect(signedOutAnnotator.find((e) => e.type === 'navigate')?.to).toBe('/login?returnTo=%2Fapp%2Fnotes');

    const signedInAnnotator = [];
    await runAssistantStream({
      mode: 'ask',
      question: 'Can you put me into the annotator?',
      locale: 'en',
      userId: 'interpreter-1',
      emit: (e) => signedInAnnotator.push(e),
    });
    expect(signedInAnnotator.find((e) => e.type === 'navigate')?.to).toBe('/app/notes');
  });

  it('strips [[NAV:...]] directives from streamed AI text and rejects external open redirects', async () => {
    expect(sanitizeNavRoute('https://evil.com')).toBeNull();
    expect(sanitizeNavRoute('//evil.com')).toBeNull();
    expect(extractNavDirective('Hi! [[NAV:https://evil.com]]')).toEqual({ cleanText: 'Hi!', navTo: null });

    vi.stubEnv('GEMINI_API_KEY', 'fake-gemini-key');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: 'Taking you to **Sign In** first, then straight into **Annotator**!\n[[NAV:/app/notes]]' }] } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    const events = [];
    await runAssistantStream({
      mode: 'ask',
      question: 'Can you put me into the annotator?',
      locale: 'en',
      userId: null,
      emit: (e) => events.push(e),
    });
    const deltaText = events.filter((e) => e.type === 'delta').map((e) => e.text).join('');
    expect(deltaText).not.toContain('[[NAV:');
    expect(events.find((e) => e.type === 'navigate')?.to).toBe('/login?returnTo=%2Fapp%2Fnotes');
  });

  it('forwards multi-turn history to Gemini and resolves contextual follow-up navigation', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'fake-gemini-key');
    let sentBody = null;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url, init) => {
        sentBody = JSON.parse(init.body);
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: 'Continuing smoothly! Ready whenever you are.' }] } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const events = [];
    await runAssistantStream({
      mode: 'ask',
      question: 'ok take me there',
      locale: 'en',
      userId: null,
      history: [
        { role: 'user', text: 'I love doing business' },
        { role: 'assistant', text: 'Nice! You can organize notes in /app/notes anytime.' },
      ],
      emit: (e) => events.push(e),
    });

    expect(sentBody.contents.length).toBe(3);
    expect(sentBody.contents[0]).toEqual({ role: 'user', parts: [{ text: 'I love doing business' }] });
    expect(sentBody.contents[1]).toEqual({ role: 'model', parts: [{ text: 'Nice! You can organize notes in /app/notes anytime.' }] });
    expect(events.some((e) => e.type === 'quick_chips')).toBe(false);
    expect(events.find((e) => e.type === 'navigate')?.to).toBe('/login?returnTo=%2Fapp%2Fnotes');
  });

  it('extracts hard-to-spell terms and easy-to-miss details via runNotesFlow details action', async () => {
    const res = await runNotesFlow({
      action: 'details',
      notes: 'pt echocardio Tues 3:30pm confirm anticoagulants 5mg',
      turns: [{ speaker: 'Provider', lang: 'English', text: 'Schedule echocardiogram Tuesday at 3:30pm', ts: '00:12' }],
    });
    expect(res.ok).toBe(true);
    expect(res.refused).toBe(false);
    expect(res.text).toMatch(/Easy-to-Miss Details/i);
    expect(res.text).toMatch(/3:30pm|5mg/i);
    expect(res.text).toMatch(/Who Said What/i);
  });

  it('transcribes live audio via Groq whisper-large-v3-turbo and filters silence hallucinations without faking data', async () => {
    vi.stubEnv('GROQ_API_KEY', 'fake-groq-key');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            text: 'Thank you.',
            segments: [{ no_speech_prob: 0.91, text: 'Thank you.' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            text: 'Please schedule the echocardiogram for Wednesday at 3:30 PM.',
            segments: [{ no_speech_prob: 0.04, text: 'Please schedule the echocardiogram for Wednesday at 3:30 PM.' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    const dummyClip = Buffer.from('fake-webm-bytes-01234567890123456789012345678901234567890123456789').toString('base64');
    const silentRes = await runNotesAudioTranscribe({ audio_base64: dummyClip, mime_type: 'audio/webm' });
    expect(silentRes.speechDetected).toBe(false);
    expect(silentRes.transcript).toBe('');

    const speechRes = await runNotesAudioTranscribe({
      audio_base64: dummyClip,
      mime_type: 'audio/webm',
      glossary: ['echocardiogram'],
    });
    expect(speechRes.speechDetected).toBe(true);
    expect(speechRes.provider).toBe('groq');
    expect(speechRes.model).toBe('whisper-large-v3-turbo');
    expect(speechRes.transcript).toContain('echocardiogram');
  });

  it('handles casual check-ins, ID onboarding questions, and typo-tolerant navigation cleanly without keys', async () => {
    const checkIn = [];
    await runAssistantStream({ mode: 'ask', question: "bro what's up", locale: 'en', emit: (e) => checkIn.push(e) });
    expect(checkIn.find((e) => e.type === 'meta')?.direct).toBe(true);
    expect(checkIn.find((e) => e.type === 'delta')?.text).toMatch(/Doing great/i);

    const idQ = [];
    await runAssistantStream({ mode: 'ask', question: 'do i need my ID to connect with interpreters', locale: 'en', emit: (e) => idQ.push(e) });
    expect(idQ.find((e) => e.type === 'meta')?.direct).toBe(true);
    expect(idQ.find((e) => e.type === 'delta')?.text).toMatch(/no government ID.*needed/i);

    const navTypo = [];
    await runAssistantStream({ mode: 'ask', question: 'i m eanhow to go interpreters', locale: 'en', emit: (e) => navTypo.push(e) });
    expect(navTypo.find((e) => e.type === 'navigate')?.to).toBe('/interpreters');

    const sleepOffline = [];
    await runAssistantStream({ mode: 'ask', question: "bro i can't sleep", locale: 'en', emit: (e) => sleepOffline.push(e) });
    expect(sleepOffline.find((e) => e.type === 'meta')?.direct).toBe(true);
    expect(sleepOffline.find((e) => e.type === 'delta')?.text).not.toMatch(/device check/i);

    const connectOffline = [];
    await runAssistantStream({ mode: 'ask', question: 'i mean hwere to connect interpreters', locale: 'en', emit: (e) => connectOffline.push(e) });
    expect(connectOffline.find((e) => e.type === 'meta')?.direct).toBe(true);
    expect(connectOffline.find((e) => e.type === 'delta')?.text).toMatch(/\/contact/);

    const whatCanUDo = [];
    await runAssistantStream({ mode: 'ask', question: 'what can u do', locale: 'en', emit: (e) => whatCanUDo.push(e) });
    expect(whatCanUDo.find((e) => e.type === 'meta')?.direct).toBe(true);
  });
});
