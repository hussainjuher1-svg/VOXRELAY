import crypto from 'node:crypto';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const authStubSql = `
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
`;

const migrations = fs
  .readdirSync('db/migrations')
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((f) => fs.readFileSync(`db/migrations/${f}`, 'utf8'));
const schemaSql = fs.readFileSync('db/schema.sql', 'utf8');
const lockdownSql = fs.readFileSync('db/lockdown.sql', 'utf8');

describe('Organization Workspace multi-tenant schema, strict org_id RLS & RPCs', () => {
  let db;

  const orgA = crypto.randomUUID();
  const orgB = crypto.randomUUID();
  const adminA = crypto.randomUUID();
  const coordA = crypto.randomUUID();
  const interpA = crypto.randomUUID();
  const adminB = crypto.randomUUID();
  const outsider = crypto.randomUUID();
  let rosterA1;
  let rosterA2;
  let rosterB1;
  let assignA;
  let assignB;
  let memAdminA;
  let memCoordA;
  let memInterpA;

  async function asAuthenticated(userId, fn) {
    await db.exec('BEGIN');
    try {
      // Simulate a future direct authenticated session inside an isolated rolled-back tx.
      await db.exec(`
        GRANT USAGE ON SCHEMA voxrelay TO authenticated;
        GRANT USAGE ON SCHEMA auth TO authenticated;
        GRANT EXECUTE ON FUNCTION voxrelay.auth_is_org_member(uuid) TO authenticated;
        GRANT EXECUTE ON FUNCTION voxrelay.auth_has_org_role(uuid, text[]) TO authenticated;
        GRANT SELECT, INSERT, UPDATE, DELETE ON
          voxrelay.organizations,
          voxrelay.memberships,
          voxrelay.invitations,
          voxrelay.org_roster_members,
          voxrelay.org_availability_slots,
          voxrelay.availability_overrides,
          voxrelay.org_governance_rules,
          voxrelay.assistance_policies,
          voxrelay.assignments,
          voxrelay.assignment_events,
          voxrelay.audit_events
        TO authenticated;
        SELECT set_config('request.jwt.claim.sub', '${userId}', true);
        SET LOCAL ROLE authenticated;
      `);
      return await fn();
    } finally {
      await db.exec('ROLLBACK');
    }
  }

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(authStubSql);
    await db.exec(schemaSql);
    for (const sql of migrations) {
      await db.exec(sql);
    }
    // Re-run migration 013, 014 and lockdown twice to confirm idempotency & policy preservation.
    const mig013 = fs.readFileSync('db/migrations/013_org_workspace_multitenant.sql', 'utf8');
    const mig014 = fs.readFileSync('db/migrations/014_org_workspace_hardening.sql', 'utf8');
    await db.exec(mig013);
    await db.exec(mig014);
    await db.exec(lockdownSql);
    await db.exec(lockdownSql);

    await db.query(
      `INSERT INTO voxrelay.organizations (id, name, created_by) VALUES ($1, 'Clinic Alpha', $3), ($2, 'Clinic Beta', $4)`,
      [orgA, orgB, adminA, adminB]
    );
    memAdminA = (await db.query(
      `INSERT INTO voxrelay.memberships (org_id, user_id, role, status) VALUES ($1, $2, 'admin', 'active') RETURNING id`,
      [orgA, adminA]
    )).rows[0].id;
    memCoordA = (await db.query(
      `INSERT INTO voxrelay.memberships (org_id, user_id, role, status) VALUES ($1, $2, 'coordinator', 'active') RETURNING id`,
      [orgA, coordA]
    )).rows[0].id;
    memInterpA = (await db.query(
      `INSERT INTO voxrelay.memberships (org_id, user_id, role, status) VALUES ($1, $2, 'interpreter', 'active') RETURNING id`,
      [orgA, interpA]
    )).rows[0].id;
    await db.query(
      `INSERT INTO voxrelay.memberships (org_id, user_id, role, status) VALUES ($1, $2, 'admin', 'active')`,
      [orgB, adminB]
    );

    rosterA1 = (await db.query(
      `INSERT INTO voxrelay.org_roster_members (org_id, user_id, display_name, initials, email, language_pairs, credentials_status)
       VALUES ($1, $2, 'Amira K.', 'AK', 'amira@alpha.test', ARRAY['Arabic', 'English'], 'verified') RETURNING id`,
      [orgA, interpA]
    )).rows[0].id;
    rosterA2 = (await db.query(
      `INSERT INTO voxrelay.org_roster_members (org_id, display_name, initials, email, language_pairs, credentials_status)
       VALUES ($1, 'Unverified Sam', 'US', 'sam@alpha.test', ARRAY['Bengali', 'English'], 'pending') RETURNING id`,
      [orgA]
    )).rows[0].id;
    rosterB1 = (await db.query(
      `INSERT INTO voxrelay.org_roster_members (org_id, display_name, initials, email, language_pairs, credentials_status)
       VALUES ($1, 'Beta Interp', 'BI', 'beta@beta.test', ARRAY['Spanish', 'English'], 'verified') RETURNING id`,
      [orgB]
    )).rows[0].id;

    await db.query(
      `INSERT INTO voxrelay.org_availability_slots (org_id, roster_id, day_of_week, status, window_label)
       VALUES ($1, $2, 1, 'available', '09–13'), ($3, $4, 1, 'gap', '')`,
      [orgA, rosterA1, orgB, rosterB1]
    );
    await db.query(
      `INSERT INTO voxrelay.org_governance_rules (org_id, ai_note_taker, recording_allowed, require_briefing_ack, identifier_check, verified_only)
       VALUES ($1, false, false, true, true, true), ($2, true, false, false, true, false)`,
      [orgA, orgB]
    );

    assignA = (await db.query(
      `INSERT INTO voxrelay.assignments (ref, owner_id, org_id, roster_id, start_at, duration_minutes, language_pair, modality, briefing)
       VALUES ('VR-ALPHA-1', $1, $2, $3, '2027-01-10T10:00:00Z', 45, 'Arabic ↔ English', 'video_remote', 'Cardiology follow-up') RETURNING id`,
      [interpA, orgA, rosterA1]
    )).rows[0].id;
    assignB = (await db.query(
      `INSERT INTO voxrelay.assignments (ref, owner_id, org_id, roster_id, start_at, duration_minutes, language_pair, modality, briefing)
       VALUES ('VR-BETA-1', $1, $2, $3, '2027-01-10T11:00:00Z', 60, 'Spanish ↔ English', 'video_remote', 'Beta clinic') RETURNING id`,
      [adminB, orgB, rosterB1]
    )).rows[0].id;

    await db.query(
      `INSERT INTO voxrelay.audit_events (actor_id, org_id, area, type, object_ref, result)
       VALUES ($1::uuid, $2::uuid, 'governance', 'rules_updated', $2::text, 'ok'),
              ($3::uuid, $4::uuid, 'governance', 'rules_updated', $4::text, 'ok')`,
      [adminA, orgA, adminB, orgB]
    );
    await db.query(
      `INSERT INTO voxrelay.invitations (org_id, email, role, token_hash, expires_at)
       VALUES ($1, 'new-a@alpha.test', 'coordinator', 'hash-a-1', now() + interval '7 days'),
              ($2, 'new-b@beta.test', 'admin', 'hash-b-1', now() + interval '7 days')`,
      [orgA, orgB]
    );
  }, 30000);

  afterAll(async () => {
    if (db) await db.close();
  });

  it('preserves strict lockdown (revoked anon/authenticated grants) while keeping org_tenant_* RLS policies intact', async () => {
    const rls = await db.query(
      `SELECT c.relname, c.relrowsecurity
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'voxrelay' AND c.relname IN (
         'organizations','memberships','invitations','org_roster_members',
         'org_availability_slots','availability_overrides','org_governance_rules',
         'assistance_policies','assignments','assignment_events','audit_events','assignment_create_keys'
       )`
    );
    for (const row of rls.rows) {
      expect(row.relrowsecurity).toBe(true);
    }

    const priv = await db.query(`
      SELECT
        has_schema_privilege('anon', 'voxrelay', 'USAGE') AS anon_schema,
        has_schema_privilege('authenticated', 'voxrelay', 'USAGE') AS auth_schema,
        has_table_privilege('anon', 'voxrelay.org_roster_members', 'SELECT') AS anon_roster,
        has_table_privilege('authenticated', 'voxrelay.org_roster_members', 'SELECT') AS auth_roster,
        has_table_privilege('service_role', 'voxrelay.org_roster_members', 'SELECT') AS sr_roster,
        has_function_privilege('anon', 'voxrelay.save_org_governance_rules(uuid,uuid,jsonb)', 'EXECUTE') AS anon_rpc,
        has_function_privilege('authenticated', 'voxrelay.save_org_governance_rules(uuid,uuid,jsonb)', 'EXECUTE') AS auth_rpc,
        has_function_privilege('service_role', 'voxrelay.save_org_governance_rules(uuid,uuid,jsonb)', 'EXECUTE') AS sr_rpc
    `);
    expect(priv.rows[0]).toEqual({
      anon_schema: false,
      auth_schema: false,
      anon_roster: false,
      auth_roster: false,
      sr_roster: true,
      anon_rpc: false,
      auth_rpc: false,
      sr_rpc: true,
    });

    const policies = await db.query(
      `SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'voxrelay' AND policyname LIKE 'org_tenant_%'`
    );
    expect(policies.rows.length).toBeGreaterThanOrEqual(30);
  });

  it('prevents cross-tenant composite foreign key linking and org reassignment at schema level', async () => {
    // Org A availability slot cannot reference Org B roster member
    await expect(
      db.query(
        `INSERT INTO voxrelay.org_availability_slots (org_id, roster_id, day_of_week, status) VALUES ($1, $2, 2, 'available')`,
        [orgA, rosterB1]
      )
    ).rejects.toThrow();

    // Personal assignment (org_id NULL) cannot reference tenant roster_id
    await expect(
      db.query(
        `INSERT INTO voxrelay.assignments (ref, owner_id, org_id, roster_id) VALUES ('VR-BAD-ROSTER', $1, NULL, $2)`,
        [interpA, rosterA1]
      )
    ).rejects.toThrow();

    // Existing org assignment cannot be reassigned to another org or detached while org exists
    await expect(
      db.query(`UPDATE voxrelay.assignments SET org_id = $1 WHERE id = $2`, [orgB, assignA])
    ).rejects.toThrow(/different organization/i);
    await expect(
      db.query(`UPDATE voxrelay.assignments SET org_id = NULL WHERE id = $1`, [assignA])
    ).rejects.toThrow(/different organization/i);
  });

  it('isolates all tenant tables strictly by org_id for org admins, coordinators, interpreters, and outsiders', async () => {
    // Org A admin sees ONLY Org A rows across every table
    await asAuthenticated(adminA, async () => {
      expect((await db.query('SELECT id FROM voxrelay.organizations')).rows.map((r) => r.id)).toEqual([orgA]);
      expect((await db.query('SELECT id FROM voxrelay.org_roster_members')).rows.map((r) => r.id).sort()).toEqual([rosterA1, rosterA2].sort());
      expect((await db.query('SELECT org_id FROM voxrelay.org_availability_slots')).rows.map((r) => r.org_id)).toEqual([orgA]);
      expect((await db.query('SELECT org_id FROM voxrelay.org_governance_rules')).rows.map((r) => r.org_id)).toEqual([orgA]);
      expect((await db.query('SELECT id FROM voxrelay.assignments')).rows.map((r) => r.id)).toEqual([assignA]);
      expect((await db.query('SELECT org_id FROM voxrelay.audit_events')).rows.map((r) => r.org_id)).toEqual([orgA]);
      expect((await db.query('SELECT org_id FROM voxrelay.invitations')).rows.map((r) => r.org_id)).toEqual([orgA]);

      // Cross-tenant INSERT blocked by WITH CHECK (use SAVEPOINT so tx stays healthy)
      await db.exec('SAVEPOINT sp_cross_insert');
      await expect(
        db.query(`INSERT INTO voxrelay.org_roster_members (org_id, display_name, initials) VALUES ($1, 'Intruder', 'IN')`, [orgB])
      ).rejects.toThrow();
      await db.exec('ROLLBACK TO SAVEPOINT sp_cross_insert');
      await db.exec('RELEASE SAVEPOINT sp_cross_insert');

      // Cross-tenant UPDATE affects 0 rows
      const upd = await db.query(`UPDATE voxrelay.assignments SET briefing = 'hacked' WHERE id = $1 RETURNING id`, [assignB]);
      expect(upd.rows).toHaveLength(0);
    });

    // Org A coordinator can read assignments/roster/availability/rules, cannot read audit logs or invitations, cannot edit governance rules
    await asAuthenticated(coordA, async () => {
      expect((await db.query('SELECT id FROM voxrelay.assignments')).rows.map((r) => r.id)).toEqual([assignA]);
      expect((await db.query('SELECT id FROM voxrelay.org_roster_members')).rows).toHaveLength(2);
      expect((await db.query('SELECT org_id FROM voxrelay.org_governance_rules')).rows).toHaveLength(1);
      expect((await db.query('SELECT id FROM voxrelay.audit_events')).rows).toHaveLength(0);
      expect((await db.query('SELECT id FROM voxrelay.invitations')).rows).toHaveLength(0);
      const updRules = await db.query(`UPDATE voxrelay.org_governance_rules SET ai_note_taker = true WHERE org_id = $1 RETURNING id`, [orgA]);
      expect(updRules.rows).toHaveLength(0);
    });

    // Org A interpreter sees only their own roster row, own availability, own assignment, and org rules; zero audit/invitations
    await asAuthenticated(interpA, async () => {
      expect((await db.query('SELECT id FROM voxrelay.org_roster_members')).rows.map((r) => r.id)).toEqual([rosterA1]);
      expect((await db.query('SELECT roster_id FROM voxrelay.org_availability_slots')).rows.map((r) => r.roster_id)).toEqual([rosterA1]);
      expect((await db.query('SELECT id FROM voxrelay.assignments')).rows.map((r) => r.id)).toEqual([assignA]);
      expect((await db.query('SELECT org_id FROM voxrelay.org_governance_rules')).rows.map((r) => r.org_id)).toEqual([orgA]);
      expect((await db.query('SELECT id FROM voxrelay.audit_events')).rows).toHaveLength(0);
      expect((await db.query('SELECT id FROM voxrelay.invitations')).rows).toHaveLength(0);
    });

    // Outsider sees zero org rows anywhere
    await asAuthenticated(outsider, async () => {
      expect((await db.query('SELECT id FROM voxrelay.organizations')).rows).toHaveLength(0);
      expect((await db.query('SELECT id FROM voxrelay.org_roster_members')).rows).toHaveLength(0);
      expect((await db.query('SELECT id FROM voxrelay.org_availability_slots')).rows).toHaveLength(0);
      expect((await db.query('SELECT id FROM voxrelay.org_governance_rules')).rows).toHaveLength(0);
      expect((await db.query('SELECT id FROM voxrelay.assignments')).rows).toHaveLength(0);
      expect((await db.query('SELECT id FROM voxrelay.audit_events')).rows).toHaveLength(0);
      expect((await db.query('SELECT id FROM voxrelay.invitations')).rows).toHaveLength(0);
    });
  });

  it('executes atomic governance, member role, and org assignment RPCs with audit trail and policy enforcement', async () => {
    // Coordinator cannot save governance rules
    const denied = await db.query(
      `SELECT voxrelay.save_org_governance_rules($1, $2, '{"ai_note_taker":true}'::jsonb) AS res`,
      [coordA, orgA]
    );
    expect(denied.rows[0].res).toEqual({ ok: false, code: 'forbidden' });

    // Admin updates governance rules -> version increments & audit written atomically
    const saved = await db.query(
      `SELECT voxrelay.save_org_governance_rules($1, $2, '{"ai_note_taker":true}'::jsonb) AS res`,
      [adminA, orgA]
    );
    expect(saved.rows[0].res.ok).toBe(true);
    expect(saved.rows[0].res.rules.ai_note_taker).toBe(true);
    expect(saved.rows[0].res.rules.verified_only).toBe(true);
    expect(saved.rows[0].res.rules.version).toBe(2);

    // verified_only blocks unverified roster member assignment
    const blocked = await db.query(
      `SELECT voxrelay.create_org_assignment($1, $2, $3::jsonb) AS res`,
      [
        adminA,
        orgA,
        JSON.stringify({
          ref: 'VR-BLOCKED-1',
          roster_id: rosterA2,
          start_at: '2027-02-01T10:00:00Z',
          duration_minutes: 30,
          time_zone: 'UTC',
          language_pair: 'Bengali ↔ English',
          modality: 'video_remote',
          category: 'Intake',
          briefing: 'Medical intake session',
        }),
      ]
    );
    expect(blocked.rows[0].res).toEqual({ ok: false, code: 'unverified_interpreter' });

    // Verified roster member succeeds and sets offered status + assignment event + audit log
    const created = await db.query(
      `SELECT voxrelay.create_org_assignment($1, $2, $3::jsonb) AS res`,
      [
        adminA,
        orgA,
        JSON.stringify({
          ref: 'VR-ORG-OK-1',
          roster_id: rosterA1,
          start_at: '2027-02-01T10:00:00Z',
          duration_minutes: 45,
          time_zone: 'UTC',
          language_pair: 'Arabic ↔ English',
          modality: 'video_remote',
          category: 'Cardiology',
          briefing: 'Follow-up consultation',
        }),
      ]
    );
    expect(created.rows[0].res.ok).toBe(true);
    expect(created.rows[0].res.assignment.status).toBe('offered');
    expect(created.rows[0].res.assignment.owner_id).toBe(interpA);

    // Cross-org member role update returns not_found; last admin cannot demote self
    const selfDemote = await db.query(
      `SELECT voxrelay.update_org_member_role($1, $2, $3, 'coordinator') AS res`,
      [adminA, orgA, memAdminA]
    );
    expect(selfDemote.rows[0].res).toEqual({ ok: false, code: 'last_admin' });

    const promoteCoord = await db.query(
      `SELECT voxrelay.update_org_member_role($1, $2, $3, 'admin') AS res`,
      [adminA, orgA, memCoordA]
    );
    expect(promoteCoord.rows[0].res.ok).toBe(true);
    expect(promoteCoord.rows[0].res.membership.role).toBe('admin');

    // Audit trail recorded all mutations
    const audit = await db.query(
      `SELECT type FROM voxrelay.audit_events WHERE org_id = $1 ORDER BY id ASC`,
      [orgA]
    );
    expect(audit.rows.map((r) => r.type)).toEqual(
      expect.arrayContaining(['rules_updated', 'assignment_created', 'member_role_updated'])
    );
    expect(memInterpA).toBeTruthy();
  });

  it('enforces migration 014 hardening: TRUNCATE block, NULL invite guard, verified_only owner check, org invite lifecycle, and safe org delete', async () => {
    // audit_events blocks TRUNCATE
    await expect(db.exec('TRUNCATE voxrelay.audit_events')).rejects.toThrow(/append-only/i);

    // reserve_access_invite rejects NULL p_email
    const reqId = (await db.query(
      `INSERT INTO voxrelay.access_requests (email, status, invite_token_hash, invite_expires_at)
       VALUES ('nulltest@vox.test', 'approved', 'hash-null-email', now() + interval '1 day') RETURNING id`
    )).rows[0].id;
    const nullRes = (await db.query(
      `SELECT voxrelay.reserve_access_invite('hash-null-email', NULL, 60) AS res`
    )).rows[0].res;
    expect(nullRes).toEqual({ ok: false, code: 'email_mismatch' });
    expect(reqId).toBeTruthy();

    // Two-phase org invitation create -> duplicate blocked -> reserve -> finalize -> accepted
    const invCreate = (await db.query(
      `SELECT voxrelay.create_org_invitation($1, $2, 'newinterp@alpha.test', 'interpreter', 'org-inv-hash-1', now() + interval '7 days', '{"display_name":"New Interp","language_pairs":["Spanish","English"],"credentials_status":"verified"}'::jsonb) AS res`,
      [adminA, orgA]
    )).rows[0].res;
    expect(invCreate.ok).toBe(true);
    const dupInv = (await db.query(
      `SELECT voxrelay.create_org_invitation($1, $2, 'newinterp@alpha.test', 'admin', 'org-inv-hash-2', now() + interval '7 days', NULL) AS res`,
      [adminA, orgA]
    )).rows[0].res;
    expect(dupInv).toEqual({ ok: false, code: 'duplicate_invite' });

    const newUserId = crypto.randomUUID();
    const resInv = (await db.query(
      `SELECT voxrelay.reserve_org_invite('org-inv-hash-1', 'newinterp@alpha.test', 60) AS res`
    )).rows[0].res;
    expect(resInv.ok).toBe(true);
    const finInv = (await db.query(
      `SELECT voxrelay.finalize_org_invite($1, $2, $3, 'newinterp@alpha.test') AS res`,
      [resInv.id, resInv.claim_token, newUserId]
    )).rows[0].res;
    expect(finInv).toMatchObject({ ok: true, org_id: orgA, role: 'interpreter' });

    // verified_only blocks owner_id without verified roster row when roster_id is NULL
    const unverifiedUser = crypto.randomUUID();
    await db.query(
      `INSERT INTO voxrelay.memberships (org_id, user_id, role, status) VALUES ($1, $2, 'interpreter', 'active')`,
      [orgA, unverifiedUser]
    );
    const bypassAttempt = (await db.query(
      `SELECT voxrelay.create_org_assignment($1, $2, $3::jsonb) AS res`,
      [
        adminA,
        orgA,
        JSON.stringify({
          ref: 'VR-BYPASS-TRY',
          owner_id: unverifiedUser,
          start_at: '2027-03-01T10:00:00Z',
          duration_minutes: 30,
          time_zone: 'UTC',
          language_pair: 'Arabic ↔ English',
          modality: 'video_remote',
          category: 'Check',
          briefing: 'Should be blocked',
        }),
      ]
    )).rows[0].res;
    expect(bypassAttempt).toEqual({ ok: false, code: 'unverified_interpreter' });

    // Deleting an org cleanly clears org_id and roster_id on assignments without tripping triggers/CHECKs
    const tempOrg = crypto.randomUUID();
    const tempAdmin = crypto.randomUUID();
    await db.query(`INSERT INTO voxrelay.organizations (id, name, created_by) VALUES ($1, 'Temp Clinic', $2)`, [tempOrg, tempAdmin]);
    await db.query(`INSERT INTO voxrelay.memberships (org_id, user_id, role, status) VALUES ($1, $2, 'admin', 'active')`, [tempOrg, tempAdmin]);
    const tempRoster = (await db.query(
      `INSERT INTO voxrelay.org_roster_members (org_id, user_id, display_name, initials, credentials_status)
       VALUES ($1, $2, 'Temp R', 'TR', 'verified') RETURNING id`,
      [tempOrg, tempAdmin]
    )).rows[0].id;
    const tempAssign = (await db.query(
      `INSERT INTO voxrelay.assignments (ref, owner_id, org_id, roster_id, start_at, duration_minutes, language_pair, modality, briefing)
       VALUES ('VR-TEMP-DEL', $1, $2, $3, '2027-04-01T10:00:00Z', 30, 'Arabic ↔ English', 'video_remote', 'Temp') RETURNING id`,
      [tempAdmin, tempOrg, tempRoster]
    )).rows[0].id;
    await db.query(`DELETE FROM voxrelay.organizations WHERE id = $1`, [tempOrg]);
    const detached = (await db.query(`SELECT org_id, roster_id FROM voxrelay.assignments WHERE id = $1`, [tempAssign])).rows[0];
    expect(detached).toEqual({ org_id: null, roster_id: null });
  });
});
