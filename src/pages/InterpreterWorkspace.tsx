import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/hooks';

function roleLabel(role?: string) {
  if (!role) return 'Signed in · interpreter';
  const r = role.toLowerCase();
  if (r === 'interpreter') return 'Signed in · interpreter';
  if (r === 'platform_admin') return 'Signed in · platform admin';
  if (r === 'owner' || r === 'admin' || r === 'coordinator') return `Signed in · ${r.replace('_', ' ')}`;
  return `Signed in · ${role.replace('_', ' ')}`;
}

const PATH_TO_HASH: Record<string, string> = {
  '/app': '#overview',
  '/app/assignments': '#assignments',
  '/app/availability': '#availability',
  '/app/terminology': '#terminology',
  '/app/device-check': '#device',
  '/app/notes': '#notes',
  '/app/ai-note-taker': '#notes',
  '/app/support': '#overview',
  '/app/billing': '#overview',
  '/app/settings': '#overview',
  '/app/ops': '#overview',
  '/app/admin': '#overview',
  '/app/reports': '#overview',
  '/app/quality': '#overview',
  '/app/organization': '#overview',
};

export function InterpreterWorkspacePage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const frameRef = useRef<HTMLIFrameElement | null>(null);

  const userMeta = user && 'user_metadata' in user ? user.user_metadata : undefined;
  const appMeta = user && 'app_metadata' in user ? user.app_metadata : undefined;
  const email =
    user?.email ||
    (typeof userMeta?.email === 'string' ? userMeta.email : undefined) ||
    'interpreter@voxrelay.app';
  const role =
    (user && 'role' in user && typeof user.role === 'string' ? user.role : undefined) ||
    (typeof appMeta?.role === 'string' ? appMeta.role : undefined) ||
    'interpreter';

  // Map pathname to hash for deep links like /app/assignments -> #assignments
  const desiredHash = PATH_TO_HASH[location.pathname] || null;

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
        // apply hash after ready
        if (desiredHash && !window.location.hash) {
          try {
            const frame = frameRef.current;
            if (frame?.contentWindow) frame.contentWindow.location.hash = desiredHash;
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

  // When landing on /app/assignments etc., also push the hash so the iframe picks it up on load
  const initialSrc = desiredHash
    ? `/interpreter-workspace.html${desiredHash}`
    : '/interpreter-workspace.html';

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#e6e1cf' }}>
      <iframe
        ref={frameRef}
        src={initialSrc}
        title="VOXRELAY Interpreter Workspace"
        style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
        allow="microphone; camera; clipboard-read; clipboard-write; autoplay"
      />
    </div>
  );
}
