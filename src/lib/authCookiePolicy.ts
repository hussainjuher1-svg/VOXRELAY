// Cookie attributes for the browser-managed Supabase auth session.
//
// In an embedded, cross-site iframe (such as the hosted preview shell) browsers
// silently drop cookies written with SameSite=Lax. The session then only lives
// in memory, so the first focus/click refresh resolves to "no session" and the
// workspace bounces back to /login. In a cross-site secure context we write
// partitioned SameSite=None; Secure cookies instead. Top-level sessions keep
// SameSite=Lax so nothing changes for normal browsing.

export type AuthCookiePolicy = {
  sameSite: 'lax' | 'none';
  secure: boolean;
  partitioned: boolean;
};

export function resolveAuthCookiePolicy(input: {
  crossSiteEmbedded: boolean;
  isSecureContext: boolean;
  protocol: string;
}): AuthCookiePolicy {
  const usePartitioned = input.crossSiteEmbedded && input.isSecureContext;
  return {
    sameSite: usePartitioned ? 'none' : 'lax',
    secure: usePartitioned || input.protocol === 'https:',
    partitioned: usePartitioned,
  };
}

export function isCrossSiteEmbeddedWindow(win: Window | null | undefined): boolean {
  if (!win) return false;
  try {
    if (win.top === win.self) return false;
    return !win.top || win.top.location.origin !== win.location.origin;
  } catch {
    // Accessing the parent location threw: it is a different origin.
    return true;
  }
}
