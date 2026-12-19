import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/hooks';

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
  '/app/assignments': '#requests',
  '/app/requests': '#requests',
  '/app/interpreters': '#interpreters',
  '/app/schedule': '#schedule',
  '/app/team': '#team',
  '/app/policies': '#policies',
  '/app/billing': '#billing',
  '/app/support': '#support',
  '/app/organization': '#overview',
  '/app/settings': '#policies',
  '/app/admin': '#team',
};

export function OrgWorkspacePage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const frameRef = useRef<HTMLIFrameElement | null>(null);

  const userMeta = user && 'user_metadata' in user ? user.user_metadata : undefined;
  const appMeta = user && 'app_metadata' in user ? user.app_metadata : undefined;
  const email =
    user?.email ||
    (typeof userMeta?.email === 'string' ? userMeta.email : undefined) ||
    'admin@organization.com';
  const role =
    (user && 'role' in user && typeof user.role === 'string' ? user.role : undefined) ||
    (typeof appMeta?.role === 'string' ? appMeta.role : undefined) ||
    'organization';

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
      if (ev.origin !== window.location.origin) return;
      const data = ev.data as Record<string, unknown> | null;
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
      if (data.type === 'voxrelay-signout') {
        void (async () => {
          try {
            await signOut();
          } finally {
            navigate('/login', { replace: true });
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
    <div style={{ position: 'fixed', inset: 0, background: '#e2dcca' }}>
      <iframe
        ref={frameRef}
        src={initialSrc}
        title="VOXRELAY Organization Workspace"
        style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
      />
    </div>
  );
}
