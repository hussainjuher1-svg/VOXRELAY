import { describe, expect, it } from 'vitest';
import { safeSecretEqual } from '../api/_lib/core.js';
import { diagnosticsRunSchema } from '../api/_lib/validate.js';

describe('safeSecretEqual', () => {
  it('matches identical secrets', () => {
    expect(safeSecretEqual('claim-token-abc', 'claim-token-abc')).toBe(true);
  });

  it('rejects different secrets, including different lengths', () => {
    expect(safeSecretEqual('claim-token-abc', 'claim-token-abd')).toBe(false);
    expect(safeSecretEqual('abc', 'abcdef')).toBe(false);
  });

  it('rejects empty and non-string inputs', () => {
    expect(safeSecretEqual('', '')).toBe(false);
    expect(safeSecretEqual(null, 'x')).toBe(false);
    expect(safeSecretEqual('x', undefined)).toBe(false);
    expect(safeSecretEqual(42, 42)).toBe(false);
  });
});

describe('diagnosticsRunSchema payload bounds', () => {
  const base = { profile: 'full', score: 90, verdict: 'pass' };

  it('accepts a realistic nested payload', () => {
    const result = diagnosticsRunSchema.safeParse({
      ...base,
      payload: { checks: [{ id: 'net_latency', score: 20 }], env: { browser: 'Chrome' } },
    });
    expect(result.success).toBe(true);
  });

  it('rejects oversized payloads instead of storing them', () => {
    const result = diagnosticsRunSchema.safeParse({
      ...base,
      payload: { blob: 'x'.repeat(20_000) },
    });
    expect(result.success).toBe(false);
  });

  it('defaults payload when omitted', () => {
    const result = diagnosticsRunSchema.safeParse(base);
    expect(result.success).toBe(true);
    expect(result.data.payload).toEqual({});
  });
});
