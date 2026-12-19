import { useAuth } from '../context/hooks';
import { InterpreterWorkspacePage } from './InterpreterWorkspace';
import { OrgWorkspacePage } from './OrgWorkspace';

function isInterpreterRole(role?: string) {
  if (!role) return true;
  const r = role.toLowerCase();
  return r === 'interpreter' || r === 'user';
}

export function WorkspaceGate() {
  const { user } = useAuth();
  const appMeta = user && 'app_metadata' in user ? user.app_metadata : undefined;
  const role =
    (user && 'role' in user && typeof user.role === 'string' ? user.role : undefined) ||
    (typeof appMeta?.role === 'string' ? appMeta.role : undefined) ||
    'interpreter';
  if (isInterpreterRole(role)) return <InterpreterWorkspacePage />;
  return <OrgWorkspacePage />;
}
