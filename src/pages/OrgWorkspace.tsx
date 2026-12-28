import { useEffect, useRef, useState } from 'react';
import { purposeForPath, useCottonPending } from '../components/cottonLoadingModel';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/hooks';
import { resolveAppRole } from '../lib/appRole';

function roleLabel(role?: string) {
  if (!role) return 'Signed in · organization';
  const r = role.toLowerCase();
  if (r === 'interpreter') return 'Signed in · interpreter';
  if (r === 'platform_admin') return 'Signed in · platform admin';
  if (r === 'owner' || r === 'admin' || r === 'coordinator' || r === 'org_admin' || r === 'organization')
    return `Signed in · organization`;
  return `Signed in · ${role.replace('_', ' ')}`;
}

const PATH_TO_HASH: Record<string, string> = {
  '/app': '#overview',
  '/app/assignments': '#assignments',
  '/app/requests': '#assignments',
  '/app/interpreters': '#interpreters',
  '/app/availability': '#availability',
  '/app/team': '#team',
  '/app/policies': '#rules',
  '/app/organization': '#overview',
  '/app/settings': '#rules',
  '/app/admin': '#team',
  '/app/audit': '#activity',
};

export function OrgWorkspacePage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const [frameLoading, setFrameLoading] = useState(true);
  useCottonPending(frameLoading, location.pathname === '/app' ? 'org' : purposeForPath(location.pathname));

  const userRecord = (user ?? null) as
    | { email?: string; user_metadata?: { email?: string } | null }
    | null;
  const email =
    userRecord?.email ||
    userRecord?.user_metadata?.email ||
    '';
  const role = resolveAppRole(user);

  const desiredHash = PATH_TO_HASH[location.pathname] || null;
  const initialSrc = desiredHash
    ? `/organization-workspace.html${desiredHash}`
    : '/organization-workspace.html';

  useEffect(() => {
    function sendUser() {
      const frame = frameRef.current;
      if (!frame?.contentWindow) return;
      frame.contentWindow.postMessage(
        { type: 'voxrelay-user', email, roleLabel: roleLabel(role) },
        window.location.origin
      );
    }

    function onMessage(ev: MessageEvent) {
      if (ev.origin !== window.location.origin || ev.source !== frameRef.current?.contentWindow) return;
      const data = ev.data as { type?: string } | null;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'voxrelay-ready') {
        sendUser();
        if (desiredHash) {
          try {
            const frame = frameRef.current;
            if (frame?.contentWindow && !frame.contentWindow.location.hash) {
              frame.contentWindow.location.hash = desiredHash;
            }
          } catch {
            // ignore
          }
        }
      }
      if (data.type === 'voxrelay-auth-expired') {
        void (async () => {
          try {
            await signOut();
          } catch {
            // Even if server sign-out fails, send the user back to /login.
          }
          navigate('/login', { replace: true, state: { cottonPurpose: 'signout' } });
        })();
      }
      if (data.type === 'voxrelay-signout') {
        void (async () => {
          try {
            await signOut();
            navigate('/login', { replace: true, state: { cottonPurpose: 'signout' } });
          } catch {
            frameRef.current?.contentWindow?.postMessage(
              { type: 'voxrelay-signout-failed' },
              window.location.origin
            );
          }
        })();
      }
    }

    window.addEventListener('message', onMessage);
    const t = window.setTimeout(sendUser, 300);
    const t2 = window.setTimeout(sendUser, 1200);
    return () => {
      window.removeEventListener('message', onMessage);
      window.clearTimeout(t);
      window.clearTimeout(t2);
    };
  }, [email, role, signOut, navigate, desiredHash]);

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'var(--bg, #0a0a0a)' }}>
      <iframe
        ref={frameRef}
        onLoad={() => setFrameLoading(false)}
        src={initialSrc}
        title="VOXRELAY Organization Workspace"
        allow=""
        referrerPolicy="same-origin"
        style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
      />
    </div>
  );
}
