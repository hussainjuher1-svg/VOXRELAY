type WorkspaceRoleUser = {
  role?: unknown;
  app_metadata?: unknown;
};

const AUTH_ROLES = new Set(['authenticated', 'anon', 'service_role']);

export function getWorkspaceRole(user: WorkspaceRoleUser | null | undefined): string | undefined {
  const metadata = user?.app_metadata;
  const appRole =
    metadata && typeof metadata === 'object' && 'role' in metadata ? metadata.role : undefined;
  if (typeof appRole === 'string' && !AUTH_ROLES.has(appRole.toLowerCase())) return appRole;

  const role = user?.role;
  if (typeof role === 'string' && !AUTH_ROLES.has(role.toLowerCase())) return role;

  return undefined;
}
