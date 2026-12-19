import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { PublicShell } from '../components/PublicShell';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';
import { useAuth } from '../context/hooks';
import { sanitizeReturnTo } from '../lib/returnTo';
import { setRememberMePreference, supabase } from '../lib/supabaseClient';

export function LoginPage() {
  const { user, loading, refreshSession, completeSignIn } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const returnTo = sanitizeReturnTo(searchParams.get('returnTo'));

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

            respond({ handled: true });
            completeSignIn(result.user, result.session);
            navigate(returnTo, { replace: true });
          } catch {
            respond({ handled: true, error: 'Sign-in service is unavailable. Please try again.' });
          }
        })();
        return;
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
            completeSignIn({
              id: user.id,
              email: user.email,
              full_name: 'full_name' in user && typeof user.full_name === 'string' ? user.full_name : undefined,
              role: 'role' in user && typeof user.role === 'string' ? user.role : undefined,
            });
          }
          await refreshSession();
          navigate(returnTo, { replace: true });
        })();
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [completeSignIn, refreshSession, navigate, returnTo]);

  // Pass through search params + hash to the welcome page.
  const src = `/welcome-login.html${location.search || ''}${location.hash || ''}`;

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#f6f2ea', zIndex: 50 }}>
      <iframe
        ref={frameRef}
        src={src}
        title="VOXRELAY Sign in"
        style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
      />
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
