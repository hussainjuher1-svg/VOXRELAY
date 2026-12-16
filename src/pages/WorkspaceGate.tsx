import { useAuth } from '../context/hooks';
import { FloatingAssistant } from '../components/FloatingAssistant';
import { InterpreterWorkspacePage } from './InterpreterWorkspace';
import { OrgWorkspacePage } from './OrgWorkspace';
import { isOrganizationRole, resolveAppRole } from '../lib/appRole';

export function WorkspaceGate() {
  const { user } = useAuth();
  const role = resolveAppRole(user as never);
  return <>{isOrganizationRole(role) ? <OrgWorkspacePage /> : <InterpreterWorkspacePage />}<FloatingAssistant /></>;
}
