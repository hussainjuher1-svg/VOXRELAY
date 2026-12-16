import { describe, expect, it } from 'vitest';
import { resolveAuthCookiePolicy } from '../src/lib/authCookiePolicy';

describe('auth cookie policy', () => {
  it('keeps SameSite=Lax for top-level browsing', () => {
    expect(resolveAuthCookiePolicy({ crossSiteEmbedded: false, isSecureContext: true, protocol: 'https:' }))
      .toEqual({ sameSite: 'lax', secure: true, partitioned: false });
    expect(resolveAuthCookiePolicy({ crossSiteEmbedded: false, isSecureContext: false, protocol: 'http:' }))
      .toEqual({ sameSite: 'lax', secure: false, partitioned: false });
  });

  it('writes partitioned SameSite=None cookies for an embedded cross-site preview', () => {
    expect(resolveAuthCookiePolicy({ crossSiteEmbedded: true, isSecureContext: true, protocol: 'https:' }))
      .toEqual({ sameSite: 'none', secure: true, partitioned: true });
  });

  it('does not force SameSite=None when the embed lacks a secure context', () => {
    // Browsers reject SameSite=None without Secure, so fall back to Lax.
    expect(resolveAuthCookiePolicy({ crossSiteEmbedded: true, isSecureContext: false, protocol: 'http:' }))
      .toEqual({ sameSite: 'lax', secure: false, partitioned: false });
  });
});
