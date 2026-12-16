// Resolves the workspace role for a signed-in user.
//
// Supabase user objects carry a transport-level `role` ("authenticated" for a
// normal signed-in user) which is NOT an application role. Reading it directly
// sends every interpreter into the organization workspace. Only explicit
// application roles may choose a workspace; everything else is an interpreter.
//
// Hosted organization staff are invited with app_metadata.role = "interpreter"
// because Supabase's app metadata only carries platform roles, while their
// organization access lives in the `memberships` table (returned by
// GET /api/auth as `membership`, and mirrored on the user object). An active
// owner/admin/coordinator membership must therefore route to the organization
// workspace even when the base role says interpreter.

const TRANSPORT_ROLES = new Set(['authenticated', 'anon', 'anonymous', 'service_role']);
const ORGANIZATION_STAFF_ROLES = new Set(['owner', 'admin', 'coordinator']);

export type AppRoleMembership = {
  role?: unknown;
  status?: unknown;
  org_id?: unknown;
} | null | undefined;

type RoleCarrier =
  | {
      role?: unknown;
      // Supabase's UserAppMetadata/UserMetadata types have no properties in
      // common with `{ role?: unknown }`, which trips the strict weak-type
      // check in `tsc -b`. Accept any metadata object and read `.role` safely.
      app_metadata?: object | null;
      user_metadata?: object | null;
      membership?: AppRoleMembership;
      org_role?: unknown;
      org_id?: unknown;
      workspace?: unknown;
    }
  | null
  | undefined;

function metadataRole(metadata: object | null | undefined): unknown {
  if (!metadata || typeof metadata !== 'object') return undefined;
  return (metadata as { role?: unknown }).role;
}

function normalizeRole(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const role = value.trim();
  if (!role || TRANSPORT_ROLES.has(role.toLowerCase())) return null;
  return role;
}

function activeMembershipRole(membership: AppRoleMembership): string | null {
  if (!membership || typeof membership !== 'object') return null;
  if (membership.status !== undefined && membership.status !== null && membership.status !== 'active') {
    return null;
  }
  const role = normalizeRole(membership.role);
  return role && ORGANIZATION_STAFF_ROLES.has(role.toLowerCase()) ? role : null;
}

/**
 * Returns the application role, never Supabase's transport role.
 * Prefers `app_metadata.role` (server-controlled), then the user's explicit
 * role, then `user_metadata.role`. An active organization staff membership
 * upgrades a base interpreter role to that membership role. Defaults to
 * `interpreter`.
 */
export function resolveAppRole(user: RoleCarrier, membership?: AppRoleMembership): string {
  if (!user) return 'interpreter';
  const candidates = [metadataRole(user.app_metadata), user.role, metadataRole(user.user_metadata)];
  let explicit: string | null = null;
  for (const candidate of candidates) {
    const role = normalizeRole(candidate);
    if (role) {
      explicit = role;
      break;
    }
  }
  if (explicit && isOrganizationRole(explicit)) return explicit;

  const memberRole =
    activeMembershipRole(membership === undefined ? user.membership : membership) ||
    (user.org_id ? activeMembershipRole({ role: user.org_role, status: 'active' }) : null);
  if (memberRole) return memberRole;

  // An account can choose its workspace at sign-in (the organization tab sets
  // an explicit workspace signal). Without an organization role or staff
  // membership, that choice is the only way an organization sign-in reaches
  // the organization workspace; interpreters keep their own workspace.
  if (user.workspace === 'organization') return 'organization';

  return explicit || 'interpreter';
}

/** Interpreter (and unknown/missing) roles use the interpreter workspace; other app roles use the organization workspace. */
export function isOrganizationRole(role?: string | null): boolean {
  if (!role) return false;
  const r = role.toLowerCase();
  return r !== 'interpreter' && r !== 'user';
}
