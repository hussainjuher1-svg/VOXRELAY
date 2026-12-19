import { useAuth } from '../context/hooks';
import { isInterpreterRole, resolveWorkspaceRole } from '../lib/workspaceRole';
import { InterpreterWorkspacePage } from './InterpreterWorkspace';
import { OrgWorkspacePage } from './OrgWorkspace';

export function WorkspaceGate() {
  const { user } = useAuth();
  const role = resolveWorkspaceRole(user);
  if (isInterpreterRole(role)) return <InterpreterWorkspacePage />;
  return <OrgWorkspacePage />;
}
