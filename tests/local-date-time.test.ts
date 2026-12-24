import { describe, expect, it } from 'vitest';
import { formatDateTimeLocal } from '../src/lib/localDateTime';

describe('formatDateTimeLocal', () => {
  it('uses local calendar fields for the assignment form', () => {
    expect(formatDateTimeLocal(new Date(2026, 0, 2, 3, 4))).toBe('2026-01-02T03:04');
  });

  it('returns an empty value for an invalid date', () => {
    expect(formatDateTimeLocal(new Date(NaN))).toBe('');
  });
});
