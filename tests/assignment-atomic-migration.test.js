import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { describe, it, expect } from 'vitest';

const schema = fs.readFileSync('db/schema.sql', 'utf8');
const migration = fs.readFileSync('db/migrations/005_atomic_assignment_transition.sql', 'utf8');
const deletion = fs.readFileSync('db/migrations/007_atomic_assignment_delete.sql', 'utf8');
const creation = fs.readFileSync('db/migrations/006_atomic_assignment_create.sql', 'utf8');

describe('atomic assignment transition migration', () => {
  it('restricts execution, rolls back event failures, and detects stale versions', async () => {
    const db = new PGlite();
    try {
      await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;' + schema + migration + migration);
      const priv = await db.query(`SELECT has_function_privilege('service_role', p.oid, 'EXECUTE') AS service,
        has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
        has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated, p.prosecdef
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname='voxrelay' AND p.proname='apply_assignment_transition'`);
      expect(priv.rows[0]).toEqual({ service: true, anon: false, authenticated: false, prosecdef: true });
      await db.exec(`INSERT INTO voxrelay.assignments(id, ref, owner_id, status, updated_at)
        VALUES ('00000000-0000-4000-8000-000000000001', 'VR-ATOMIC',
        '00000000-0000-4000-8000-000000000002', 'scheduled', '2026-01-01T00:00:00Z');
        CREATE FUNCTION voxrelay.reject_event() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'event rejected'; END $$;
        CREATE TRIGGER reject_event BEFORE INSERT ON voxrelay.assignment_events FOR EACH ROW EXECUTE FUNCTION voxrelay.reject_event();`);
      const call = `SELECT voxrelay.apply_assignment_transition(
        '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002',
        '2026-01-01T00:00:00Z', '{"status":"preparation_required","updated_at":"2026-01-01T00:00:01Z"}',
        'preparation_started', '{}') AS result`;
      await expect(db.query(call)).rejects.toThrow('event rejected');
      expect((await db.query('SELECT status FROM voxrelay.assignments')).rows[0].status).toBe('scheduled');
      await db.exec('DROP TRIGGER reject_event ON voxrelay.assignment_events');
      expect((await db.query(call)).rows[0].result.ok).toBe(true);
      expect((await db.query(call)).rows[0].result).toEqual({ ok: false, code: 'conflict' });
      expect((await db.query('SELECT count(*)::int AS n FROM voxrelay.assignment_events')).rows[0].n).toBe(1);
      await expect(db.query(`SELECT voxrelay.apply_assignment_transition('00000000-0000-4000-8000-000000000001',
        '00000000-0000-4000-8000-000000000002', '2026-01-01T00:00:01Z',
        '{"owner_id":"00000000-0000-4000-8000-000000000003","updated_at":"2026-01-01T00:00:02Z"}',
        'preparation_started', '{}')`)).rejects.toThrow('Invalid assignment transition');
    } finally { await db.close(); }
  }, 30000);
  it('atomically creates assignments, restricts grants and rechecks organization membership', async () => {
    const db = new PGlite();
    const actor = '00000000-0000-4000-8000-000000000001';
    const owner = '00000000-0000-4000-8000-000000000002';
    const org = '00000000-0000-4000-8000-000000000003';
    const record = { ref: 'VR-CREATE', owner_id: owner, org_id: org, start_at: '2027-01-01T10:00:00Z',
      duration_minutes: 30, time_zone: 'UTC', language_pair: 'en-bn', modality: 'video_remote', category: '', checklist: [], personal_note: '' };
    const call = () => db.query('SELECT voxrelay.create_assignment_with_event($1::uuid, $2::jsonb) AS result', [actor, JSON.stringify(record)]);
    try {
      await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;' + schema + creation + creation);
      const priv = await db.query(`SELECT has_function_privilege('service_role', p.oid, 'EXECUTE') AS service,
        has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
        has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated
        FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
        WHERE n.nspname='voxrelay' AND p.proname='create_assignment_with_event'`);
      expect(priv.rows[0]).toEqual({ service: true, anon: false, authenticated: false });
      await db.exec(`INSERT INTO voxrelay.organizations(id,name,created_by) VALUES ('${org}', 'Test', '${actor}');
        INSERT INTO voxrelay.memberships(org_id,user_id,role,status) VALUES
          ('${org}', '${actor}', 'admin', 'active'), ('${org}', '${owner}', 'interpreter', 'removed');`);
      expect((await call()).rows[0].result).toEqual({ ok: false, code: 'not_found' });
      await db.exec(`UPDATE voxrelay.memberships SET status='active' WHERE user_id='${owner}';
        CREATE FUNCTION voxrelay.reject_create_event() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'event rejected'; END $$;
        CREATE TRIGGER reject_create_event BEFORE INSERT ON voxrelay.assignment_events FOR EACH ROW EXECUTE FUNCTION voxrelay.reject_create_event();`);
      await expect(call()).rejects.toThrow('event rejected');
      expect((await db.query('SELECT count(*)::int AS n FROM voxrelay.assignments')).rows[0].n).toBe(0);
      await db.exec('DROP TRIGGER reject_create_event ON voxrelay.assignment_events');
      const created = (await call()).rows[0].result;
      expect(created.ok).toBe(true);
      expect(created.assignment).toMatchObject({ owner_id: owner, status: 'offered', offer_state: 'pending' });
      expect((await db.query('SELECT type FROM voxrelay.assignment_events')).rows[0].type).toBe('offer_created');
    } finally { await db.close(); }
  }, 30000);

  it('deletes only the owner version and rolls back when audit insertion fails', async () => {
    const db = new PGlite();
    const id = '00000000-0000-4000-8000-000000000001';
    const owner = '00000000-0000-4000-8000-000000000002';
    const other = '00000000-0000-4000-8000-000000000003';
    const call = (actor, version) => db.query('SELECT voxrelay.delete_assignment_with_audit($1,$2,$3) AS result', [id, actor, version]);
    try {
      await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;' + schema + deletion + deletion);
      const priv = await db.query(`SELECT has_function_privilege('service_role', p.oid, 'EXECUTE') AS service,
        has_function_privilege('anon', p.oid, 'EXECUTE') AS anon, has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated
        FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='voxrelay' AND p.proname='delete_assignment_with_audit'`);
      expect(priv.rows[0]).toEqual({ service: true, anon: false, authenticated: false });
      await db.query('INSERT INTO voxrelay.assignments(id,ref,owner_id,updated_at) VALUES ($1,$2,$3,$4)', [id, 'VR-DELETE', owner, '2026-01-01T00:00:00Z']);
      expect((await call(other, '2026-01-01T00:00:00Z')).rows[0].result.code).toBe('not_found');
      expect((await call(owner, '2025-01-01T00:00:00Z')).rows[0].result.code).toBe('conflict');
      await db.exec(`CREATE FUNCTION voxrelay.reject_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit rejected'; END $$;
        CREATE TRIGGER reject_audit BEFORE INSERT ON voxrelay.audit_events FOR EACH ROW EXECUTE FUNCTION voxrelay.reject_audit();`);
      await expect(call(owner, '2026-01-01T00:00:00Z')).rejects.toThrow('audit rejected');
      expect((await db.query('SELECT count(*)::int AS n FROM voxrelay.assignments')).rows[0].n).toBe(1);
      await db.exec('DROP TRIGGER reject_audit ON voxrelay.audit_events');
      expect((await call(owner, '2026-01-01T00:00:00Z')).rows[0].result.ok).toBe(true);
      expect((await db.query('SELECT type, object_ref FROM voxrelay.audit_events')).rows[0]).toEqual({ type: 'deleted', object_ref: 'VR-DELETE' });
    } finally { await db.close(); }
  }, 30000);

});

it('replays original hosted creation by actor and key, rejects mismatch, and forgets deleted content', async () => {
  const db = new PGlite();
  const actor = '00000000-0000-4000-8000-000000000001';
  const key = 'a'.repeat(64), payload = 'b'.repeat(64);
  const record = { ref: 'VR-IDEMPOTENT', owner_id: actor, org_id: null, start_at: '2027-01-01T10:00:00Z', duration_minutes: 30, time_zone: 'UTC', language_pair: 'en-bn', modality: 'video_remote', category: '', checklist: [], personal_note: 'private' };
  const call = (r = record, hash = payload) => db.query('SELECT voxrelay.create_assignment_idempotent($1,$2,$3,$4) AS result', [actor, JSON.stringify(r), key, hash]);
  try {
    const idem = fs.readFileSync('db/migrations/008_idempotent_assignment_create.sql', 'utf8');
    await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;' + schema + creation + idem + idem);
    const priv = await db.query(`SELECT has_function_privilege('service_role', p.oid, 'EXECUTE') AS service,
      has_function_privilege('anon', p.oid, 'EXECUTE') AS anon, has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated
      FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='voxrelay' AND p.proname='create_assignment_idempotent'`);
    expect(priv.rows[0]).toEqual({ service: true, anon: false, authenticated: false });
    await db.exec(`CREATE FUNCTION voxrelay.fail_create() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'event failed'; END $$;
      CREATE TRIGGER fail_create BEFORE INSERT ON voxrelay.assignment_events FOR EACH ROW EXECUTE FUNCTION voxrelay.fail_create();`);
    await expect(call()).rejects.toThrow('event failed');
    expect((await db.query('SELECT count(*)::int AS n FROM voxrelay.assignment_create_keys')).rows[0].n).toBe(0);
    await db.exec('DROP TRIGGER fail_create ON voxrelay.assignment_events');
    const first = (await call()).rows[0].result;
    await db.query('UPDATE voxrelay.assignments SET status=$1 WHERE id=$2', ['ready', first.assignment.id]);
    expect((await call({ ...record, ref: 'VR-ANOTHER' })).rows[0].result).toEqual(first);
    expect((await call(record, 'c'.repeat(64))).rows[0].result.code).toBe('conflict');
    expect((await db.query('SELECT count(*)::int AS n FROM voxrelay.assignment_events')).rows[0].n).toBe(1);
    await db.query('DELETE FROM voxrelay.assignments WHERE id=$1', [first.assignment.id]);
    expect((await call()).rows[0].result.code).toBe('deleted');
    expect((await db.query('SELECT original_json FROM voxrelay.assignment_create_keys')).rows[0].original_json).toBeNull();
  } finally { await db.close(); }
}, 30000);
