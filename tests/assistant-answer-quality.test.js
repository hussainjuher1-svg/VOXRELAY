import { describe, expect, it } from 'vitest';
import { runAssistantStream } from '../api/_lib/assistant-engine.js';

async function runTurn({ question, history = [], locale = 'en', mode = 'ask' }) {
  let text = '';
  const events = [];
  await runAssistantStream({
    mode,
    question,
    locale,
    history,
    db: null,
    userId: null,
    role: 'interpreter',
    emit: (event) => {
      events.push(event);
      if (event.type === 'delta') text += event.text;
    },
  });
  return {
    text,
    citations: (events.find((e) => e.type === 'citations')?.items || []).map((c) => c.id),
    offeredTicket: events.some((e) => e.type === 'offer_ticket'),
  };
}

const BILLING_HISTORY = [{ role: 'user', text: 'How does billing rounding work?', mode: 'ask' }];

describe('Assistant answer quality (complete-response scenarios)', () => {
  it('explains a billing question with exactly the evidence it used', async () => {
    const out = await runTurn({ question: 'How does billing rounding work?' });
    expect(out.text).toContain('[KB-06]');
    expect(out.text).toContain('e.g., 30 min');
    expect(out.citations).toEqual(['KB-06']);
  });

  it('answers a multi-part question with both sections and no unused citations', async () => {
    const out = await runTurn({
      question: 'How do calendar imports and device checks work together before a session?',
    });
    expect(out.text).toContain('Your question covers two areas:');
    expect(out.text).toContain('[KB-04]');
    expect(out.text).toContain('[KB-07]');
    expect(out.citations).toEqual(['KB-04', 'KB-07']);
  });

  it('answers a comparison question with both compared entries and exact citations', async () => {
    const out = await runTurn({
      question: 'What is the difference between calendar import and glossary import?',
    });
    expect(out.text).toContain('[KB-04]');
    expect(out.text).toContain('[KB-03]');
    expect(out.citations).toEqual(['KB-04', 'KB-03']);
  });

  it('frames a pure-cue follow-up as an example from the prior topic', async () => {
    const out = await runTurn({ question: 'Give me an example.', history: BILLING_HISTORY });
    expect(out.text).toContain("Here's an example from that topic:");
    expect(out.citations).toEqual(['KB-06']);
    const bullets = out.text.split('\n').filter((l) => l.startsWith('- '));
    const firstExample = bullets.findIndex((b) => /e\.g\./.test(b));
    const firstNonExample = bullets.findIndex((b) => !/e\.g\./.test(b));
    expect(firstExample).toBeGreaterThanOrEqual(0);
    expect(firstExample).toBeLessThan(firstNonExample);
  });

  it('acknowledges a correction and cites only the corrected topic', async () => {
    const out = await runTurn({
      question: 'no, I meant device checks before the session',
      history: BILLING_HISTORY,
    });
    expect(out.text).toContain('Got it');
    expect(out.text).toContain('[KB-07]');
    expect(out.text).not.toContain('[KB-06]');
    expect(out.text.toLowerCase()).not.toContain('billing calculation');
    expect(out.citations).toEqual(['KB-07']);
  });

  it('answers a Bengali device question confidently without a false weak note', async () => {
    const out = await runTurn({ question: 'ডিভাইস চেক কীভাবে কাজ করে?', locale: 'bn' });
    expect(out.text).toContain('[KB-07]');
    expect(out.citations).toEqual(['KB-07']);
    expect(out.text).not.toContain('নোট');
  });

  it('answers an Arabic billing question confidently without a false weak note', async () => {
    const out = await runTurn({ question: 'كيف تعمل الفوترة؟', locale: 'ar' });
    expect(out.text).toContain('[KB-06]');
    expect(out.citations).toEqual(['KB-06']);
    expect(out.text).not.toContain('ملاحظة');
  });

  it('offers career/certification questions only the closest related topic below the strong threshold', async () => {
    const out = await runTurn({ question: 'How do I become a certified court interpreter?' });
    expect(out.text).toContain('closest related topic');
    expect(out.text).toContain('[KB-10]');
    expect(out.text).toContain('Sources:');
    expect(out.citations).toEqual(['KB-10']);
    expect(out.offeredTicket).toBe(false);
  });

  it('flags a vague single-word question as a weak match instead of confident trivia', async () => {
    const out = await runTurn({ question: 'session' });
    expect(out.text).toContain('closest related topic');
    expect(out.citations).toEqual(['KB-11']);
  });

  it('keeps product identity questions grounded in the boundaries entry with no hedge', async () => {
    const out = await runTurn({ question: 'What does VOXRELAY do with my data?' });
    expect(out.text).toContain('[KB-01]');
    expect(out.text).not.toContain('closest related topic');
    expect(out.citations).toEqual(['KB-01']);
  });

  it('answers a follow-up content question in the established billing context', async () => {
    const out = await runTurn({
      question: 'what about the rounding rules?',
      history: [{ role: 'user', text: 'How does billing work?', mode: 'ask' }],
    });
    expect(out.text).toContain('[KB-06]');
    expect(out.citations).toEqual(['KB-06']);
  });

  it('never leaks knowledge-base content into an ungrounded answer', async () => {
    const out = await runTurn({ question: "What's the weather tomorrow?" });
    expect(out.text).not.toContain('[KB-');
    expect(out.text).not.toContain('###');
    expect(out.citations).toEqual([]);
  });
});
