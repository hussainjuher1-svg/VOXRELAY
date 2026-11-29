import { describe, expect, it } from 'vitest';
import {
  resolveConversationQuery,
  sanitizeHistory,
  selectPriorSubstantiveMessage,
} from '../api/_lib/assistant-engine.js';
import { assistantRequestSchema } from '../api/_lib/validate.js';

async function collect(args) {
  const events = [];
  const { runAssistantStream } = await import('../api/_lib/assistant-engine.js');
  await runAssistantStream({
    mode: 'ask',
    locale: 'en',
    db: null,
    userId: null,
    emit: (event) => events.push(event),
    ...args,
  });
  const text = events.filter((e) => e.type === 'delta').map((e) => e.text).join('');
  const citations = events.find((e) => e.type === 'citations')?.items || [];
  return { events, text, citations };
}

describe('conversation query resolution', () => {
  it('extracts corrected topic from a correction statement', () => {
    const resolved = resolveConversationQuery('no, I meant device checks before the session', []);
    expect(resolved.kind).toBe('correction');
    expect(resolved.query).toBe('device checks before the session');
  });

  it('treats a standalone question that merely contains correction words as a normal question', () => {
    const resolved = resolveConversationQuery('Does the notice period apply to no-show penalties?', []);
    expect(resolved.kind).toBe('standalone');
    expect(resolved.query).toContain('notice period');
  });

  it('composes a pure cue with the prior substantive topic', () => {
    const history = [{ role: 'user', text: 'How does billing rounding work?' }];
    const resolved = resolveConversationQuery('Give me an example.', history);
    expect(resolved.kind).toBe('cue');
    expect(resolved.query).toBe('How does billing rounding work? Give me an example.');
  });

  it('skips greetings and acknowledgements when selecting the prior topic', () => {
    const history = [
      { role: 'user', text: 'How does billing rounding work?' },
      { role: 'user', text: 'Hello!' },
      { role: 'user', text: 'Thank you!' },
    ];
    expect(selectPriorSubstantiveMessage(history)).toBe('How does billing rounding work?');
    const resolved = resolveConversationQuery('Give me an example.', history);
    expect(resolved.query).toContain('billing rounding');
  });

  it('keeps content follow-ups standalone instead of composing inherited context', () => {
    const history = [{ role: 'user', text: 'How do I assign an interpreter to a medical session?' }];
    const resolved = resolveConversationQuery('What about remote?', history);
    expect(resolved.kind).toBe('standalone');
    expect(resolved.query).toBe('What about remote?');
  });

  it('falls back to standalone when a pure cue has no substantive prior topic', () => {
    const history = [{ role: 'user', text: 'Hello!' }];
    const resolved = resolveConversationQuery('Give me an example.', history);
    expect(resolved.kind).toBe('standalone');
  });
});

describe('history sanitization', () => {
  it('keeps only user messages and redacts pii', () => {
    const sanitized = sanitizeHistory([
      { role: 'user', text: 'Contact me at a@b.com about billing' },
      { role: 'assistant', text: 'Sure' },
      { role: 'user', text: '' },
    ]);
    expect(sanitized).toHaveLength(1);
    expect(sanitized[0].text).not.toContain('a@b.com');
    expect(sanitized[0].text).toContain('[REDACTED_EMAIL]');
  });

  it('enforces same-mode context and excludes mode-less entries when a mode is supplied', () => {
    const history = [
      { role: 'user', text: 'research question', mode: 'research' },
      { role: 'user', text: 'ask question' },
      { role: 'user', text: 'ask question with mode', mode: 'ask' },
    ];
    const sanitized = sanitizeHistory(history, 'ask');
    expect(sanitized.map((m) => m.text)).toEqual(['ask question with mode']);
  });

  it('bounds history length to four messages', () => {
    const history = Array.from({ length: 8 }, (_, i) => ({ role: 'user', text: `q${i}`, mode: 'ask' }));
    expect(sanitizeHistory(history, 'ask')).toHaveLength(4);
  });
});

describe('assistant continuity behavior', () => {
  it('answers a pure-cue follow-up from the prior billing topic with a strong match', async () => {
    const { text, citations } = await collect({
      question: 'Give me an example.',
      history: [{ role: 'user', text: 'How does billing rounding work?', mode: 'ask' }],
    });
    expect(citations.some((c) => c.id === 'KB-06')).toBe(true);
    expect(text).not.toContain('closest related topic');
  });

  it('preserves the topic across greeting and acknowledgement interjections', async () => {
    const { text, citations } = await collect({
      question: 'Give me an example.',
      history: [
        { role: 'user', text: 'How does billing rounding work?', mode: 'ask' },
        { role: 'user', text: 'Hello!', mode: 'ask' },
        { role: 'user', text: 'Thank you!', mode: 'ask' },
      ],
    });
    expect(citations.some((c) => c.id === 'KB-06')).toBe(true);
    expect(text).not.toContain('closest related topic');
  });

  it('never manufactures a strong answer for a bare cue without prior context', async () => {
    const { text, citations } = await collect({ question: 'Give me an example.', history: [] });
    expect(citations).toHaveLength(0);
    expect(text).toContain("couldn't find a verified answer");
  });

  it('routes a correction to the corrected topic', async () => {
    const { citations } = await collect({
      question: 'no, I meant device checks before the session',
      history: [{ role: 'user', text: 'How does billing rounding work?', mode: 'ask' }],
    });
    expect(citations[0]?.id).toBe('KB-07');
  });

  it('grounds a content follow-up in its own word when genuine coverage exists', async () => {
    const { text, citations } = await collect({
      question: 'What about remote?',
      history: [{ role: 'user', text: 'How do I assign an interpreter to a medical session?', mode: 'ask' }],
    });
    expect(citations[0]?.id).toBe('KB-09');
    expect(text).not.toContain('closest related topic');
  });

  it('does not answer a follow-up whose new word has no knowledge-base coverage', async () => {
    const { text, citations } = await collect({
      question: 'What about certification?',
      history: [{ role: 'user', text: 'How do I assign an interpreter to a medical session?', mode: 'ask' }],
    });
    expect(text).toContain("couldn't find a verified answer");
    expect(citations).toEqual([]);
  });

  it('keeps a bare greeting a greeting even with prior context', async () => {
    const { text, citations } = await collect({
      question: 'Thank you!',
      history: [{ role: 'user', text: 'How does billing rounding work?', mode: 'ask' }],
    });
    expect(citations).toHaveLength(0);
    expect(text.toLowerCase()).not.toContain('billing calculation');
  });
});

describe('bilingual retrieval', () => {
  it('reaches the billing entry from Bengali-script questions', async () => {
    const { citations } = await collect({ question: 'বিলিং কিভাবে কাজ করে?', locale: 'bn' });
    expect(citations.some((c) => c.id === 'KB-06')).toBe(true);
  });

  it('reaches the device entry from Bengali-script questions', async () => {
    const { citations } = await collect({ question: 'ডিভাইস চেক কিভাবে কাজ করে?', locale: 'bn' });
    expect(citations.some((c) => c.id === 'KB-07')).toBe(true);
  });
});

describe('assistant history validation', () => {
  it('accepts a user-only history payload with optional modes', () => {
    const parsed = assistantRequestSchema.safeParse({
      question: 'What about remote?',
      history: [
        { role: 'user', text: 'How does billing rounding work?' },
        { role: 'user', text: 'research turn', mode: 'research' },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects assistant-role history entries', () => {
    const parsed = assistantRequestSchema.safeParse({
      question: 'What about remote?',
      history: [{ role: 'assistant', text: 'prior answer' }],
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects more than four history entries', () => {
    const parsed = assistantRequestSchema.safeParse({
      question: 'What about remote?',
      history: Array.from({ length: 5 }, () => ({ role: 'user', text: 'q' })),
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects oversized history messages', () => {
    const parsed = assistantRequestSchema.safeParse({
      question: 'What about remote?',
      history: [{ role: 'user', text: 'x'.repeat(501) }],
    });
    expect(parsed.success).toBe(false);
  });
});
