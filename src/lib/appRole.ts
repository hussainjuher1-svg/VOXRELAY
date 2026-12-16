// Resolves the workspace role for a signed-in user.
//
// Supabase user objects carry a transport-level `role` ("authenticated" for a
// normal signed-in user) which is NOT an application role. Reading it directly
// sends every interpreter into the organization workspace. Only explicit
// application roles may choose a workspace; everything else is an interpreter.

const TRANSPORT_ROLES = new Set(['authenticated', 'anon', 'anonymous', 'service_role']);

type RoleCarrier =
  | { role?: unknown; app_metadata?: { role?: unknown } | null; user_metadata?: { role?: unknown } | null }
  | null
  | undefined;

/**
 * Returns the application role, never Supabase's transport role.
 * Prefers `app_metadata.role` (server-controlled), then the user's explicit
 * role, then `user_metadata.role`. Defaults to `interpreter`.
 */
export function resolveAppRole(user: RoleCarrier): string {
  if (!user) return 'interpreter';
  const candidates = [user.app_metadata?.role, user.role, user.user_metadata?.role];
  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const role = candidate.trim();
      if (role && !TRANSPORT_ROLES.has(role.toLowerCase())) return role;
    }
  }
  return 'interpreter';
}

/** Interpreter (and unknown/missing) roles use the interpreter workspace; other app roles use the organization workspace. */
export function isOrganizationRole(role?: string | null): boolean {
  if (!role) return false;
  const r = role.toLowerCase();
  return r !== 'interpreter' && r !== 'user';
}
