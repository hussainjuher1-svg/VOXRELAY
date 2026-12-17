import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';
import { computeQualityIndicators, summarizeReports } from '../api/_lib/ops-metrics.js';

it('returns scoped, minimized, complete report inputs in a single database snapshot', async () => {
  const db = new PGlite();
  const actor = '00000000-0000-4000-8000-000000000001';
  const member = '00000000-0000-4000-8000-000000000002';
  const outsider = '00000000-0000-4000-8000-000000000003';
  const org = '00000000-0000-4000-8000-000000000004';
  const migration = fs.readFileSync('db/migrations/009_reporting_snapshot.sql', 'utf8');
  try {
    await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;' + fs.readFileSync('db/schema.sql', 'utf8') + migration + migration);
    const privilege = await db.query(`SELECT has_function_privilege('service_role', p.oid, 'execute') AS service,
      has_function_privilege('anon', p.oid, 'execute') AS anon,
      has_function_privilege('authenticated', p.oid, 'execute') AS authenticated
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'voxrelay' AND p.proname = 'reporting_snapshot'`);
    expect(privilege.rows[0]).toEqual({ service: true, anon: false, authenticated: false });
    await db.query('INSERT INTO voxrelay.organizations(id,name,created_by) VALUES ($1,$2,$3)', [org, 'test', actor]);
    await db.query("INSERT INTO voxrelay.memberships(org_id,user_id,role,status) VALUES ($1,$2,'admin','active'),($1,$3,'interpreter','active')", [org, actor, member]);
    await db.query(`INSERT INTO voxrelay.assignments(ref,owner_id,org_id,status,duration_minutes,language_pair,modality,personal_note)
      SELECT 'TEST-'||n, $1::uuid, $2::uuid, 'completed', 30, 'en-bn', 'onsite', 'secret' FROM generate_series(1,10005) n`, [member, org]);
    const row = await db.query("INSERT INTO voxrelay.assignments(ref,owner_id,status,duration_minutes) VALUES ('OUTSIDE',$1,'completed',40) RETURNING id", [outsider]);
    const get = async (who, orgId, kind) => (await db.query('SELECT voxrelay.reporting_snapshot($1,$2,$3) AS snapshot', [who, orgId, kind])).rows[0].snapshot;
    const data = await get(actor, org, 'quality');
    expect(data.assignments).toHaveLength(10005);
    expect(data.assignments[0]).not.toHaveProperty('personal_note');
    expect(computeQualityIndicators({ assignments: data.assignments, assignmentEvents: data.events, deviceChecks: data.checks, sessionDocs: data.docs, followups: data.followups })[0].denominator).toBe(10005);
    expect(summarizeReports((await get(actor, org, 'reports')).assignments)).toMatchObject({ sessions: 10005, totalMinutes: 300150 });
    expect((await get(member, null, 'reports')).assignments).toHaveLength(10005);
    expect((await get(outsider, null, 'reports')).assignments.map((a) => a.id)).toEqual([row.rows[0].id]);
    expect(await get(member, org, 'quality')).toBeNull();
    expect(await get(outsider, org, 'reports')).toBeNull();
  } finally { await db.close(); }
}, 30000);
