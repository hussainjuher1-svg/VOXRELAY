type RoleAwareUser =
  | {
      role?: unknown;
      app_metadata?: Record<string, unknown> | null;
    }
  | null
  | undefined;

/**
 * Resolves the VOXRELAY application role for either a local SQLite user or a
 * Supabase Auth user. Supabase Auth always sets `user.role = 'authenticated'`,
 * while the VOXRELAY role lives in `user.app_metadata.role`.
 */
export function resolveWorkspaceRole(user: RoleAwareUser): string {
  if (!user || typeof user !== 'object') return 'interpreter';

  const appMeta = 'app_metadata' in user ? user.app_metadata : undefined;
  if (appMeta && typeof appMeta.role === 'string' && appMeta.role.trim()) {
    return appMeta.role.trim();
  }

  if ('role' in user && typeof user.role === 'string') {
    const raw = user.role.trim();
    if (raw && raw.toLowerCase() !== 'authenticated' && raw.toLowerCase() !== 'anon') {
      return raw;
    }
  }

  return 'interpreter';
}

export function isInterpreterRole(role?: string): boolean {
  if (!role) return true;
  const r = role.toLowerCase();
  return r === 'interpreter' || r === 'user';
}
