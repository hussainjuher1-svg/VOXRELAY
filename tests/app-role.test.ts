import { describe, expect, it } from 'vitest';
import { isOrganizationRole, resolveAppRole } from '../src/lib/appRole';

describe('app role resolution', () => {
  it('never treats the Supabase transport role as an app role', () => {
    const supabaseUser = { role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: {} };
    expect(resolveAppRole(supabaseUser)).toBe('interpreter');
    expect(isOrganizationRole(resolveAppRole(supabaseUser))).toBe(false);
  });

  it('prefers a server-controlled app_metadata role over the user role', () => {
    const user = { role: 'authenticated', app_metadata: { role: 'org_admin' }, user_metadata: { role: 'interpreter' } };
    expect(resolveAppRole(user)).toBe('org_admin');
    expect(isOrganizationRole('org_admin')).toBe(true);
  });

  it('keeps explicit organization roles on the organization workspace', () => {
    for (const role of ['owner', 'admin', 'coordinator', 'organization', 'platform_admin']) {
      expect(isOrganizationRole(role)).toBe(true);
    }
  });

  it('routes interpreter and missing roles to the interpreter workspace', () => {
    expect(resolveAppRole(null)).toBe('interpreter');
    expect(resolveAppRole({})).toBe('interpreter');
    expect(resolveAppRole({ role: 'interpreter' })).toBe('interpreter');
    expect(isOrganizationRole('interpreter')).toBe(false);
    expect(isOrganizationRole('user')).toBe(false);
    expect(isOrganizationRole(undefined)).toBe(false);
  });
});
