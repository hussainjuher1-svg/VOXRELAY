import { describe, expect, it } from 'vitest';
import { searchKnowledgeBaseWithScores, KB_STRONG_MATCH_THRESHOLD, KNOWLEDGE_BASE } from '../api/_lib/kb.js';

async function ask(question, history = [], locale = 'en') {
  const { runAssistantStream } = await import('../api/_lib/assistant-engine.js');
  const events = [];
  await runAssistantStream({ mode: 'ask', locale, question, history, db: null, userId: null, emit: (e) => events.push(e) });
  const text = events.filter((e) => e.type === 'delta').map((e) => e.text).join('');
  const citations = (events.find((e) => e.type === 'citations')?.items || []).map((c) => c.id);
  return { text, citations };
}

describe('knowledge foundation: interpreting-practice entries', () => {
  it('keeps every practice entry traceable with jurisdiction and named sources', () => {
    for (const id of ['KB-09', 'KB-10', 'KB-11', 'KB-12']) {
      const entry = KNOWLEDGE_BASE.find((e) => e.id === id);
      expect(entry, `${id} exists`).toBeTruthy();
      expect(entry.jurisdiction, `${id} jurisdiction label`).toBeTruthy();
      expect(entry.sources?.length, `${id} at least one source`).toBeGreaterThan(0);
      for (const source of entry.sources) {
        expect(source.title.length, `${id} source title`).toBeGreaterThan(0);
        expect(source.publisher.length, `${id} source publisher`).toBeGreaterThan(0);
        expect(source.url.startsWith('http'), `${id} source url`).toBe(true);
      }
    }
  });

  it('retrieves interpreting modes strongly from the mode names alone', () => {
    for (const q of ['What is consecutive interpreting?', 'What is simultaneous interpreting?']) {
      const top = searchKnowledgeBaseWithScores(q, 'en', 1)[0];
      expect(top.entry.id).toBe('KB-09');
      expect(top.score).toBeGreaterThanOrEqual(KB_STRONG_MATCH_THRESHOLD);
    }
  });

  it('renders provenance in the complete answer for practice entries', async () => {
    const { text } = await ask('What is consecutive interpreting?');
    expect(text).toContain('[KB-09]');
    expect(text).toContain('Jurisdiction:');
    expect(text).toContain('Sources:');
    expect(text).toContain('AIIC');
  });

  it('routes ethics, accuracy, impartiality and role-boundary questions to KB-10', () => {
    for (const q of ['What is interpreter ethics?', 'What is impartiality?', 'Can an interpreter give legal advice?']) {
      const top = searchKnowledgeBaseWithScores(q, 'en', 1)[0];
      expect(top.entry.id, q).toBe('KB-10');
    }
  });

  it('marks the interpreter role limitation as a product-independent professional boundary', async () => {
    const { text } = await ask('Can an interpreter give legal advice?');
    expect(text).toContain('[KB-10]');
    expect(text).toContain('unauthorized practice of law');
  });

  it('routes session preparation questions to KB-11', () => {
    const top = searchKnowledgeBaseWithScores('How should I prepare for a session?', 'en', 1)[0];
    expect(top.entry.id).toBe('KB-11');
    expect(top.score).toBeGreaterThanOrEqual(KB_STRONG_MATCH_THRESHOLD);
  });

  it('routes clarification and error-handling questions to KB-12', () => {
    for (const q of ['What should I do if I make an error?', 'Can I ask for clarification during interpreting?']) {
      const top = searchKnowledgeBaseWithScores(q, 'en', 1)[0];
      expect(top.entry.id, q).toBe('KB-12');
      expect(top.score).toBeGreaterThanOrEqual(KB_STRONG_MATCH_THRESHOLD);
    }
  });

  it('routes Bengali preparation and error questions through the terminology map', () => {
    for (const [q, id] of [
      ['প্রস্তুতি কীভাবে করব?', 'KB-11'],
      ['ভুল হলে কী করব?', 'KB-12'],
    ]) {
      const top = searchKnowledgeBaseWithScores(q, 'en', 1)[0];
      expect(top.entry.id, q).toBe(id);
    }
  });

  it('routes Arabic ethics and preparation questions through the terminology map', () => {
    for (const [q, id] of [
      ['ما هي أخلاقيات المترجم؟', 'KB-10'],
      ['كيف أستعد للجلسة؟', 'KB-11'],
    ]) {
      const top = searchKnowledgeBaseWithScores(q, 'en', 1)[0];
      expect(top.entry.id, q).toBe(id);
    }
  });

  it('does not present practice knowledge as universal legal or medical rules', () => {
    for (const id of ['KB-10', 'KB-12']) {
      const entry = KNOWLEDGE_BASE.find((e) => e.id === id);
      expect(entry.jurisdiction).toMatch(/not legal|not universal|not tied/i);
    }
  });
});
