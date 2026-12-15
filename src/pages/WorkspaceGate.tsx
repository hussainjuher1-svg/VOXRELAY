import { useAuth } from '../context/hooks';
import { FloatingAssistant } from '../components/FloatingAssistant';
import { InterpreterWorkspacePage } from './InterpreterWorkspace';
import { OrgWorkspacePage } from './OrgWorkspace';

function isInterpreterRole(role?: string) {
  if (!role) return true;
  const r = role.toLowerCase();
  return r === 'interpreter' || r === 'user';
}

export function WorkspaceGate() {
  const { user } = useAuth();
  const role = (user as any)?.role || (user as any)?.app_metadata?.role || 'interpreter';
  return <>{isInterpreterRole(role) ? <InterpreterWorkspacePage /> : <OrgWorkspacePage />}<FloatingAssistant /></>;
}
