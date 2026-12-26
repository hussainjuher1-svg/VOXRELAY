import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { markSignOutIntent } from '../lib/signoutIntent';
import { AuthContext, type AuthMembership, type AuthUser } from './hooks';

type Workspace = 'interpreter' | 'organization';

function withMembership<T extends object>(user: T, membership: AuthMembership | null, workspace: Workspace | null): T {
  if (!user) return user;
  const record = user as { membership?: unknown; workspace?: unknown };
  const needsMembership = membership && !record.membership;
  const needsWorkspace = workspace && record.workspace !== workspace;
  if (!needsMembership && !needsWorkspace) return user;
  return { ...user, ...(needsMembership ? { membership } : {}), ...(needsWorkspace ? { workspace } : {}) };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [localUser, setLocalUser] = useState<AuthUser | null>(null);
  const [membership, setMembership] = useState<AuthMembership | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [initialized, setInitialized] = useState(false);
  const authRequest = useRef(0);

  const checkLocalAuth = useCallback(async () => {
    const request = ++authRequest.current;
    try {
      if (typeof window === 'undefined' || typeof fetch !== 'function') return;
      if (window.location.origin === 'null') return;
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? window.setTimeout(() => controller.abort(), 8000) : null;
      let res: Response;
      try {
        res = await fetch('/api/auth', {
          credentials: 'include',
          signal: controller?.signal,
          headers: { 'Cache-Control': 'no-cache' },
        });
      } finally {
        if (timer !== null) window.clearTimeout(timer);
      }
      if (!res.ok) return;
      const data = await res.json();
      if (request !== authRequest.current) return;
      const authenticated = Boolean(data?.authenticated && data?.user);
      const nextMembership = authenticated ? data?.membership ?? data?.user?.membership ?? null : null;
      const rawWorkspace = authenticated ? data?.workspace ?? data?.user?.workspace ?? null : null;
      const nextWorkspace: Workspace | null =
        rawWorkspace === 'organization' || rawWorkspace === 'interpreter' ? rawWorkspace : null;
      setMembership(nextMembership);
      setWorkspace(nextWorkspace);
      setLocalUser(
        authenticated ? { ...data.user, membership: nextMembership, ...(nextWorkspace ? { workspace: nextWorkspace } : {}) } : null
      );
    } catch {
      // Ignore in test/static contexts; do not block app initialization.
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      if (supabase) {
        // A transient provider failure must not clear an existing session (no false logout).
        const { data, error } = await supabase.auth.getSession();
        if (!error) setSession(data.session ?? null);
      }
    } finally {
      await checkLocalAuth();
    }
  }, [checkLocalAuth]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      if (supabase) {
        // One-time migration: move legacy localStorage Supabase session to cookie-based storage.
        // We only migrate if no cookie session exists and a legacy key is present.
        try {
          const { data: cookieSession } = await supabase.auth.getSession();
          if (!cookieSession.session && typeof window !== 'undefined') {
            const legacyKeys = Object.keys(window.localStorage).filter(
              (k) => k.startsWith('sb-') && k.endsWith('-auth-token')
            );
            for (const key of legacyKeys) {
              const raw = window.localStorage.getItem(key);
              if (!raw) continue;
              try {
                const parsed = JSON.parse(raw) as { access_token?: string; refresh_token?: string };
                if (parsed?.access_token && parsed?.refresh_token) {
                  const { data: migrated, error } = await supabase.auth.setSession({
                    access_token: parsed.access_token,
                    refresh_token: parsed.refresh_token,
                  });
                  if (!error && migrated.session) {
                    window.localStorage.removeItem(key);
                    if (active) setSession(migrated.session);
                  }
                } else {
                  // Invalid/untrusted shape - remove obsolete storage, require normal sign-in.
                  window.localStorage.removeItem(key);
                }
              } catch {
                window.localStorage.removeItem(key);
              }
            }
          }
        } catch {
          // Migration is best-effort; user can sign in normally.
        }
        try {
          const { data } = await supabase.auth.getSession();
          if (active) setSession(data.session ?? null);
        } catch {
          // A provider failure must not prevent cookie-session initialization.
        }
      }
      await checkLocalAuth();
      if (active) setInitialized(true);
    });

    const subscription = supabase?.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession ?? null);
      if (event === 'SIGNED_OUT') setLocalUser(null);
      // Cookie auth may still be resolving when Supabase emits INITIAL_SESSION.
      if (nextSession) setInitialized(true);
    });

    const onFocus = () => {
      if (active) void refreshSession();
    };
    window.addEventListener('focus', onFocus);

    return () => {
      active = false;
      authRequest.current += 1;
      subscription?.data.subscription.unsubscribe();
      window.removeEventListener('focus', onFocus);
    };
  }, [checkLocalAuth, refreshSession]);

  const baseUser = session?.user ?? localUser;
  const resolvedUser = baseUser ? withMembership(baseUser, membership, workspace) : baseUser;

  return (
    <AuthContext.Provider
      value={{
        configured: isSupabaseConfigured,
        session,
        user: resolvedUser,
        loading: !initialized,
        isAuthenticated: Boolean(session?.user || localUser),
        completeSignIn: (user, nextSession = null) => {
          // Commit the identity returned by the successful auth exchange, not a
          // second request that can race initialization or transient failures.
          authRequest.current += 1;
          const incoming = user as AuthUser;
          const nextMembership = incoming?.membership ?? membership;
          if (nextMembership) setMembership(nextMembership);
          const incomingWorkspace =
            incoming?.workspace === 'organization' || incoming?.workspace === 'interpreter' ? incoming.workspace : null;
          if (incomingWorkspace) setWorkspace(incomingWorkspace);
          setLocalUser(incoming);
          setSession(nextSession);
          setInitialized(true);
        },
        refreshSession,
        signOut: async () => {
          authRequest.current += 1;
          const response = await fetch('/api/auth', {
            credentials: 'include', method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'signout' }),
          });
          // If the server returns 401, the session is already invalid/expired — clear local state so user isn't trapped.
          if (!response.ok && response.status !== 401) {
            throw new Error('Sign out failed. Please retry.');
          }
          // Clear provider memory/storage only after the server has revoked (or confirmed invalid) the session.
          try { window.localStorage.removeItem('vx-notes'); } catch { /* ignore storage errors */ }
          if (supabase) await supabase.auth.signOut({ scope: 'local' });
          markSignOutIntent();
          setLocalUser(null);
          setMembership(null);
          setWorkspace(null);
          setSession(null);
        },
        signOutEverywhereElse: async () => {
          if (supabase) {
            const { error } = await supabase.auth.signOut({ scope: 'others' });
            if (error) throw new Error('Could not sign out other sessions. Please retry.');
            return;
          }
          // Local/dev auth keeps a single server session; ending it signs out everywhere.
          authRequest.current += 1;
          const response = await fetch('/api/auth', {
            credentials: 'include', method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'signout' }),
          });
          if (!response.ok && response.status !== 401) {
            throw new Error('Sign out failed. Please retry.');
          }
          try { window.localStorage.removeItem('vx-notes'); } catch { /* ignore storage errors */ }
          markSignOutIntent();
          setLocalUser(null);
          setMembership(null);
          setWorkspace(null);
          setSession(null);
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
