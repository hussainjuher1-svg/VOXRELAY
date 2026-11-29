import { describe, expect, it } from 'vitest';
import { searchKnowledgeBaseWithScores, KB_STRONG_MATCH_THRESHOLD } from '../api/_lib/kb.js';

async function ask(question, history = [], mode = 'ask', locale = 'en') {
  const { runAssistantStream } = await import('../api/_lib/assistant-engine.js');
  const events = [];
  await runAssistantStream({ mode, locale, question, history, db: null, userId: null, emit: (e) => events.push(e) });
  const text = events.filter((e) => e.type === 'delta').map((e) => e.text).join('');
  const citations = (events.find((e) => e.type === 'citations')?.items || []).map((c) => c.id);
  return { text, citations };
}

describe('whole-token retrieval precision', () => {
  it('does not answer a bare generic word with a manufactured strong match', async () => {
    const { text } = await ask('work');
    expect(text).toContain("couldn't find a verified answer");
  });

  it('answers a single-word query strongly only when that word is a genuine keyword', async () => {
    const { text } = await ask('remote');
    expect(text).toContain('[KB-09]');
    expect(text).toContain('Sources:');
    expect(text).not.toContain('closest related topic');
  });

  it('does not let one-token queries earn the full-query substring bonus', () => {
    const top = searchKnowledgeBaseWithScores('remote', 'en', 1)[0];
    expect(top.entry.id).toBe('KB-09');
    expect(top.score).toBeGreaterThanOrEqual(KB_STRONG_MATCH_THRESHOLD);
  });

  it('keeps genuine multi-word phrases strong', () => {
    const top = searchKnowledgeBaseWithScores('device check', 'en', 1)[0];
    expect(top.entry.id).toBe('KB-07');
    expect(top.score).toBeGreaterThanOrEqual(KB_STRONG_MATCH_THRESHOLD);
  });

  it('matches compound keywords like t0-t3 as whole tokens', () => {
    const ranking = searchKnowledgeBaseWithScores('t0-t3', 'en', 3);
    expect(ranking[0].entry.id).toBe('KB-05');
  });
});

describe('multi-part questions', () => {
  it('answers both strong subtopics in one response', async () => {
    const { text, citations } = await ask('How does billing rounding work and how does calendar import work?');
    expect(text).toContain('[KB-04]');
    expect(text).toContain('[KB-06]');
    expect(citations).toContain('KB-04');
    expect(citations).toContain('KB-06');
  });
});

describe('product-intent routing', () => {
  it('answers product identity questions from the boundaries entry without a weak qualifier', async () => {
    const { text } = await ask('What is VOXRELAY?');
    expect(text).toContain('[KB-01]');
    expect(text).not.toContain('closest related topic');
  });

  it('answers product data-handling questions from the boundaries entry without a weak qualifier', async () => {
    const { text } = await ask('What does VOXRELAY do with my data?');
    expect(text).toContain('[KB-01]');
    expect(text).not.toContain('closest related topic');
  });

  it('keeps non-product queries out of the product route', async () => {
    const { text } = await ask('How do I record my billing entries?');
    expect(text).toContain('[KB-06]');
  });
});

describe('honest ungrounded answers', () => {
  it('points to rephrasing, research mode and human support', async () => {
    const { text } = await ask("What's the weather tomorrow?");
    expect(text).toContain("couldn't find a verified answer");
    expect(text).toContain('Research');
    expect(text).toContain('human support');
  });
});

describe('bilingual cues and retrieval', () => {
  it('treats a Bengali example cue as a pure cue and continues the prior topic', async () => {
    const { text, citations } = await ask('উদাহরণ দাও', [
      { role: 'user', text: 'How does billing rounding work?', mode: 'ask' },
    ]);
    expect(citations).toContain('KB-06');
    expect(text).not.toContain('closest related topic');
  });

  it('keeps the golden billing retrieval intact', async () => {
    const { text, citations } = await ask('How does billing rounding work?');
    expect(citations[0]).toBe('KB-06');
    expect(text).not.toContain('closest related topic');
  });
});
