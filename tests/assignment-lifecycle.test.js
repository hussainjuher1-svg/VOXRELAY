// Local-mode core lifecycle: assignment state machine, readiness gating on
// mark_ready, lifecycle timestamps (started_at/ended_at), device-check linking
// and diagnostics -> device_checks parity. Uses the disposable SQLite local DB.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'voxrelay-lifecycle-test-'));
const tempDbPath = path.join(tempDir, 'voxrelay-lifecycle.sqlite');

function createMockReq({ method = 'GET', url = '/', headers = {}, body = undefined, ip = '127.0.0.1' } = {}) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = { ...headers };
  req.query = {};
  req.socket = { remoteAddress: ip };
  if (body !== undefined) req.body = body;
  return req;
}

function createMockRes() {
  const headers = {};
  let rawBody = '';
  return {
    statusCode: 200,
    headers,
    setHeader(key, val) { headers[String(key).toLowerCase()] = val; },
    getHeader(key) { return headers[String(key).toLowerCase()]; },
    write(chunk) { rawBody += String(chunk); },
    end(chunk = '') { rawBody += String(chunk); },
    json() { return rawBody ? JSON.parse(rawBody) : null; },
    text() { return rawBody; },
  };
}

function extractCookie(res) {
  const raw = res.headers['set-cookie'];
  const list = Array.isArray(raw) ? raw : raw ? [String(raw)] : [];
  return list.map((c) => String(c).split(';')[0]).join('; ');
}

describe('Local assignment lifecycle, readiness gating and device-check parity', () => {
  let authHandler;
  let assignmentsHandler;
  let opsHandler;
  let getLocalDb;
  let closeLocalDb;
  let cookie = '';
  let userId = '';

  beforeAll(async () => {
    process.env.VOXRELAY_LOCAL_DB = tempDbPath;
    process.env.NODE_ENV = 'test';
    delete process.env.VERCEL;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_ANON_KEY;
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.VITE_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    authHandler = (await import('../api/auth.js')).default;
    assignmentsHandler = (await import('../api/assignments.js')).default;
    opsHandler = (await import('../api/ops.js')).default;
    ({ getLocalDb, closeLocalDb } = await import('../api/_lib/local-db.js'));

    const signup = createMockRes();
    await authHandler(
      createMockReq({
        method: 'POST',
        url: '/api/auth',
        body: { action: 'signup', email: 'lifecycle@voxrelay.test', password: 'LifecyclePassword123!', fullName: 'Lifecycle Tester' },
      }),
      signup
    );
    expect(signup.statusCode).toBe(201);
    cookie = extractCookie(signup);
    userId = signup.json().user.id;
  });

  afterAll(() => {
    closeLocalDb?.();
    fs.rmSync(tempDir, { recursive: true, force: true });
    delete process.env.VOXRELAY_LOCAL_DB;
  });

  beforeEach(() => {
    const db = getLocalDb();
    db.prepare('DELETE FROM assignments WHERE owner_id = ?').run(userId);
    db.prepare('DELETE FROM device_checks WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM diagnostics_runs WHERE user_id = ?').run(userId);
  });

  async function createAssignment(overrides = {}) {
    const res = createMockRes();
    await assignmentsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/assignments',
        headers: { cookie, 'content-type': 'application/json' },
        body: {
          start_at: '2027-03-01T10:00:00.000Z',
          duration_minutes: 45,
          time_zone: 'UTC',
          language_pair: 'en-bn',
          modality: 'video_remote',
          checklist: [{ label: 'Review glossary', done: false }],
          ...overrides,
        },
      }),
      res
    );
    expect(res.statusCode).toBe(201);
    return res.json().data;
  }

  async function patchAssignment(id, body) {
    const res = createMockRes();
    await assignmentsHandler(
      createMockReq({
        method: 'PATCH',
        url: `/api/assignments?id=${encodeURIComponent(id)}`,
        headers: { cookie, 'content-type': 'application/json' },
        body: { expected_updated_at: getLocalDb().prepare('SELECT updated_at FROM assignments WHERE id = ?').get(id)?.updated_at, ...body },
      }),
      res
    );
    return res;
  }

  it('replays the original local assignment for matching idempotency keys', async () => {
    const body = { start_at: '2027-01-01T10:00:00Z', duration_minutes: 30, language_pair: 'en-bn', modality: 'video_remote', personal_note: 'private' };
    const call = async (payload, key = 'local-retry-1') => {
      const res = createMockRes(); await assignmentsHandler(createMockReq({ method: 'POST', url: '/api/assignments', headers: { cookie, 'idempotency-key': key }, body: payload }), res); return res;
    };
    const first = await call(body); expect(first.statusCode).toBe(201);
    const db = getLocalDb();
    db.prepare("UPDATE assignments SET status = 'ready' WHERE id = ?").run(first.json().data.id);
    expect((await call(body)).json()).toEqual(first.json());
    expect((await call({ ...body, duration_minutes: 31 })).statusCode).toBe(409);
    expect((await call(body, '!invalid')).statusCode).toBe(400);
    expect(db.prepare('SELECT count(*) AS n FROM assignments WHERE owner_id = ?').get(userId).n).toBe(1);
    const deleted = createMockRes();
    await assignmentsHandler(createMockReq({ method: 'DELETE', url: `/api/assignments?id=${first.json().data.id}`, headers: { cookie }, body: { expected_updated_at: first.json().data.updated_at } }), deleted);
    expect(deleted.statusCode).toBe(200);
    expect((await call(body)).statusCode).toBe(410);
    expect(db.prepare('SELECT original_json FROM assignment_create_keys WHERE actor_id = ?').get(userId).original_json).toBeNull();
  });

  it('recovers a matching idempotency key after an uncertain response', async () => {
    const body = { start_at: '2027-04-01T10:00:00Z', duration_minutes: 30, language_pair: 'en-bn', modality: 'video_remote' };
    const key = 'reload-recovery-1';
    const created = createMockRes();
    await assignmentsHandler(createMockReq({
      method: 'POST',
      url: '/api/assignments',
      headers: { cookie, 'idempotency-key': key },
      body,
    }), created);
    expect(created.statusCode).toBe(201);

    const recovered = createMockRes();
    await assignmentsHandler(createMockReq({
      method: 'GET',
      url: '/api/assignments',
      headers: { cookie, 'idempotency-key': key },
    }), recovered);
    expect(recovered.statusCode).toBe(200);
    expect(recovered.json()).toMatchObject({ recovered: true, data: { id: created.json().data.id } });
  });

  it('rejects offers to organizations where the caller has no membership', async () => {
    const res = createMockRes();
    await assignmentsHandler(createMockReq({ method: 'POST', url: '/api/assignments', headers: { cookie }, body: {
      start_at: '2027-01-01T10:00:00.000Z', duration_minutes: 30, language_pair: 'en-bn', modality: 'video_remote',
      org_id: '00000000-0000-4000-8000-000000000001', assignee_user_id: '00000000-0000-4000-8000-000000000002',
    } }), res);
    expect(res.statusCode).toBe(404);
    expect(getLocalDb().prepare('SELECT count(*) AS n FROM assignments WHERE owner_id = ?').get(userId).n).toBe(0);
  });

  it('redeems an organization-linked interpreter invitation into an active membership', async () => {
    const db = getLocalDb();
    const { hashSecret } = await import('../api/_lib/local-db.js');
    const org = '00000000-0000-4000-8000-000000000099';
    const token = 'synthetic-local-member-invitation';
    db.prepare('INSERT INTO organizations(id,name,created_by,created_at) VALUES (?,?,?,?)').run(org, 'Invite org', userId, '2026-01-01T00:00:00Z');
    db.prepare("INSERT INTO access_requests(id,work_email,role,status,invite_token_hash,invite_expires_at,org_id,created_at) VALUES (?,?,?,'approved',?,?,?,?)")
      .run('member-invite-test', 'member-invite@vox.test', 'interpreter', hashSecret(token), '2099-01-01T00:00:00Z', org, '2026-01-01T00:00:00Z');
    let newUser;
    try {
      const signup = createMockRes();
      await authHandler(createMockReq({ method: 'POST', url: '/api/auth', body: { action: 'signup', email: 'member-invite@vox.test', password: 'LifecyclePassword123!', fullName: 'Invited Member', inviteToken: token } }), signup);
      expect(signup.statusCode).toBe(201);
      newUser = signup.json().user.id;
      expect(db.prepare('SELECT org_id,role,status FROM memberships WHERE user_id = ?').get(newUser)).toMatchObject({ org_id: org, role: 'interpreter', status: 'active' });
      const auth = createMockRes(); await authHandler(createMockReq({ url: '/api/auth', headers: { cookie: extractCookie(signup) } }), auth);
      expect(auth.json().membership).toMatchObject({ org_id: org, role: 'interpreter', status: 'active' });
    } finally {
      if (newUser) { db.prepare('DELETE FROM local_sessions WHERE user_id = ?').run(newUser); db.prepare('DELETE FROM local_users WHERE id = ?').run(newUser); }
      db.prepare('DELETE FROM access_requests WHERE id = ?').run('member-invite-test');
      db.prepare('DELETE FROM organizations WHERE id = ?').run(org);
    }
  });

  it('isolates local organizations across offer, acceptance, readiness, start and closeout', async () => {
    const db = getLocalDb();
    const { createLocalSession } = await import('../api/_lib/auth-session.js');
    const org = '00000000-0000-4000-8000-000000000001', otherOrg = '00000000-0000-4000-8000-000000000002';
    const member = '00000000-0000-4000-8000-000000000003', outsider = '00000000-0000-4000-8000-000000000004';
    const now = '2026-01-01T00:00:00.000Z';
    db.prepare('INSERT INTO organizations(id,name,created_by,created_at) VALUES (?,?,?,?)').run(org, 'A', userId, now);
    db.prepare('INSERT INTO organizations(id,name,created_by,created_at) VALUES (?,?,?,?)').run(otherOrg, 'B', outsider, now);
    for (const id of [member, outsider]) db.prepare('INSERT INTO local_users(id,email,full_name,role,password_hash,created_at) VALUES (?,?,?,?,?,?)').run(id, id + '@vox.test', '', 'interpreter', 'unused', now);
    for (const [id, orgId, role] of [[userId, org, 'admin'], [member, org, 'interpreter'], [outsider, otherOrg, 'admin']]) {
      db.prepare('INSERT INTO memberships(id,org_id,user_id,role,status,created_at) VALUES (?,?,?,?,?,?)').run('m-' + id, orgId, id, role, 'active', now);
    }
    const memberCookie = 'voxrelay_session=' + createLocalSession(db, member).rawToken;
    const outsiderCookie = 'voxrelay_session=' + createLocalSession(db, outsider).rawToken;
    const invoke = async (method, url, who, body) => { const res = createMockRes(); await assignmentsHandler(createMockReq({ method, url, headers: { cookie: who }, body }), res); return res; };
    const body = { org_id: org, assignee_user_id: member, start_at: '2027-01-01T10:00:00Z', duration_minutes: 30, language_pair: 'en-bn', modality: 'video_remote', checklist: [{ label: 'prepare', done: true }], personal_note: 'private' };
    try {
      expect((await invoke('POST', '/api/assignments', outsiderCookie, body)).statusCode).toBe(404);
      expect((await invoke('POST', '/api/assignments', cookie, { ...body, assignee_user_id: outsider })).statusCode).toBe(404);
      expect((await invoke('POST', '/api/assignments', memberCookie, body)).statusCode).toBe(403);
      const offered = await invoke('POST', '/api/assignments', cookie, body);
      expect(offered.statusCode).toBe(201); expect(offered.json().data.status).toBe('offered');
      expect(offered.json().data).not.toHaveProperty('personal_note'); expect(offered.json().data).not.toHaveProperty('checklist_json');
      const id = offered.json().data.id, url = `/api/assignments?id=${id}`;
      expect((await invoke('GET', url, outsiderCookie)).statusCode).toBe(404);
      expect((await invoke('PATCH', url, outsiderCookie, { action: 'accept', expected_updated_at: offered.json().data.updated_at })).statusCode).toBe(404);
      expect((await invoke('DELETE', url, outsiderCookie, { expected_updated_at: offered.json().data.updated_at })).statusCode).toBe(404);
      expect((await invoke('PATCH', url, cookie, { action: 'accept', expected_updated_at: offered.json().data.updated_at })).statusCode).toBe(403);
      expect((await invoke('DELETE', url, cookie, { expected_updated_at: offered.json().data.updated_at })).statusCode).toBe(403);
      const staffView = await invoke('GET', '/api/assignments?scope=org', cookie);
      expect(staffView.json().data[0]).not.toHaveProperty('personal_note');
      expect(staffView.json().data[0]).not.toHaveProperty('checklist');
      let current = offered.json().data;
      const transition = async (action, extra = {}) => { const res = await invoke('PATCH', url, memberCookie, { action, expected_updated_at: current.updated_at, ...extra }); expect(res.statusCode).toBe(200); current = res.json().data; };
      await transition('accept'); expect(current.offer_state).toBe('accepted');
      db.prepare('INSERT INTO device_checks(id,user_id,assignment_id,result,peak_level,created_at) VALUES (?,?,?,?,?,?)').run('org-device', member, id, 'pass', 0, now);
      await transition('mark_ready'); expect(current.status).toBe('ready');
      await transition('start_session'); await transition('close_out', { exception_category: 'none' }); expect(current.status).toBe('completed');
      const detail = await invoke('GET', url, memberCookie);
      expect(detail.json().events.map((event) => event.type)).toEqual(['offer_created','offer_accepted','marked_ready','session_started','closed_out']);
      expect(detail.json().data.personal_note).toBe('private');
    } finally {
      db.prepare('DELETE FROM assignments WHERE org_id = ?').run(org);
      db.prepare('DELETE FROM device_checks WHERE user_id = ?').run(member);
      db.prepare('DELETE FROM memberships WHERE user_id IN (?,?,?)').run(userId, member, outsider);
      db.prepare('DELETE FROM local_sessions WHERE user_id IN (?,?)').run(member, outsider);
      db.prepare('DELETE FROM local_users WHERE id IN (?,?)').run(member, outsider);
      db.prepare('DELETE FROM organizations WHERE id IN (?,?)').run(org, otherOrg);
    }
  });

  it('rejects non-ISO start_at and impossible calendar dates at validation time', async () => {
    const badStart = createMockRes();
    await assignmentsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/assignments',
        headers: { cookie, 'content-type': 'application/json' },
        body: { start_at: 'banana', duration_minutes: 30, language_pair: 'en-bn', modality: 'video_remote' },
      }),
      badStart
    );
    expect(badStart.statusCode).toBe(400);

    const rescheduled = await patchAssignment((await createAssignment()).id, { action: 'reschedule', start_at: 'not-a-date' });
    expect(rescheduled.statusCode).toBe(400);

    const badDate = createMockRes();
    await opsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/ops?resource=availability',
        headers: { cookie, 'content-type': 'application/json' },
        body: { date: '2026-02-30', kind: 'unavailable' },
      }),
      badDate
    );
    expect(badDate.statusCode).toBe(400);
  });

  it('keeps mark_ready gated by checklist completion and a qualifying device check', async () => {
    const a = await createAssignment({ checklist: [{ label: 'Glossary', done: false }] });

    const early = await patchAssignment(a.id, { action: 'mark_ready' });
    expect(early.statusCode).toBe(200);
    expect(early.json().data.status).toBe('preparation_required');
    expect(early.json().readiness).toMatchObject({ ready: false, checklistDone: 0, checklistItems: 1, deviceCheckCounts: false });

    // Checklist complete but no device check -> still not ready.
    const noCheck = await patchAssignment(a.id, {
      action: 'mark_ready',
      checklist: [{ label: 'Glossary', done: true }],
    });
    expect(noCheck.json().data.status).toBe('preparation_required');
    expect(noCheck.json().readiness).toMatchObject({ ready: false, checklistDone: 1, checklistItems: 1, deviceCheckCounts: false });

    // A device check linked to this assignment flips readiness.
    const check = createMockRes();
    await opsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/ops?resource=device_check',
        headers: { cookie, 'content-type': 'application/json' },
        body: { result: 'pass', latency_ms: 25, peak_level: 42, assignment_id: a.id },
      }),
      check
    );
    expect(check.statusCode).toBe(201);
    expect(check.json().data.assignment_id).toBe(a.id);

    const ready = await patchAssignment(a.id, { action: 'mark_ready' });
    expect(ready.statusCode).toBe(200);
    expect(ready.json().data.status).toBe('ready');
    expect(ready.json().readiness).toMatchObject({ ready: true, checklistDone: 1, checklistItems: 1, deviceCheckCounts: true });

    const started = await patchAssignment(a.id, { action: 'start_session' });
    expect(started.statusCode).toBe(200);
    expect(started.json().data.status).toBe('in_progress');
  });

  it('rejects short readiness override reasons', async () => {
    const a = await createAssignment();
    const blocked = await patchAssignment(a.id, {
      action: 'start_session',
      start_override_reason: 'too short',
    });
    expect(blocked.statusCode).toBe(400);
  });

  it('rejects a device check linked to an assignment the caller does not own', async () => {
    const res = createMockRes();
    await opsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/ops?resource=device_check',
        headers: { cookie, 'content-type': 'application/json' },
        body: { result: 'pass', latency_ms: 25, peak_level: 42, assignment_id: '00000000-0000-4000-8000-000000000000' },
      }),
      res
    );
    expect(res.statusCode).toBe(404);
  });

  it('records started_at and ended_at across start_session and close_out, and requires an exception category', async () => {
    const a = await createAssignment();
    const blocked = await patchAssignment(a.id, { action: 'start_session' });
    expect(blocked.statusCode).toBe(409);
    expect(blocked.json().error).toContain('not ready');

    const started = await patchAssignment(a.id, {
      action: 'start_session',
      start_override_reason: 'Emergency operational continuity requires this start',
    });
    expect(started.statusCode).toBe(200);
    expect(started.json().data.status).toBe('in_progress');
    expect(started.json().data.started_at).toBeTruthy();
    expect(started.json().data.ended_at).toBeNull();
    const overrideAudit = getLocalDb().prepare(
      "SELECT metadata_json FROM audit_events WHERE actor_id = ? AND type = 'readiness_override' ORDER BY id DESC LIMIT 1"
    ).get(userId);
    expect(JSON.parse(overrideAudit.metadata_json)).toMatchObject({
      reason: 'Emergency operational continuity requires this start',
      readiness: 'not_ready',
    });

    const missing = await patchAssignment(a.id, { action: 'close_out' });
    expect(missing.statusCode).toBe(400);

    const closed = await patchAssignment(a.id, { action: 'close_out', exception_category: 'none' });
    expect(closed.statusCode).toBe(200);
    expect(closed.json().data.status).toBe('completed');
    expect(closed.json().data.ended_at).toBeTruthy();
    expect(closed.json().data.exception_category).toBe('none');
  });

  it('requires a new start or duration on reschedule and rejects invalid transitions', async () => {
    const a = await createAssignment();
    const empty = await patchAssignment(a.id, { action: 'reschedule' });
    expect(empty.statusCode).toBe(400);

    const ok = await patchAssignment(a.id, { action: 'reschedule', duration_minutes: 60 });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().data.duration_minutes).toBe(60);

    const done = await patchAssignment(a.id, { action: 'close_out', exception_category: 'none' });
    expect(done.statusCode).toBe(409);
  });

  it('mirrors every local diagnostics run into device_checks linked to the chosen assignment', async () => {
    const a = await createAssignment();
    const run = createMockRes();
    await opsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/ops?resource=diagnostics',
        headers: { cookie, 'content-type': 'application/json' },
        body: { profile: 'voice', score: 88, verdict: 'pass', payload: { checks: [] }, assignment_id: a.id },
      }),
      run
    );
    expect(run.statusCode).toBe(201);

    const db = getLocalDb();
    const check = db.prepare('SELECT * FROM device_checks WHERE user_id = ? ORDER BY created_at DESC LIMIT 1').get(userId);
    expect(check.result).toBe('pass');
    expect(check.assignment_id).toBe(a.id);

    const detail = createMockRes();
    await assignmentsHandler(createMockReq({ method: 'GET', url: `/api/assignments?id=${encodeURIComponent(a.id)}`, headers: { cookie } }), detail);
    expect(detail.json().readiness.deviceCheckCounts).toBe(true);

    const foreign = createMockRes();
    await opsHandler(
      createMockReq({
        method: 'POST',
        url: '/api/ops?resource=diagnostics',
        headers: { cookie, 'content-type': 'application/json' },
        body: { profile: 'voice', score: 88, verdict: 'pass', payload: {}, assignment_id: '00000000-0000-4000-8000-000000000000' },
      }),
      foreign
    );
    expect(foreign.statusCode).toBe(404);
  });
  it('finds a qualifying check even after many newer unrelated failures', async () => {
    const a = await createAssignment({ checklist: [] });
    const db = getLocalDb();
    const insert = db.prepare('INSERT INTO device_checks (id,user_id,assignment_id,result,peak_level,created_at) VALUES (?,?,?,?,?,?)');
    insert.run('qualifying', userId, a.id, 'pass', 0, '2025-01-01T00:00:00.000Z');
    for (let i = 0; i < 8; i++) insert.run(`failure-${i}`, userId, null, 'fail', 0, `2026-02-0${i + 1}T00:00:00.000Z`);
    const result = await patchAssignment(a.id, { action: 'mark_ready' });
    expect(result.statusCode).toBe(200);
    expect(result.json().readiness.ready).toBe(true);
  });

  it('requires a version for patches and deletion and rejects stale deletion', async () => {
    const a = await createAssignment();
    const req = (method, body) => createMockReq({ method, url: `/api/assignments?id=${a.id}`, headers: { cookie }, body });
    const missingPatch = createMockRes(); await assignmentsHandler(req('PATCH', { action: 'mark_ready' }), missingPatch);
    expect(missingPatch.statusCode).toBe(400);
    const missingDelete = createMockRes(); await assignmentsHandler(req('DELETE', {}), missingDelete);
    expect(missingDelete.statusCode).toBe(400);
    const stale = createMockRes(); await assignmentsHandler(req('DELETE', { expected_updated_at: 'stale' }), stale);
    expect(stale.statusCode).toBe(409);
    expect(getLocalDb().prepare('SELECT id FROM assignments WHERE id = ?').get(a.id)).toBeTruthy();
    const deleted = createMockRes(); await assignmentsHandler(req('DELETE', { expected_updated_at: a.updated_at }), deleted);
    expect(deleted.statusCode).toBe(200);
  });

  it('rejects stale versions without overwriting a newer transition', async () => {
    const a = await createAssignment();
    const first = await patchAssignment(a.id, { action: 'start_preparation', expected_updated_at: a.updated_at });
    expect(first.statusCode).toBe(200);
    expect(first.json().data.updated_at).not.toBe(a.updated_at);
    const stale = await patchAssignment(a.id, { action: 'mark_ready', expected_updated_at: a.updated_at });
    expect(stale.statusCode).toBe(409);
    expect(getLocalDb().prepare('SELECT status FROM assignments WHERE id = ?').get(a.id).status).toBe('preparation_required');
  });

  it('rolls back a transition when its audit write fails', async () => {
    const a = await createAssignment();
    const db = getLocalDb();
    db.exec("CREATE TRIGGER reject_assignment_audit BEFORE INSERT ON audit_events WHEN NEW.type = 'preparation_started' BEGIN SELECT RAISE(ABORT, 'audit failure'); END");
    try {
      const result = await patchAssignment(a.id, { action: 'start_preparation' });
      expect(result.statusCode).toBe(500);
      expect(db.prepare('SELECT status FROM assignments WHERE id = ?').get(a.id).status).toBe('scheduled');
    } finally { db.exec('DROP TRIGGER reject_assignment_audit'); }
  });

  it('updates preparation independently and revokes ready when a checklist item is undone', async () => {
    const a = await createAssignment({ checklist: [] });
    getLocalDb().prepare("INSERT INTO device_checks (id,user_id,assignment_id,result,peak_level,created_at) VALUES (?,?,?,?,?,?)")
      .run('ready-check', userId, a.id, 'pass', 0, '2026-01-01T00:00:00Z');
    const ready = await patchAssignment(a.id, { action: 'mark_ready' });
    expect(ready.json().data.status).toBe('ready');
    const updated = await patchAssignment(a.id, { action: 'update_preparation', checklist: [{ label: 'Review', done: false }] });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().data.status).toBe('preparation_required');
    expect(updated.json().readiness.ready).toBe(false);
  });

  it('derives local closeout quality from owned audit events and marks unsupported metrics unavailable', async () => {
    const a = await createAssignment({ checklist: [] });
    expect((await patchAssignment(a.id, {
      action: 'start_session',
      start_override_reason: 'Synthetic closeout test requires session start',
    })).statusCode).toBe(200);
    expect((await patchAssignment(a.id, { action: 'close_out', exception_category: 'none' })).statusCode).toBe(200);
    const quality = createMockRes();
    await opsHandler(createMockReq({ method: 'GET', url: '/api/ops?resource=quality', headers: { cookie } }), quality);
    expect(quality.statusCode).toBe(200);
    expect(quality.json().indicators.find((i) => i.key === 'timely_closeout')).toMatchObject({ numerator: 1, denominator: 1 });
    expect(quality.json().indicators.find((i) => i.key === 'documentation_submitted').available).toBe(false);
    expect(quality.json().indicators.find((i) => i.key === 'followups_completed').available).toBe(false);
  });

  it('rolls back local creation and deletion when audit insertion fails', async () => {
    const db = getLocalDb();
    db.exec("CREATE TRIGGER reject_create_delete BEFORE INSERT ON audit_events WHEN NEW.type IN ('created', 'deleted') AND NEW.area = 'assignments' BEGIN SELECT RAISE(ABORT, 'audit failure'); END");
    try {
      const failed = createMockRes();
      await assignmentsHandler(createMockReq({ method: 'POST', url: '/api/assignments', headers: { cookie },
        body: { start_at: '2027-03-01T10:00:00.000Z', duration_minutes: 30, language_pair: 'en-bn', modality: 'video_remote' } }), failed);
      expect(failed.statusCode).toBe(500);
      expect(db.prepare('SELECT count(*) AS n FROM assignments WHERE owner_id = ?').get(userId).n).toBe(0);
    } finally { db.exec('DROP TRIGGER reject_create_delete'); }
    const assignment = await createAssignment();
    db.exec("CREATE TRIGGER reject_delete BEFORE INSERT ON audit_events WHEN NEW.type = 'deleted' AND NEW.area = 'assignments' BEGIN SELECT RAISE(ABORT, 'audit failure'); END");
    try {
      const failed = createMockRes();
      await assignmentsHandler(createMockReq({ method: 'DELETE', url: `/api/assignments?id=${assignment.id}`, headers: { cookie }, body: { expected_updated_at: assignment.updated_at } }), failed);
      expect(failed.statusCode).toBe(500);
      expect(db.prepare('SELECT id FROM assignments WHERE id = ?').get(assignment.id)).toBeTruthy();
    } finally { db.exec('DROP TRIGGER reject_delete'); }
  });

  it('paginates assignments deterministically with keyset cursors and rejects invalid limit/cursor', async () => {
    const first = await createAssignment({ start_at: '2027-04-01T10:00:00.000Z' });
    const second = await createAssignment({ start_at: '2027-04-01T10:00:00.000Z' });
    const third = await createAssignment({ start_at: '2027-04-02T10:00:00.000Z' });

    const page1 = createMockRes();
    await assignmentsHandler(createMockReq({ method: 'GET', url: '/api/assignments?limit=2', headers: { cookie } }), page1);
    expect(page1.statusCode).toBe(200);
    expect(page1.json().data).toHaveLength(2);
    expect(page1.json().pagination).toMatchObject({ limit: 2, hasMore: true });
    expect(page1.json().pagination.nextCursor).toBeTruthy();

    const page2 = createMockRes();
    await assignmentsHandler(
      createMockReq({
        method: 'GET',
        url: `/api/assignments?limit=2&cursor=${encodeURIComponent(page1.json().pagination.nextCursor)}`,
        headers: { cookie },
      }),
      page2
    );
    expect(page2.statusCode).toBe(200);
    expect(page2.json().data).toHaveLength(1);
    expect(page2.json().pagination).toEqual({ limit: 2, hasMore: false, nextCursor: null });

    const seenIds = [...page1.json().data, ...page2.json().data].map((row) => row.id).sort();
    expect(seenIds).toEqual([first.id, second.id, third.id].sort());

    const badLimit = createMockRes();
    await assignmentsHandler(createMockReq({ method: 'GET', url: '/api/assignments?limit=500', headers: { cookie } }), badLimit);
    expect(badLimit.statusCode).toBe(400);

    const zeroLimit = createMockRes();
    await assignmentsHandler(createMockReq({ method: 'GET', url: '/api/assignments?limit=0', headers: { cookie } }), zeroLimit);
    expect(zeroLimit.statusCode).toBe(400);

    const badCursor = createMockRes();
    await assignmentsHandler(createMockReq({ method: 'GET', url: '/api/assignments?cursor=not-valid!!!', headers: { cookie } }), badCursor);
    expect(badCursor.statusCode).toBe(400);
  });

});
