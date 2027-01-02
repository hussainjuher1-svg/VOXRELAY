import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
let dbInstance = null;
let dbInstancePath = '';
let sqliteUnavailableWarned = false;

export function isLocalDbAllowed() {
  if (process.env.VERCEL === '1') return false;
  if (process.env.NODE_ENV === 'production' && !process.env.VOXRELAY_LOCAL_DB) return false;
  return true;
}

export function closeLocalDb() {
  if (!dbInstance) return;
  try {
    dbInstance.close();
  } catch {
    // ignore close error
  } finally {
    dbInstance = null;
    dbInstancePath = '';
  }
}

export function getLocalDb() {
  if (!isLocalDbAllowed()) return null;
  const dbPath = process.env.VOXRELAY_LOCAL_DB || path.join(process.cwd(), '.data', 'voxrelay.sqlite');
  const dataDir = path.dirname(dbPath);
  if (dbInstance && dbInstancePath === dbPath && fs.existsSync(dbPath)) return dbInstance;
  if (dbInstance) closeLocalDb();

  let DatabaseSync;
  try {
    ({ DatabaseSync } = require('node:sqlite'));
  } catch {
    if (!sqliteUnavailableWarned) {
      sqliteUnavailableWarned = true;
      console.warn(
        '[VOXRELAY] node:sqlite is unavailable — local SQLite accounts are disabled in this Node runtime ' +
          '(requires Node >= 22.5). Only hosted Supabase sign-in will work; without Supabase env vars the API returns 503.'
      );
    }
    return null;
  }

  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(dbPath);
  dbInstancePath = dbPath;
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS access_requests (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL DEFAULT '',
      work_email TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'interpreter',
      organization TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      languages TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL DEFAULT '',
      consent INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'pending',
      reviewer_note TEXT NOT NULL DEFAULT '',
      invite_token_hash TEXT,
      invite_expires_at TEXT,
      org_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_outbox (
      id TEXT PRIMARY KEY,
      to_email TEXT NOT NULL,
      locale TEXT NOT NULL DEFAULT 'en',
      kind TEXT NOT NULL DEFAULT 'notification',
      subject TEXT NOT NULL,
      text_body TEXT NOT NULL,
      html_body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS local_users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'interpreter',
      org_id TEXT,
      password_hash TEXT NOT NULL,
      locale TEXT NOT NULL DEFAULT 'en',
      time_zone TEXT NOT NULL DEFAULT 'UTC',
      language_pairs TEXT NOT NULL DEFAULT '',
      weekly_hours INTEGER NOT NULL DEFAULT 30,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS local_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      user_agent TEXT NOT NULL DEFAULT '',
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS memberships (
      id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK(role IN ('owner','admin','coordinator','interpreter')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','removed')),
      contact_email TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL, UNIQUE(org_id,user_id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_local_memberships_one_active ON memberships(user_id) WHERE status = 'active';

    CREATE TABLE IF NOT EXISTS invitations (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin','coordinator','interpreter')),
      token_hash TEXT UNIQUE,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','reserved','accepted','expired','revoked')),
      claim_token TEXT,
      claim_expires_at TEXT,
      accepted_by TEXT,
      accepted_at TEXT,
      roster_id TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS org_roster_members (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      user_id TEXT,
      display_name TEXT NOT NULL,
      initials TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      language_pairs_json TEXT NOT NULL DEFAULT '[]',
      availability_status TEXT NOT NULL DEFAULT 'available' CHECK(availability_status IN ('available','on_assignment','off_today')),
      credentials_status TEXT NOT NULL DEFAULT 'pending' CHECK(credentials_status IN ('verified','pending','unverified')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','invited','archived')),
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS org_availability_slots (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      roster_id TEXT NOT NULL REFERENCES org_roster_members(id) ON DELETE CASCADE,
      day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 1 AND 7),
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','off','gap')),
      window_label TEXT NOT NULL DEFAULT '',
      updated_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(org_id, roster_id, day_of_week)
    );

    CREATE TABLE IF NOT EXISTS org_governance_rules (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL UNIQUE REFERENCES organizations(id) ON DELETE CASCADE,
      version INTEGER NOT NULL DEFAULT 1,
      ai_note_taker INTEGER NOT NULL DEFAULT 0,
      recording_allowed INTEGER NOT NULL DEFAULT 0,
      require_briefing_ack INTEGER NOT NULL DEFAULT 1,
      identifier_check INTEGER NOT NULL DEFAULT 1,
      verified_only INTEGER NOT NULL DEFAULT 1,
      updated_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assignments (
      id TEXT PRIMARY KEY,
      ref TEXT NOT NULL UNIQUE,
      owner_id TEXT NOT NULL,
      start_at TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      time_zone TEXT NOT NULL DEFAULT 'UTC',
      language_pair TEXT NOT NULL,
      modality TEXT NOT NULL DEFAULT 'video_remote',
      category TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'scheduled',
      exception_category TEXT,
      started_at TEXT,
      ended_at TEXT,
      checklist_json TEXT NOT NULL DEFAULT '[]',
      personal_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assignment_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
      actor_id TEXT NOT NULL, type TEXT NOT NULL, created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assignment_create_keys (
      actor_id TEXT NOT NULL,
      key_hash TEXT NOT NULL,
      payload_hash TEXT NOT NULL,
      assignment_id TEXT,
      original_json TEXT,
      PRIMARY KEY (actor_id, key_hash)
    );
    CREATE TRIGGER IF NOT EXISTS assignment_create_key_forget_on_delete
      AFTER DELETE ON assignments BEGIN
        UPDATE assignment_create_keys SET original_json = NULL, assignment_id = NULL WHERE assignment_id = OLD.id;
      END;

    CREATE TABLE IF NOT EXISTS terms (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      label TEXT NOT NULL,
      source_lang TEXT NOT NULL DEFAULT '',
      target_lang TEXT NOT NULL DEFAULT '',
      target_term TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      requester_id TEXT NOT NULL,
      requester_email TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'general',
      subject TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS support_messages (
      id TEXT PRIMARY KEY,
      ticket_id TEXT NOT NULL,
      author_id TEXT NOT NULL,
      author_role TEXT NOT NULL DEFAULT 'user',
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS device_checks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      assignment_id TEXT,
      result TEXT NOT NULL,
      latency_ms INTEGER,
      peak_level INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS billing_records (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      assignment_ref TEXT,
      minutes INTEGER NOT NULL,
      rate_cents INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      amount_cents INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'invoiced',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS session_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assignment_id TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      type TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS availability_overrides (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      date TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'unavailable',
      window_label TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      UNIQUE (user_id, date)
    );

    CREATE TABLE IF NOT EXISTS diagnostics_runs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      profile TEXT NOT NULL DEFAULT 'video',
      score INTEGER NOT NULL DEFAULT 0,
      verdict TEXT NOT NULL DEFAULT 'warn',
      payload_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id TEXT,
      area TEXT NOT NULL,
      type TEXT NOT NULL,
      object_ref TEXT,
      result TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rate_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_rate_events_key_created ON rate_events(key_hash, created_at);
    CREATE INDEX IF NOT EXISTS idx_rate_events_created ON rate_events(created_at);

    CREATE TABLE IF NOT EXISTS assistant_feedback (
      id TEXT PRIMARY KEY,
      mode TEXT NOT NULL,
      rating TEXT NOT NULL,
      question_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  // Safe schema evolution for existing .data/voxrelay.sqlite files
  const tryExec = (ddl) => {
    try {
      // nosemgrep: javascript.lang.security.audit.sqli.node-sqlite-sqli
      db.exec(ddl);
    } catch {
      // column already exists
    }
  };
  tryExec('ALTER TABLE assignments ADD COLUMN org_id TEXT REFERENCES organizations(id)');
  tryExec('ALTER TABLE assignments ADD COLUMN offer_state TEXT');
  tryExec('ALTER TABLE assignments ADD COLUMN exception_category TEXT');
  tryExec('ALTER TABLE assignments ADD COLUMN started_at TEXT');
  tryExec('ALTER TABLE assignments ADD COLUMN ended_at TEXT');
  tryExec("ALTER TABLE assignments ADD COLUMN briefing TEXT NOT NULL DEFAULT ''");
  tryExec('ALTER TABLE assignments ADD COLUMN roster_id TEXT');
  tryExec('ALTER TABLE assignments ADD COLUMN briefing_acknowledged_at TEXT');
  tryExec('ALTER TABLE audit_events ADD COLUMN org_id TEXT');
  tryExec('ALTER TABLE audit_events ADD COLUMN policy_version INTEGER');
  tryExec("ALTER TABLE audit_events ADD COLUMN metadata_json TEXT NOT NULL DEFAULT '{}'");
  tryExec('ALTER TABLE availability_overrides ADD COLUMN org_id TEXT');
  tryExec("ALTER TABLE memberships ADD COLUMN contact_email TEXT NOT NULL DEFAULT ''");
  tryExec('ALTER TABLE invitations ADD COLUMN claim_token TEXT');
  tryExec('ALTER TABLE invitations ADD COLUMN claim_expires_at TEXT');
  tryExec('ALTER TABLE invitations ADD COLUMN accepted_by TEXT');
  tryExec('ALTER TABLE invitations ADD COLUMN accepted_at TEXT');
  tryExec('ALTER TABLE invitations ADD COLUMN roster_id TEXT');
  tryExec('CREATE INDEX IF NOT EXISTS idx_local_audit_org ON audit_events(org_id, id DESC)');
  tryExec("CREATE UNIQUE INDEX IF NOT EXISTS idx_local_invitations_org_email_pending ON invitations(org_id, lower(trim(email))) WHERE status IN ('pending','reserved')");
  tryExec("CREATE UNIQUE INDEX IF NOT EXISTS idx_local_org_roster_org_email ON org_roster_members(org_id, lower(trim(email))) WHERE email <> '' AND status <> 'archived'");
  tryExec(`CREATE TRIGGER IF NOT EXISTS trg_local_audit_no_update BEFORE UPDATE ON audit_events BEGIN SELECT RAISE(ABORT, 'audit_events is append-only'); END`);
  tryExec(`CREATE TRIGGER IF NOT EXISTS trg_local_audit_no_delete BEFORE DELETE ON audit_events BEGIN SELECT RAISE(ABORT, 'audit_events is append-only'); END`);
  tryExec('CREATE INDEX IF NOT EXISTS idx_local_assignments_owner_start_id ON assignments(owner_id, start_at ASC, id ASC)');
  tryExec('CREATE INDEX IF NOT EXISTS idx_local_assignments_org_start_id ON assignments(org_id, start_at ASC, id ASC) WHERE org_id IS NOT NULL');
  tryExec('ALTER TABLE device_checks ADD COLUMN assignment_id TEXT');
  tryExec("ALTER TABLE local_users ADD COLUMN time_zone TEXT NOT NULL DEFAULT 'UTC'");
  tryExec("ALTER TABLE local_users ADD COLUMN language_pairs TEXT NOT NULL DEFAULT ''");
  tryExec('ALTER TABLE local_users ADD COLUMN weekly_hours INTEGER NOT NULL DEFAULT 30');
  tryExec('ALTER TABLE local_users ADD COLUMN org_id TEXT');
  tryExec('ALTER TABLE access_requests ADD COLUMN org_id TEXT');
  tryExec("ALTER TABLE access_requests ADD COLUMN locale TEXT NOT NULL DEFAULT 'en'");
  tryExec('ALTER TABLE billing_records ADD COLUMN paid_at TEXT');

  db.exec(`
    INSERT INTO memberships(id,org_id,user_id,role,status,created_at)
    SELECT lower(hex(randomblob(16))), u.org_id, u.id, 'admin', 'active', u.created_at
      FROM local_users u JOIN organizations o ON o.id = u.org_id
      WHERE u.role = 'org_admin' AND NOT EXISTS (SELECT 1 FROM memberships m WHERE m.user_id = u.id);
    CREATE INDEX IF NOT EXISTS idx_local_assignments_org ON assignments(org_id);
    CREATE INDEX IF NOT EXISTS idx_device_checks_readiness_assignment ON device_checks(user_id, result, assignment_id);
    CREATE INDEX IF NOT EXISTS idx_device_checks_readiness_time ON device_checks(user_id, result, created_at);
  `);

  dbInstance = db;
  return dbInstance;
}

// Explicit server-side administrator bootstrap (never exposed to public signup).
export function bootstrapLocalAdmin(db, { email, password, fullName = 'Platform Admin' }) {
  if (!db) throw new Error('Local database unavailable.');
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized || !password || String(password).length < 12) {
    throw new Error('Valid admin email and 12+ character password are required.');
  }
  const existing = db.prepare('SELECT id, role FROM local_users WHERE email = ?').get(normalized);
  if (existing) {
    db.prepare("UPDATE local_users SET role = 'platform_admin' WHERE id = ?").run(existing.id);
    return { id: existing.id, email: normalized, role: 'platform_admin' };
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO local_users (id, email, full_name, role, password_hash, locale, created_at)
     VALUES (?, ?, ?, 'platform_admin', ?, 'en', ?)`
  ).run(id, normalized, fullName, hashPassword(password), now);
  return { id, email: normalized, role: 'platform_admin' };
}

export function hashSecret(raw) {
  const sessionSecret = String(process.env.SESSION_SECRET || '').trim();
  const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const isProd = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  const secret = (sessionSecret && !sessionSecret.includes('replace-with-') ? sessionSecret : '') || serviceKey;
  if (!secret) {
    if (isProd) {
      throw new Error('SESSION_SECRET or SUPABASE_SERVICE_ROLE_KEY must be configured in production.');
    }
    return crypto.createHmac('sha256', 'voxrelay-dev-secret-change-me').update(String(raw)).digest('hex');
  }
  return crypto.createHmac('sha256', secret).update(String(raw)).digest('hex');
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.startsWith('scrypt:')) return false;
  const [, salt, hex] = stored.split(':');
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(String(password), salt, 64, { N: 16384, r: 8, p: 1 });
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function enqueueOutboxEmail(db, { toEmail, locale = 'en', kind = 'notification', subject, textBody, htmlBody }) {
  if (!db) return null;
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO email_outbox (id, to_email, locale, kind, subject, text_body, html_body, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, toEmail, locale, kind, subject, textBody, htmlBody, createdAt);
  return { id, toEmail, locale, kind, subject, createdAt };
}

export function writeLocalAudit(db, { actorId = null, orgId = null, area, type, objectRef = null, result = 'ok', policyVersion = null, metadata = {} }) {
  if (!db) throw new Error('Audit storage unavailable.');
  db.prepare(
    `INSERT INTO audit_events (actor_id, org_id, area, type, object_ref, result, policy_version, metadata_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(actorId, orgId, area, type, objectRef, result, policyVersion, JSON.stringify(metadata || {}), new Date().toISOString());
}
