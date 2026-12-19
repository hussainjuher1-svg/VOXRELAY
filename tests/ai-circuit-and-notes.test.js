import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAiAdapter, getAiCircuitStatus, resetAiCircuitForTests } from '../api/_lib/ai-adapter.js';
import { runAssistantStream, runNotesFlow } from '../api/_lib/assistant-engine.js';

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
});
