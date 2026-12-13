import { useAuth } from '../context/hooks';
import { getWorkspaceRole } from '../lib/workspaceRole';
import { InterpreterWorkspacePage } from './InterpreterWorkspace';
import { OrgWorkspacePage } from './OrgWorkspace';

function isInterpreterRole(role?: string) {
  if (!role) return true;
  const r = role.toLowerCase();
  return r === 'interpreter' || r === 'user';
}

export function WorkspaceGate() {
  const { user } = useAuth();
  const role = getWorkspaceRole(user) || 'interpreter';
  if (isInterpreterRole(role)) return <InterpreterWorkspacePage />;
  return <OrgWorkspacePage />;
}
