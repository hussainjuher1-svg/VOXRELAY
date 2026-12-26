import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { PublicShell } from '../components/PublicShell';
import { useCottonLoading, useCottonPending } from '../components/cottonLoadingModel';
import { Button } from '../components/ui/Button';
import { FloatingAssistant } from '../components/FloatingAssistant';
import { Field, Input } from '../components/ui/Field';
import { useAuth, type AuthUser } from '../context/hooks';
import { sanitizeReturnTo } from '../lib/returnTo';
import { resolveAppRole } from '../lib/appRole';
import type { User } from '@supabase/supabase-js';
import { setRememberMePreference, supabase } from '../lib/supabaseClient';

export function LoginPage() {
  const { user, loading, refreshSession, completeSignIn } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const releaseLoading = useRef<(() => void) | null>(null);
  const [frameLoading, setFrameLoading] = useState(true);
  const cotton = useCottonLoading();
  // Freeze the purpose we arrived with: the transition out of a workspace was
  // a sign-out, so the overlay must not relabel it as a sign-in while the
  // login frame loads.
  const [arrivingFromSignOut] = useState(
    () => (location.state as { cottonPurpose?: string } | null)?.cottonPurpose === 'signout'
  );
  useCottonPending(frameLoading, arrivingFromSignOut ? 'signout' : searchParams.get('mode') === 'signup' ? 'signup' : 'signin');
  const returnTo = sanitizeReturnTo(searchParams.get('returnTo'));

  useEffect(() => {
    // Drop the one-shot marker so a reload of /login is a plain sign-in.
    if ((location.state as { cottonPurpose?: string } | null)?.cottonPurpose) {
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loading && user) {
      navigate(returnTo, { replace: true });
    }
  }, [loading, user, navigate, returnTo]);

  useEffect(() => {
    function onMessage(ev: MessageEvent) {
      const source = frameRef.current?.contentWindow;
      if (!source || ev.origin !== window.location.origin || ev.source !== source) return;
      const data = ev.data as Record<string, unknown> | null;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'voxrelay-auth-signin-request') {
        const requestId = typeof data.requestId === 'string' ? data.requestId : '';
        if (!requestId) return;

        const respond = (result: { handled: boolean; error?: string }) => {
          source.postMessage(
            { type: 'voxrelay-auth-signin-result', requestId, ...result },
            ev.origin
          );
        };

        if (!supabase) {
          respond({ handled: false });
          return;
        }
        const email = data.email;
        const password = data.password;
        if (typeof email !== 'string' || typeof password !== 'string') {
          respond({ handled: true, error: 'Enter your email and password.' });
          return;
        }

        const requestedWorkspace =
          data.workspace === 'organization' || data.workspace === 'interpreter' ? data.workspace : null;

        void (async () => {
          try {
            setRememberMePreference(Boolean(data.rememberMe));
            const { data: result, error } = await supabase.auth.signInWithPassword({
              email,
              password,
            });
            if (error) {
              respond({ handled: true, error: error.message });
              return;
            }
            if (!result.user || !result.session) {
              respond({ handled: true, error: 'Sign-in did not return an active session. Please retry.' });
              return;
            }

            let workspaceApplied = false;
            let signedInUser: User | AuthUser = result.user;
            try {
              if (requestedWorkspace) {
                // Persist the chosen workspace via the server session endpoint.
                const wsRes = await fetch('/api/auth', {
                  credentials: 'include',
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ action: 'set_workspace', workspace: requestedWorkspace }),
                });
                workspaceApplied = Boolean(wsRes?.ok);
              }
              // Pick up server-side organization membership and the persisted
              // workspace so the role routes correctly without a reload.
              const meRes = await fetch('/api/auth', {
                credentials: 'include',
                headers: { 'Cache-Control': 'no-cache' },
              });
              if (meRes.ok) {
                const me = (await meRes.json()) as {
                  authenticated?: boolean;
                  membership?: { role?: string; status?: string; org_id?: string } | null;
                  workspace?: string | null;
                  user?: { org_id?: string | null; org_role?: string | null } | null;
                };
                if (me?.authenticated && me?.user) {
                  const workspace =
                    me.workspace === 'organization' || me.workspace === 'interpreter' ? me.workspace : undefined;
                  signedInUser = {
                    ...result.user,
                    ...(me.membership ? { membership: me.membership } : {}),
                    ...(workspace ? { workspace } : {}),
                    ...(me.user.org_id ? { org_id: me.user.org_id } : {}),
                    ...(me.user.org_role ? { org_role: me.user.org_role } : {}),
                  };
                }
              }
            } catch {
              // Workspace preference is advisory; the Supabase session is active.
            }
            if (workspaceApplied && requestedWorkspace && !(signedInUser as { workspace?: string }).workspace) {
              signedInUser = { ...signedInUser, workspace: requestedWorkspace };
            }

            respond({ handled: true });
            completeSignIn(signedInUser, result.session);
            navigate(returnTo, { replace: true });
          } catch {
            respond({ handled: true, error: 'Sign-in service is unavailable. Please try again.' });
          }
        })();
        return;
      }
      if (data.type === 'voxrelay-auth-home') {
        navigate('/');
      }
      if (data.type === 'voxrelay-auth-loading') {
        if (data.active && !releaseLoading.current) {
          const purpose = data.purpose === 'signup' ? 'signup' : data.purpose === 'create' ? 'create' : 'signin';
          releaseLoading.current = cotton?.begin(purpose) ?? null;
        }
        if (!data.active) { releaseLoading.current?.(); releaseLoading.current = null; }
      }
      if (data.type === 'voxrelay-auth-success') {
        void (async () => {
          // The iframe already completed the /api/auth call and the session cookie is set.
          // Refresh the React auth context so the app recognizes the session.
          const user = data.user;
          if (
            user &&
            typeof user === 'object' &&
            'id' in user &&
            typeof user.id === 'string' &&
            'email' in user &&
            typeof user.email === 'string'
          ) {
            const raw = user as Record<string, unknown>;
            const membership =
              raw.membership && typeof raw.membership === 'object'
                ? (raw.membership as { role?: string; status?: string; org_id?: string })
                : null;
            completeSignIn({
              id: user.id,
              email: user.email,
              full_name: 'full_name' in user && typeof user.full_name === 'string' ? user.full_name : undefined,
              membership,
              workspace:
                raw.workspace === 'organization' || raw.workspace === 'interpreter' ? raw.workspace : null,
              org_id: typeof raw.org_id === 'string' ? raw.org_id : undefined,
              org_role: typeof raw.org_role === 'string' ? raw.org_role : undefined,
              // Never read the raw user.role: for Supabase users it is the transport
              // role ("authenticated"), which is not an application workspace role.
              role: resolveAppRole({
                role: 'role' in user ? user.role : undefined,
                membership,
                org_id: typeof raw.org_id === 'string' ? raw.org_id : undefined,
                org_role: typeof raw.org_role === 'string' ? raw.org_role : undefined,
                workspace: raw.workspace === 'organization' || raw.workspace === 'interpreter' ? raw.workspace : null,
              }),
            });
          }
          await refreshSession();
          navigate(returnTo, { replace: true });
        })();
      }
    }
    window.addEventListener('message', onMessage);
    return () => { window.removeEventListener('message', onMessage); releaseLoading.current?.(); releaseLoading.current = null; };
  }, [completeSignIn, refreshSession, navigate, returnTo, cotton]);

  useEffect(() => {
    // Forward the app-wide Pause motion signal into the login iframe so the
    // vault's prismatic hairline and ambient motion freeze with the rest of
    // the site (the iframe also honors prefers-reduced-motion itself).
    function onPause(ev: Event) {
      const paused = Boolean((ev as CustomEvent<{ paused?: boolean }>).detail?.paused);
      frameRef.current?.contentWindow?.postMessage(
        { type: 'voxrelay-auth-motion', paused },
        window.location.origin,
      );
    }
    window.addEventListener('voxrelay:motion-pause', onPause);
    return () => { window.removeEventListener('voxrelay:motion-pause', onPause); };
  }, []);

  // Pass through search params + hash to the welcome page.
  const src = `/welcome-login.html${location.search || ''}${location.hash || ''}`;

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#f6f2ea', zIndex: 50 }}>
      <iframe
        data-voxrelay-login-frame
        ref={frameRef}
        src={src}
        title="VOXRELAY Sign in"
        onLoad={() => setFrameLoading(false)}
        style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
      />
      <FloatingAssistant />
    </div>
  );
}

export function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(() => Boolean(supabase));
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const client = supabase;
    if (!client) return;

    const { data: authListener } = client.auth.onAuthStateChange((event) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') {
        setRecoveryReady(true);
        setStatus(null);
      }
    });

    (async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');
        const tokenHash = params.get('token_hash');
        const type = params.get('type');

        if (code) {
          const { error } = await client.auth.exchangeCodeForSession(code);
          if (!active) return;
          if (error) {
            setStatus('This password reset link is invalid or has expired. Request a new link.');
          } else {
            setRecoveryReady(true);
            window.history.replaceState({}, document.title, window.location.pathname);
          }
          return;
        }

        if (tokenHash && type === 'recovery') {
          const { error } = await client.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
          if (!active) return;
          if (error) {
            setStatus('This password reset link is invalid or has expired. Request a new link.');
          } else {
            setRecoveryReady(true);
            window.history.replaceState({}, document.title, window.location.pathname);
          }
          return;
        }

        const { data } = await client.auth.getSession();
        if (active && data?.session) {
          setRecoveryReady(true);
        }
      } catch {
        if (active) setStatus('Unable to verify recovery link. Please request a new reset email.');
      } finally {
        if (active) setVerifying(false);
      }
    })();

    return () => {
      active = false;
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setStatus('Supabase is not configured.');
      return;
    }
    if (!recoveryReady) {
      setStatus('Open this page from a valid password reset link in your email.');
      return;
    }
    if (password.length < 12) {
      setStatus('Use at least 12 characters.');
      return;
    }
    setSubmitting(true);
    setStatus(null);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) setStatus(error.message);
      else navigate('/app', { replace: true });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PublicShell>
      <section className="subpage section-wrap">
        <span className="eyebrow">ACCOUNT RECOVERY</span>
        <h1>Choose a new password</h1>
        <form className="panel-form" onSubmit={onSubmit}>
          <Field label="New password (minimum 12 characters)" htmlFor="reset-pw">
            <Input
              id="reset-pw"
              type="password"
              required
              minLength={12}
              autoComplete="new-password"
              disabled={verifying || submitting}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Button type="submit" loading={submitting} disabled={verifying}>
            {verifying ? 'Verifying recovery link…' : 'Update password'}
          </Button>
          {status && <p className="form-error">{status}</p>}
        </form>
      </section>
    </PublicShell>
  );
}
