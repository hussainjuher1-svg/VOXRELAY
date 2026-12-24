import { describe, expect, it } from 'vitest';
import { getPreparationSuggestions } from '../src/lib/preparationSuggestions';

const base = { languagePair: 'EN-AR', modality: 'video_remote', durationMinutes: 45, checklist: [] };

describe('preparation suggestions', () => {
  it('explains recommendations for the assignment modality', () => {
    const result = getPreparationSuggestions(base);
    expect(result.map(item => item.id)).toEqual(['terminology', 'brief', 'video']);
    expect(result.every(item => item.reason.length > 0)).toBe(true);
  });

  it('includes break planning for longer sessions and audio checks for phone', () => {
    const result = getPreparationSuggestions({ ...base, modality: 'phone', durationMinutes: 60 });
    expect(result.map(item => item.id)).toEqual(['terminology', 'brief', 'audio', 'breaks']);
  });

  it('omits existing items regardless of case and whitespace', () => {
    const result = getPreparationSuggestions({ ...base, checklist: [{ label: '  REVIEW EN-AR terminology ', done: true }] });
    expect(result.some(item => item.id === 'terminology')).toBe(false);
  });

  it('respects the checklist capacity', () => {
    const checklist = Array.from({ length: 29 }, (_, i) => ({ label: `Item ${i}`, done: false }));
    expect(getPreparationSuggestions({ ...base, checklist })).toHaveLength(1);
    expect(getPreparationSuggestions({ ...base, checklist: [...checklist, { label: 'Last', done: false }] })).toEqual([]);
  });
});
