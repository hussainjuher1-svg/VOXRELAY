import crypto from 'node:crypto';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const rolesSql = `
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
END $$;
`;
const schemaSql = fs.readFileSync('db/schema.sql', 'utf8');
const mig001Sql = fs.readFileSync('db/migrations/001_access_requests_and_terms_notes.sql', 'utf8');
const mig002Sql = fs.readFileSync('db/migrations/002_atomic_invites_and_rate_limits.sql', 'utf8');
const mig003Sql = fs.readFileSync('db/migrations/010_production_hardening.sql', 'utf8');
const lockdownSql = fs.readFileSync('db/lockdown.sql', 'utf8');

describe('Phase 2 Database Hardening (Migration 003 & Dynamic Lockdown)', () => {
  let db;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(rolesSql);
    await db.exec(schemaSql);
    await db.exec(mig001Sql);
    await db.exec(mig002Sql);
    await db.exec(mig003Sql);
    // Verify idempotency by re-running 003 and lockdown
    await db.exec(mig003Sql);
    await db.exec(lockdownSql);
    await db.exec(lockdownSql);
  }, 30000);

  afterAll(async () => {
    if (db) await db.close();
  });

  it('enforces unique non-null invite_token_hash while permitting multiple NULLs', async () => {
    await db.exec(`
      INSERT INTO voxrelay.access_requests (email, invite_token_hash) VALUES ('a@vox.test', NULL);
      INSERT INTO voxrelay.access_requests (email, invite_token_hash) VALUES ('b@vox.test', NULL);
      INSERT INTO voxrelay.access_requests (email, invite_token_hash) VALUES ('c@vox.test', 'unique-hash-1');
    `);
    await expect(
      db.exec(`INSERT INTO voxrelay.access_requests (email, invite_token_hash) VALUES ('d@vox.test', 'unique-hash-1');`)
    ).rejects.toThrow();
  });

  it('rejects negative billing values and non-positive assignment durations via CHECK constraints', async () => {
    const uid = crypto.randomUUID();
    await expect(
      db.query(
        `INSERT INTO voxrelay.billing_records (user_id, minutes, rate_cents, amount_cents) VALUES ($1, -10, 5000, 0)`,
        [uid]
      )
    ).rejects.toThrow();

    await expect(
      db.query(
        `INSERT INTO voxrelay.billing_settings (user_id, rate_cents) VALUES ($1, -100)`,
        [uid]
      )
    ).rejects.toThrow();

    await expect(
      db.query(
        `INSERT INTO voxrelay.assignments (ref, owner_id, duration_minutes) VALUES ('REF-BAD-0', $1, 0)`,
        [uid]
      )
    ).rejects.toThrow();

    // Valid values succeed
    await db.query(
      `INSERT INTO voxrelay.billing_records (user_id, minutes, rate_cents, amount_cents) VALUES ($1, 60, 5000, 5000)`,
      [uid]
    );
  });

  it('enforces append-only immutability on voxrelay.audit_events', async () => {
    const ins = await db.query(
      `INSERT INTO voxrelay.audit_events (area, type, result) VALUES ('auth', 'test_immutable', 'ok') RETURNING id`
    );
    const id = ins.rows[0].id;
    await expect(
      db.query(`UPDATE voxrelay.audit_events SET result = 'tampered' WHERE id = $1`, [id])
    ).rejects.toThrow(/append-only/i);
    await expect(
      db.query(`DELETE FROM voxrelay.audit_events WHERE id = $1`, [id])
    ).rejects.toThrow(/append-only/i);
  });

  it('prunes stale rate_events via prune_rate_events() and inside consume_rate_limit()', async () => {
    const bucket = `bucket-${crypto.randomUUID()}`;
    await db.query(
      `INSERT INTO voxrelay.rate_events (key_hash, created_at) VALUES ($1, now() - interval '48 hours')`,
      [bucket]
    );
    await db.query(
      `INSERT INTO voxrelay.rate_events (key_hash, created_at) VALUES ('other-old', now() - interval '48 hours')`
    );

    const allowed = await db.query(`SELECT voxrelay.consume_rate_limit($1, 2, 60000) AS ok`, [bucket]);
    expect(allowed.rows[0].ok).toBe(true);

    const bucketRows = await db.query(`SELECT COUNT(*)::int AS c FROM voxrelay.rate_events WHERE key_hash = $1`, [bucket]);
    expect(bucketRows.rows[0].c).toBe(1); // stale row pruned, fresh row inserted

    const pruned = await db.query(`SELECT voxrelay.prune_rate_events(interval '24 hours') AS deleted`);
    expect(pruned.rows[0].deleted).toBeGreaterThanOrEqual(1);
  });

  it('dynamically locks down newly added tables and restricts new RPCs to service_role only', async () => {
    await db.exec(`CREATE TABLE voxrelay.future_table_check (id INT PRIMARY KEY);`);
    await db.exec(lockdownSql);

    const rls = await db.query(
      `SELECT relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'voxrelay' AND c.relname = 'future_table_check'`
    );
    expect(rls.rows[0].relrowsecurity).toBe(true);

    const priv = await db.query(`
      SELECT
        has_table_privilege('service_role', 'voxrelay.future_table_check', 'SELECT') AS sr,
        has_table_privilege('anon', 'voxrelay.future_table_check', 'SELECT') AS anon,
        has_table_privilege('authenticated', 'voxrelay.future_table_check', 'SELECT') AS auth,
        has_function_privilege('service_role', 'voxrelay.prune_rate_events(interval)', 'EXECUTE') AS fn_sr,
        has_function_privilege('anon', 'voxrelay.prune_rate_events(interval)', 'EXECUTE') AS fn_anon,
        has_function_privilege('authenticated', 'voxrelay.prune_rate_events(interval)', 'EXECUTE') AS fn_auth,
        has_function_privilege('public', 'voxrelay.prune_rate_events(interval)', 'EXECUTE') AS fn_pub
    `);
    expect(priv.rows[0]).toEqual({
      sr: true,
      anon: false,
      auth: false,
      fn_sr: true,
      fn_anon: false,
      fn_auth: false,
      fn_pub: false,
    });
  });
});
