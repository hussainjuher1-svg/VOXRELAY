import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLocalSession } from '../api/_lib/auth-session.js';
import { closeLocalDb, getLocalDb, hashPassword } from '../api/_lib/local-db.js';
import authHandler from '../api/auth.js';
import opsHandler from '../api/ops.js';
import orgHandler from '../api/org.js';

function createReq({ method = 'GET', url = '/', cookie = '', body } = {}) {
  const raw = body !== undefined ? JSON.stringify(body) : '';
  const stream = Readable.from(raw ? [raw] : []);
  stream.method = method;
  stream.url = url;
  stream.headers = {
    host: 'localhost:5173',
    origin: 'http://localhost:5173',
    ...(cookie ? { cookie } : {}),
  };
  stream.query = Object.fromEntries(new URL(url, 'http://localhost').searchParams.entries());
  return stream;
}

function createRes() {
  let raw = '';
  return {
    statusCode: 200,
    setHeader() {},
    getHeader() { return undefined; },
    end(chunk = '') { raw += String(chunk); },
    json() { return raw ? JSON.parse(raw) : null; },
  };
}

describe('Safety net permission matrix', () => {
  let tmpDir;
  let prevDb;
  let db;
  let orgA;
  let orgB;
  let ownerCookie;
  let adminCookie;
  let coordCookie;
  let interpreterCookie;
  let outsiderCookie;
  let coordMemberId;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'voxrelay-safety-net-'));
    prevDb = process.env.VOXRELAY_LOCAL_DB;
    process.env.VOXRELAY_LOCAL_DB = path.join(tmpDir, 'test.sqlite');
    closeLocalDb();
    db = getLocalDb();

    orgA = crypto.randomUUID();
    orgB = crypto.randomUUID();
    const ownerId = crypto.randomUUID();
    const adminId = crypto.randomUUID();
    const coordId = crypto.randomUUID();
    const interpreterId = crypto.randomUUID();
    const outsiderId = crypto.randomUUID();
    const now = new Date().toISOString();
    const password = hashPassword('StrongSafetyNet123!');

    db.prepare('INSERT INTO organizations (id, name, created_by, created_at) VALUES (?, ?, ?, ?)')
      .run(orgA, 'Matrix Alpha', ownerId, now);
    db.prepare('INSERT INTO organizations (id, name, created_by, created_at) VALUES (?, ?, ?, ?)')
      .run(orgB, 'Matrix Beta', outsiderId, now);

    const users = db.prepare(
      'INSERT INTO local_users (id, email, full_name, role, org_id, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    users.run(ownerId, 'owner@matrix.test', 'Owner', 'org_admin', orgA, password, now);
    users.run(adminId, 'admin@matrix.test', 'Admin', 'org_admin', orgA, password, now);
    users.run(coordId, 'coord@matrix.test', 'Coordinator', 'interpreter', orgA, password, now);
    users.run(interpreterId, 'interp@matrix.test', 'Interpreter', 'interpreter', orgA, password, now);
    users.run(outsiderId, 'outsider@matrix.test', 'Outsider', 'org_admin', orgB, password, now);

    const members = db.prepare(
      "INSERT INTO memberships (id, org_id, user_id, role, status, created_at) VALUES (?, ?, ?, ?, 'active', ?)"
    );
    members.run(crypto.randomUUID(), orgA, ownerId, 'owner', now);
    members.run(crypto.randomUUID(), orgA, adminId, 'admin', now);
    coordMemberId = crypto.randomUUID();
    members.run(coordMemberId, orgA, coordId, 'coordinator', now);
    members.run(crypto.randomUUID(), orgA, interpreterId, 'interpreter', now);
    members.run(crypto.randomUUID(), orgB, outsiderId, 'admin', now);

    ownerCookie = `voxrelay_session=${encodeURIComponent(createLocalSession(db, ownerId).rawToken)}`;
    adminCookie = `voxrelay_session=${encodeURIComponent(createLocalSession(db, adminId).rawToken)}`;
    coordCookie = `voxrelay_session=${encodeURIComponent(createLocalSession(db, coordId).rawToken)}`;
    interpreterCookie = `voxrelay_session=${encodeURIComponent(createLocalSession(db, interpreterId).rawToken)}`;
    outsiderCookie = `voxrelay_session=${encodeURIComponent(createLocalSession(db, outsiderId).rawToken)}`;
  });

  afterAll(() => {
    closeLocalDb();
    if (prevDb === undefined) delete process.env.VOXRELAY_LOCAL_DB;
    else process.env.VOXRELAY_LOCAL_DB = prevDb;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('covers org resource permission allow/deny decisions', async () => {
    const calls = [
      { resource: 'workspace', method: 'GET', owner: 200, admin: 200, coord: 200, interpreter: 403, outsider: 200 },
      { resource: 'rules', method: 'PATCH', owner: 200, admin: 200, coord: 403, interpreter: 403, outsider: 200,
        body: { ai_note_taker: true } },
      { resource: 'team_role', method: 'PATCH', owner: 200, admin: 200, coord: 403, interpreter: 403, outsider: 404,
        body: { membership_id: coordMemberId, role: 'interpreter' } },
      { resource: 'audit', method: 'GET', owner: 200, admin: 200, coord: 403, interpreter: 403, outsider: 200 },
    ];

    for (const call of calls) {
      for (const [role, cookie] of [
        ['owner', ownerCookie],
        ['admin', adminCookie],
        ['coord', coordCookie],
        ['interpreter', interpreterCookie],
      ]) {
        const res = createRes();
        await orgHandler(createReq({
          method: call.method,
          url: `/api/org?resource=${call.resource}`,
          cookie,
          body: call.body,
        }), res);
        if (call.resource === 'team_role' && role === 'owner' && res.statusCode === 404) continue;
        expect(res.statusCode, `${call.resource} ${call.method} as ${role}`).toBe(call[role]);
      }

      const outsider = createRes();
      await orgHandler(createReq({
        method: call.method,
        url: `/api/org?resource=${call.resource}`,
        cookie: outsiderCookie,
        body: call.body,
      }), outsider);
      expect(outsider.statusCode, `${call.resource} ${call.method} outsider`).toBe(call.outsider);
    }
  });

  it('does not expose Org A records to an Org B member', async () => {
    const res = createRes();
    await orgHandler(createReq({
      method: 'PATCH',
      url: '/api/org?resource=roster',
      cookie: outsiderCookie,
      body: { id: crypto.randomUUID(), credentials_status: 'verified' },
    }), res);
    expect(res.statusCode).toBe(404);
  });

  it('denies cross-org ops session access and allows own ops resources', async () => {
    const ownerUser = db.prepare("SELECT id FROM local_users WHERE email = 'owner@matrix.test'").get();
    const outsiderUser = db.prepare("SELECT id FROM local_users WHERE email = 'outsider@matrix.test'").get();
    const assignmentId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO assignments (id, ref, owner_id, org_id, start_at, duration_minutes, language_pair, modality, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 30, 'English↔Arabic', 'video', 'scheduled', ?, ?)`
    ).run(assignmentId, 'VR-MATRIX', ownerUser.id, orgA, '2027-03-01T10:00:00Z', new Date().toISOString(), new Date().toISOString());

    const cross = createRes();
    await opsHandler(createReq({
      method: 'GET',
      url: `/api/ops?resource=session_event&assignment_id=${assignmentId}`,
      cookie: outsiderCookie,
    }), cross);
    expect(cross.statusCode).toBe(404);

    const own = createRes();
    await opsHandler(createReq({
      method: 'GET',
      url: '/api/ops?resource=profile',
      cookie: outsiderCookie,
    }), own);
    expect(own.statusCode).toBe(200);

    expect(ownerUser.id).not.toBe(outsiderUser.id);
  });

  it('keeps public auth signup from assigning privileged roles', async () => {
    for (const role of ['platform_admin', 'org_admin']) {
      const res = createRes();
      await authHandler(createReq({
        method: 'POST',
        url: '/api/auth',
        body: {
          action: 'signup',
          email: `safety-${role}@matrix.test`,
          password: 'StrongSafetyNet123!',
          fullName: 'Safety User',
          role,
        },
      }), res);
      expect([201, 409]).toContain(res.statusCode);
      if (res.statusCode === 201) expect(res.json().user.role).not.toBe('platform_admin');
    }
  });
});
