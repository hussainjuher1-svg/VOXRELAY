import { describe, it, expect } from 'vitest';
import {
  assignmentCreateSchema,
  assignmentPatchSchema,
  availabilityCreateSchema,
  billingRecordCreateSchema,
  contactRequestSchema,
  countCodePoints,
  isoDateTimeSchema,
  profileUpdateSchema,
  safeMeta,
} from '../api/_lib/validate.js';

describe('validate: schemas, code points & safeMeta', () => {
  it('counts Unicode code points rather than UTF-16 code units', () => {
    expect(countCodePoints('👍🏽')).toBe(2);
    expect(countCodePoints('مرحبا')).toBe(5);
  });

  it('accepts only complete ISO instants with real calendar dates and explicit offsets', () => {
    for (const value of ['2024-02-29T23:59:59Z', '2000-02-29T00:00:00.123456+05:30', '2026-01-01T00:00:00-04:00']) {
      expect(isoDateTimeSchema.safeParse(value).success, value).toBe(true);
    }
    for (const value of ['2023-02-29T00:00:00Z', '1900-02-29T00:00:00Z', '2024-04-31T00:00:00Z',
      '2024-00-01T00:00:00Z', '2024-13-01T00:00:00Z', '2024-01-00T00:00:00Z',
      '2024-01-01T24:00:00Z', '2024-01-01T23:60:00Z', '2024-01-01T23:59:60Z',
      '2024-01-01T12:00:00+24:00', '2024-01-01T12:00:00+05:60', '2024-01-01T12:00:00',
      '2024-01-01', '2024-01-01 12:00:00Z', '2024-01-01T12:00Z', '2024-01-01T12:00:00z',
      ' 2024-01-01T12:00:00Z ', 'January 1, 2024', '2024-01-01T12:00:00+0500']) {
      expect(isoDateTimeSchema.safeParse(value).success, value).toBe(false);
    }
  });

  it('strips non-code strings from audit metadata', () => {
    expect(
      safeMeta({
        ok: true,
        count: 3,
        topic: 'assignments',
        leakedText: 'Patient name is confidential',
      })
    ).toEqual({
      ok: true,
      count: 3,
      topic: 'assignments',
    });
  });

  it('validates assignment and contact inputs', () => {
    expect(
      assignmentCreateSchema.safeParse({
        start_at: '2026-11-24T09:00:00Z',
        duration_minutes: 45,
        language_pair: 'EN-ROH',
        modality: 'video_remote',
      }).success
    ).toBe(true);

    expect(
      assignmentPatchSchema.safeParse({
        action: 'close_out',
        expected_updated_at: '2026-11-24T09:00:00Z',
        exception_category: 'none',
      }).success
    ).toBe(true);

    expect(assignmentPatchSchema.safeParse({ action: 'close_out', exception_category: 'none' }).success).toBe(false);

    expect(
      contactRequestSchema.safeParse({
        email: 'not-an-email',
        message: 'hello',
      }).success
    ).toBe(false);

    expect(
      availabilityCreateSchema.safeParse({ date: '2026-11-30', kind: 'custom', window_label: '09:00-12:00' }).success
    ).toBe(true);
    expect(availabilityCreateSchema.safeParse({ date: 'not-a-date' }).success).toBe(false);

    expect(billingRecordCreateSchema.safeParse({ minutes: 45, rate_cents: 4500, round_to_minutes: 15 }).success).toBe(true);
    expect(billingRecordCreateSchema.safeParse({ minutes: 0 }).success).toBe(false);

    expect(profileUpdateSchema.safeParse({ locale: 'bn', weekly_hours: 35 }).success).toBe(true);
    expect(profileUpdateSchema.safeParse({ locale: 'xx' }).success).toBe(false);
  });
});
