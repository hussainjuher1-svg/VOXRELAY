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
  };
}

describe('Assistant evidence-based reasoning (complete-response scenarios)', () => {
  it('structures a comparison with explicit coverage dimensions from KB structure', async () => {
    const out = await runTurn({
      question: 'What is the difference between calendar import and glossary import?',
    });
    expect(out.text).toContain('**Comparison:**');
    expect(out.text).toContain('covers calendar import in Assignments');
    expect(out.text).toContain('covers terminology management');
    expect(out.text).toContain('[KB-04]');
    expect(out.text).toContain('[KB-03]');
    expect(out.citations).toEqual(['KB-04', 'KB-03']);
  });

  it('surfaces genuine shared aspects between compared entries without inventing common ground', async () => {
    const out = await runTurn({
      question: 'What do the calendar import and glossary features have in common?',
    });
    expect(out.text).toContain('**Shared aspects:** import.');
  });

  it('never invents shared aspects for entries that share no documented terms', async () => {
    const out = await runTurn({ question: 'How does device check relate to billing?' });
    expect(out.text).not.toContain('Shared aspects');
    expect(out.text).toContain('**Relationship:**');
    expect(out.text).toContain('does not describe how they interact');
    expect(out.citations).toEqual(['KB-07', 'KB-06']);
  });

  it('states honestly that undocumented interactions are not claimed', async () => {
    const out = await runTurn({
      question: 'How do calendar imports and device checks work together before a session?',
    });
    expect(out.text).toContain('does not describe how they interact');
    expect(out.text).not.toContain('work together to');
    expect(out.citations).toEqual(['KB-04', 'KB-07']);
  });

  it('keeps rule documentation but flags missing rationale for why-questions', async () => {
    const out = await runTurn({ question: 'Why does billing round up to the increment?' });
    expect(out.text).toContain('[KB-06]');
    expect(out.text).toContain('Rounds up to your selected increment');
    expect(out.text).toContain('**Scope:**');
    expect(out.text).toContain('does not explain the reasoning');
    expect(out.citations).toEqual(['KB-06']);
  });

  it('flags missing evaluation for benefits-questions instead of inventing advantages', async () => {
    const out = await runTurn({ question: 'What are the benefits of the T0-T3 tiers?' });
    expect(out.text).toContain('[KB-05]');
    expect(out.text).toContain('**Scope:**');
    expect(out.citations).toEqual(['KB-05']);
  });

  it('promotes the documented workflow sequence for step questions', async () => {
    const out = await runTurn({
      question: 'What are the steps from calendar import to a ready session?',
    });
    const kb02Bullets = out.text
      .split('### Assignment lifecycle')[1]
      ?.split('\n')
      .filter((l) => l.startsWith('- '));
    expect(kb02Bullets?.[0]).toContain('offered');
    expect(out.citations).toEqual(['KB-04', 'KB-02']);
  });

  it('refuses a like-for-like comparison when only one side is documented', async () => {
    const out = await runTurn({
      question: 'How does calendar import compare to Outlook scheduling?',
    });
    expect(out.text).toContain('[KB-04]');
    expect(out.text).toContain('**Comparison gap:**');
    expect(out.text).toContain('only one side');
    expect(out.citations).toEqual(['KB-04']);
  });

  it('surfaces a weak second concept instead of silently ignoring half the question', async () => {
    const out = await runTurn({ question: 'Summarize how privacy and billing work' });
    expect(out.text).toContain('[KB-06]');
    expect(out.text).toContain('**Also related:**');
    expect(out.text).toContain('[KB-01]');
    expect(out.text).toContain('did not independently qualify');
    expect(out.citations).toEqual(['KB-06']);
  });

  it('does not promote example bullets for ordinary non-example questions', async () => {
    const out = await runTurn({ question: 'How does billing rounding work?' });
    const bullets = out.text.split('\n').filter((l) => l.startsWith('- '));
    expect(bullets[0]).toContain('minimum-minute floor');
    expect(out.text).not.toContain('Shared aspects');
    expect(out.text).not.toContain('**Comparison:**');
    expect(out.text).not.toContain('**Relationship:**');
  });

  it('keeps vague questions free of synthesis notes', async () => {
    const out = await runTurn({ question: 'session' });
    expect(out.text).toContain('closest related topic');
    expect(out.text).not.toContain('Also related');
  });

  it('uses keyword-level bilingual matches without falsely upgrading them to answers', async () => {
    const out = await runTurn({ question: 'Summarize how privacy and billing work' });
    expect(out.text).toContain('did not independently qualify');
    const out2 = await runTurn({ question: 'রেকর্ড কি রাখে?', locale: 'bn' });
    expect(out2.citations).toEqual(['KB-01']);
    expect(out2.text).toContain('নোট');
  });
});
