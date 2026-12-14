import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { PublicShell } from '../components/PublicShell';
import { useCottonLoading, useCottonPending } from '../components/CottonLoading';
import { Button } from '../components/ui/Button';
import { FloatingAssistant } from '../components/FloatingAssistant';
import { Field, Input } from '../components/ui/Field';
import { useAuth } from '../context/hooks';
import { sanitizeReturnTo } from '../lib/returnTo';
import { supabase } from '../lib/supabaseClient';

export function LoginPage() {
  const { user, loading, refreshSession, completeSignIn } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const releaseLoading = useRef<(() => void) | null>(null);
  const [frameLoading, setFrameLoading] = useState(true);
  const cotton = useCottonLoading();
  useCottonPending(frameLoading, searchParams.get('mode') === 'signup' ? 'signup' : 'signin');
  const returnTo = sanitizeReturnTo(searchParams.get('returnTo'));

  useEffect(() => {
    if (!loading && user) {
      navigate(returnTo, { replace: true });
    }
  }, [loading, user, navigate, returnTo]);

  useEffect(() => {
    function onMessage(ev: MessageEvent) {
      if (ev.origin !== window.location.origin || ev.source !== frameRef.current?.contentWindow) return;
      const data = ev.data as any;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'voxrelay-auth-home') {
        navigate('/');
      }
      if (data.type === 'voxrelay-auth-loading') {
        if (data.active && !releaseLoading.current) releaseLoading.current = cotton?.begin(data.purpose === 'signup' ? 'signup' : data.purpose === 'create' ? 'create' : 'signin') ?? null;
        if (!data.active) { releaseLoading.current?.(); releaseLoading.current = null; }
      }
      if (data.type === 'voxrelay-auth-success') {
        void (async () => {
          // The iframe already completed the /api/auth call and the session cookie is set.
          // Refresh the React auth context so the app recognizes the session.
          if (data.user?.id) {
            completeSignIn(data.user);
          }
          await refreshSession();
          navigate(returnTo, { replace: true });
        })();
      }
    }
    window.addEventListener('message', onMessage);
    return () => { window.removeEventListener('message', onMessage); releaseLoading.current?.(); releaseLoading.current = null; };
  }, [completeSignIn, refreshSession, navigate, returnTo, cotton]);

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
  const navigate = useNavigate();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setStatus('Supabase is not configured.');
      return;
    }
    if (password.length < 12) {
      setStatus('Use at least 12 characters.');
      return;
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) setStatus(error.message);
    else navigate('/app', { replace: true });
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
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Button type="submit">Update password</Button>
          {status && <p className="form-error">{status}</p>}
        </form>
      </section>
    </PublicShell>
  );
}
