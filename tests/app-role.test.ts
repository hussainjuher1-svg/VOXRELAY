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

  it('routes an invited organization admin by active membership, not app_metadata', () => {
    // Hosted invite signup stores app_metadata.role = 'interpreter' because
    // Supabase app metadata only carries platform roles; organization authority
    // lives in the active membership row.
    const invited = {
      role: 'authenticated',
      app_metadata: { role: 'interpreter' },
      user_metadata: {},
      membership: { role: 'admin', status: 'active', org_id: 'org-1' },
    };
    expect(resolveAppRole(invited)).toBe('admin');
    expect(isOrganizationRole(resolveAppRole(invited))).toBe(true);
    // Owner/coordinator staff memberships route to the organization workspace too.
    expect(resolveAppRole({ app_metadata: { role: 'interpreter' }, membership: { role: 'owner', status: 'active' } })).toBe('owner');
    expect(resolveAppRole({ app_metadata: { role: 'interpreter' }, membership: { role: 'coordinator', status: 'active' } })).toBe('coordinator');
  });

  it('does not promote interpreters or removed memberships, and honours an explicit organization workspace choice', () => {
    const interpreterMember = {
      role: 'authenticated',
      app_metadata: { role: 'interpreter' },
      membership: { role: 'interpreter', status: 'active', org_id: 'org-1' },
    };
    expect(resolveAppRole(interpreterMember)).toBe('interpreter');
    expect(isOrganizationRole(resolveAppRole(interpreterMember))).toBe(false);

    const removedAdmin = {
      role: 'authenticated',
      app_metadata: { role: 'interpreter' },
      membership: { role: 'admin', status: 'removed', org_id: 'org-1' },
    };
    expect(resolveAppRole(removedAdmin)).toBe('interpreter');

    // A hosted organization sign-in tab sets a persisted workspace preference
    // even before a membership exists (for example the first owner).
    expect(resolveAppRole({ role: 'authenticated', workspace: 'organization' })).toBe('organization');
    expect(isOrganizationRole(resolveAppRole({ role: 'authenticated', workspace: 'organization' }))).toBe(true);
    expect(resolveAppRole({ role: 'authenticated', workspace: 'interpreter' })).toBe('interpreter');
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
