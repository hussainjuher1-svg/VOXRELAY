import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLocalSession } from '../api/_lib/auth-session.js';
import { closeLocalDb, getLocalDb, hashPassword } from '../api/_lib/local-db.js';
import orgHandler from '../api/org.js';

function createReq({ method = 'GET', url = '/api/org?resource=workspace', cookie = '', body } = {}) {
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
  const headers = {};
  let raw = '';
  return {
    statusCode: 200,
    setHeader(k, v) { headers[String(k).toLowerCase()] = v; },
    getHeader(k) { return headers[String(k).toLowerCase()]; },
    end(chunk = '') { raw += String(chunk); },
    json() { return raw ? JSON.parse(raw) : null; },
  };
}

describe('/api/org multi-tenant isolation, RBAC, and local SQLite parity', () => {
  let tmpDir;
  let prevDb;
  let db;
  let orgA, orgB;
  let adminACookie, coordACookie, interpACookie, adminBCookie;
  let memCoordA;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'voxrelay-org-test-'));
    prevDb = process.env.VOXRELAY_LOCAL_DB;
    process.env.VOXRELAY_LOCAL_DB = path.join(tmpDir, 'test.sqlite');
    closeLocalDb();
    db = getLocalDb();

    const now = new Date().toISOString();
    orgA = crypto.randomUUID();
    orgB = crypto.randomUUID();
    const adminA = crypto.randomUUID();
    const coordA = crypto.randomUUID();
    const interpA = crypto.randomUUID();
    const adminB = crypto.randomUUID();
    const pw = hashPassword('StrongPass!1234');

    db.prepare('INSERT INTO organizations (id, name, created_by, created_at) VALUES (?, ?, ?, ?)').run(orgA, 'Alpha Clinic', adminA, now);
    db.prepare('INSERT INTO organizations (id, name, created_by, created_at) VALUES (?, ?, ?, ?)').run(orgB, 'Beta Clinic', adminB, now);

    const insUser = db.prepare('INSERT INTO local_users (id, email, full_name, role, org_id, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
    insUser.run(adminA, 'admin@alpha.test', 'Alpha Admin', 'org_admin', orgA, pw, now);
    insUser.run(coordA, 'coord@alpha.test', 'Alpha Coord', 'interpreter', orgA, pw, now);
    insUser.run(interpA, 'interp@alpha.test', 'Alpha Interp', 'interpreter', orgA, pw, now);
    insUser.run(adminB, 'admin@beta.test', 'Beta Admin', 'org_admin', orgB, pw, now);

    const insMem = db.prepare("INSERT INTO memberships (id, org_id, user_id, role, status, created_at) VALUES (?, ?, ?, ?, 'active', ?)");
    insMem.run(crypto.randomUUID(), orgA, adminA, 'admin', now);
    memCoordA = crypto.randomUUID();
    insMem.run(memCoordA, orgA, coordA, 'coordinator', now);
    insMem.run(crypto.randomUUID(), orgA, interpA, 'interpreter', now);
    insMem.run(crypto.randomUUID(), orgB, adminB, 'admin', now);

    adminACookie = `voxrelay_session=${encodeURIComponent(createLocalSession(db, adminA).rawToken)}`;
    coordACookie = `voxrelay_session=${encodeURIComponent(createLocalSession(db, coordA).rawToken)}`;
    interpACookie = `voxrelay_session=${encodeURIComponent(createLocalSession(db, interpA).rawToken)}`;
    adminBCookie = `voxrelay_session=${encodeURIComponent(createLocalSession(db, adminB).rawToken)}`;
  });

  afterAll(() => {
    closeLocalDb();
    if (prevDb === undefined) delete process.env.VOXRELAY_LOCAL_DB;
    else process.env.VOXRELAY_LOCAL_DB = prevDb;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('denies unauthenticated users (401) and interpreters (403) from the org desk', async () => {
    const rUnauth = createRes();
    await orgHandler(createReq(), rUnauth);
    expect(rUnauth.statusCode).toBe(401);

    const rInterp = createRes();
    await orgHandler(createReq({ cookie: interpACookie }), rInterp);
    expect(rInterp.statusCode).toBe(403);
  });

  it('runs full org lifecycle while strictly isolating Org A from Org B', async () => {
    // Admin A adds unverified interpreter -> verified_only blocks assignment until verified
    const rRoster = createRes();
    await orgHandler(
      createReq({
        method: 'POST',
        url: '/api/org?resource=roster',
        cookie: adminACookie,
        body: { display_name: 'Samira R.', language_pairs: 'Bengali, English', credentials_status: 'pending' },
      }),
      rRoster
    );
    expect(rRoster.statusCode).toBe(201);
    const rosterId = rRoster.json().data.id;

    const rBlocked = createRes();
    await orgHandler(
      createReq({
        method: 'POST',
        url: '/api/org?resource=assignment',
        cookie: adminACookie,
        body: {
          language_pair: 'Bengali ↔ English',
          roster_id: rosterId,
          start_at: '2027-02-01T10:00:00Z',
          duration_minutes: 45,
          modality: 'video_remote',
          briefing: 'Intake follow-up',
        },
      }),
      rBlocked
    );
    expect(rBlocked.statusCode).toBe(409);

    // Beta Admin gets 404 trying to update Alpha's roster member
    const rCross = createRes();
    await orgHandler(
      createReq({
        method: 'PATCH',
        url: '/api/org?resource=roster',
        cookie: adminBCookie,
        body: { id: rosterId, credentials_status: 'verified' },
      }),
      rCross
    );
    expect(rCross.statusCode).toBe(404);

    // Alpha Admin verifies Samira, sets availability gap, saves rules, creates assignment
    const rVerify = createRes();
    await orgHandler(
      createReq({
        method: 'PATCH',
        url: '/api/org?resource=roster',
        cookie: adminACookie,
        body: { id: rosterId, credentials_status: 'verified' },
      }),
      rVerify
    );
    expect(rVerify.statusCode).toBe(200);

    const rAvail = createRes();
    await orgHandler(
      createReq({
        method: 'POST',
        url: '/api/org?resource=availability',
        cookie: adminACookie,
        body: { roster_id: rosterId, day_of_week: 5, status: 'gap' },
      }),
      rAvail
    );
    expect(rAvail.statusCode).toBe(200);

    // Coordinator cannot edit governance rules
    const rCoordRules = createRes();
    await orgHandler(
      createReq({
        method: 'PATCH',
        url: '/api/org?resource=rules',
        cookie: coordACookie,
        body: { ai_note_taker: true },
      }),
      rCoordRules
    );
    expect(rCoordRules.statusCode).toBe(403);

    const rRules = createRes();
    await orgHandler(
      createReq({
        method: 'PATCH',
        url: '/api/org?resource=rules',
        cookie: adminACookie,
        body: { ai_note_taker: true },
      }),
      rRules
    );
    expect(rRules.statusCode).toBe(200);
    expect(rRules.json().data.version).toBe(1);
    expect(rRules.json().data.ai_note_taker).toBe(true);

    const rAssign = createRes();
    await orgHandler(
      createReq({
        method: 'POST',
        url: '/api/org?resource=assignment',
        cookie: adminACookie,
        body: {
          language_pair: 'Bengali ↔ English',
          roster_id: rosterId,
          start_at: '2027-02-01T10:00:00Z',
          duration_minutes: 45,
          modality: 'video_remote',
          category: 'Intake',
          briefing: 'Medical intake',
        },
      }),
      rAssign
    );
    expect(rAssign.statusCode).toBe(201);

    // Alpha Admin promotes coordinator -> updates audit
    const rRole = createRes();
    await orgHandler(
      createReq({
        method: 'PATCH',
        url: '/api/org?resource=team_role',
        cookie: adminACookie,
        body: { membership_id: memCoordA, role: 'admin' },
      }),
      rRole
    );
    expect(rRole.statusCode).toBe(200);

    // Alpha Admin sees all live data + audit; Beta Admin sees ZERO Alpha data
    const rWsA = createRes();
    await orgHandler(createReq({ cookie: adminACookie }), rWsA);
    expect(rWsA.statusCode).toBe(200);
    const wsA = rWsA.json();
    expect(wsA.org.name).toBe('Alpha Clinic');
    expect(wsA.roster).toHaveLength(1);
    expect(wsA.assignments).toHaveLength(1);
    expect(wsA.availability).toHaveLength(1);
    expect(wsA.rules.ai_note_taker).toBe(true);
    expect(wsA.audit.length).toBeGreaterThanOrEqual(4);

    const rWsB = createRes();
    await orgHandler(createReq({ cookie: adminBCookie }), rWsB);
    expect(rWsB.statusCode).toBe(200);
    const wsB = rWsB.json();
    expect(wsB.org.name).toBe('Beta Clinic');
    expect(wsB.roster).toHaveLength(0);
    expect(wsB.assignments).toHaveLength(0);
    expect(wsB.availability).toHaveLength(0);
    expect(wsB.rules.ai_note_taker).toBe(false);
    expect(wsB.audit).toHaveLength(0);
  });
});
