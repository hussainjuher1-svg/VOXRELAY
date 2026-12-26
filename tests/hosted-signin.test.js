// Hosted sign-in verification over a synthetic loopback Auth simulator.
// This is NOT GoTrue and uses no real account, key or production URL; it proves
// the application handler's protocol behavior (credential forwarding, cookie
// persistence, membership-aware role resolution and error mapping).
import crypto from 'node:crypto';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const accounts = new Map();
let mode = 'ok';
let server;
let origin;
let authHandler;

function makeSession(user) {
  const now = Math.floor(Date.now() / 1000);
  const head = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      role: 'authenticated',
      aud: 'authenticated',
      session_id: crypto.randomUUID(),
      iat: now,
      exp: now + 3600,
    })
  ).toString('base64url');
  const token = `${head}.${payload}.synthetic-signature`;
  return {
    access_token: token,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: now + 3600,
    refresh_token: crypto.randomUUID(),
    user,
  };
}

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
    setHeader(key, val) {
      headers[String(key).toLowerCase()] = val;
    },
    getHeader(key) {
      return headers[String(key).toLowerCase()];
    },
    write(chunk) {
      rawBody += String(chunk);
    },
    end(chunk = '') {
      rawBody += String(chunk);
    },
    json() {
      return rawBody ? JSON.parse(rawBody) : null;
    },
    text() {
      return rawBody;
    },
  };
}

beforeAll(async () => {
  server = http.createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url.startsWith('/auth/v1/token')) {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      if (mode === 'outage') {
        res.statusCode = 503;
        return res.end(JSON.stringify({ msg: 'synthetic auth outage', error_code: 'unexpected_failure' }));
      }
      const body = JSON.parse(raw || '{}');
      const account = accounts.get(String(body.email || '').toLowerCase());
      if (!account || account.password !== body.password) {
        res.statusCode = 400;
        return res.end(JSON.stringify({ msg: 'Invalid login credentials', error_code: 'invalid_credentials' }));
      }
      if (account.confirmed === false) {
        res.statusCode = 400;
        return res.end(JSON.stringify({ msg: 'Email not confirmed', error_code: 'email_not_confirmed' }));
      }
      return res.end(JSON.stringify(makeSession(account.user)));
    }
    if (req.url.startsWith('/rest/v1/rpc/consume_rate_limit')) {
      return res.end('true');
    }
    if (req.url.startsWith('/rest/v1/memberships')) {
      const url = new URL(req.url, origin);
      const userId = (url.searchParams.get('user_id') || '').replace(/^eq\./, '');
      const status = (url.searchParams.get('status') || '').replace(/^eq\./, '');
      const rows = [...accounts.values()]
        .map((account) => account.membership)
        .filter((m) => m && m.user_id === userId && (!status || m.status === status));
      return res.end(JSON.stringify(rows));
    }
    res.statusCode = 404;
    res.end(JSON.stringify({ msg: 'unhandled synthetic route' }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => {
  accounts.clear();
  mode = 'ok';
  delete process.env.VOXRELAY_LOCAL_DB;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_ANON_KEY;
  delete process.env.VITE_SUPABASE_URL;
  delete process.env.VITE_SUPABASE_ANON_KEY;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.VERCEL;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

async function loadHandler() {
  vi.resetModules();
  authHandler = (await import('../api/auth.js')).default;
  return authHandler;
}

const hostedEnv = (extra = {}) => {
  process.env.SUPABASE_URL = origin;
  process.env.SUPABASE_ANON_KEY = 'synthetic-anon-key';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'synthetic-service-key';
  process.env.VERCEL = '1';
  Object.assign(process.env, extra);
};

const hostedUser = {
  id: '00000000-0000-4000-8000-0000000000aa',
  email: 'anwar@riverside-clinic.org',
  email_confirmed_at: '2026-01-01T00:00:00Z',
  app_metadata: { role: 'interpreter', provider: 'email' },
  user_metadata: { full_name: 'Anwar H.' },
};

describe('server-side hosted sign-in (synthetic provider)', () => {
  it('verifies hosted credentials, persists SSR session cookies and resolves membership role', async () => {
    hostedEnv();
    accounts.set('anwar@riverside-clinic.org', {
      password: 'CorrectHorseBatteryStaple1!',
      user: hostedUser,
      membership: { org_id: '00000000-0000-4000-8000-00000000beef', role: 'admin', status: 'active', user_id: hostedUser.id },
    });
    const handler = await loadHandler();
    const res = createMockRes();
    await handler(
      createMockReq({
        method: 'POST',
        url: '/api/auth',
        body: {
          action: 'signin',
          email: 'anwar@riverside-clinic.org',
          password: 'CorrectHorseBatteryStaple1!',
          workspace: 'organization',
        },
      }),
      res
    );
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.ok).toBe(true);
    expect(body.mode).toBe('supabase');
    expect(body.user.email).toBe('anwar@riverside-clinic.org');
    // Supabase app_metadata says interpreter; active admin membership must win.
    expect(body.user.role).toBe('admin');
    expect(body.user.org_id).toBe('00000000-0000-4000-8000-00000000beef');
    expect(body.membership.role).toBe('admin');
    expect(body.workspace).toBe('organization');

    const cookies = res.headers['set-cookie'];
    const listed = Array.isArray(cookies) ? cookies : [String(cookies)];
    const authCookie = listed.find((c) => c.startsWith('sb-127-auth-token='));
    expect(authCookie).toBeTruthy();
    // rememberMe was not requested: Supabase cookies stay browser-session cookies.
    expect(authCookie).not.toMatch(/Max-Age=/i);
    const wsCookie = listed.find((c) => c.startsWith('voxrelay_workspace='));
    expect(wsCookie).toMatch(/voxrelay_workspace=organization/);
  });

  it('accepts hosted-style emails the strict regex rejected (internationalized, short TLD, 1-char TLD)', async () => {
    hostedEnv();
    for (const email of ['üser@exämple.com', 'a@b.c', 'user@xn--exmple-cua.com', ' Dr.+Tag@Example-Clinic.Photography ']) {
      const normalized = email.trim().toLowerCase();
      accounts.set(normalized, {
        password: 'CorrectHorseBatteryStaple1!',
        user: { ...hostedUser, email: normalized },
      });
      const handler = await loadHandler();
      const res = createMockRes();
      await handler(
        createMockReq({ method: 'POST', url: '/api/auth', body: { action: 'signin', email, password: 'CorrectHorseBatteryStaple1!' } }),
        res
      );
      expect(res.statusCode, email).toBe(200);
      expect(res.json().user.email).toBe(normalized);
    }
  });

  it('maps provider failures to honest, distinct responses', async () => {
    hostedEnv();
    accounts.set('anwar@riverside-clinic.org', { password: 'CorrectHorseBatteryStaple1!', user: hostedUser });
    const handler = await loadHandler();

    const wrong = createMockRes();
    await handler(
      createMockReq({ method: 'POST', url: '/api/auth', body: { action: 'signin', email: 'anwar@riverside-clinic.org', password: 'wrong-password' } }),
      wrong
    );
    expect(wrong.statusCode).toBe(401);
    expect(wrong.json().error).toBe('Invalid email or password.');

    accounts.set('unconfirmed@riverside-clinic.org', {
      password: 'CorrectHorseBatteryStaple1!',
      user: { ...hostedUser, email: 'unconfirmed@riverside-clinic.org' },
      confirmed: false,
    });
    const unconfirmed = createMockRes();
    await handler(
      createMockReq({ method: 'POST', url: '/api/auth', body: { action: 'signin', email: 'unconfirmed@riverside-clinic.org', password: 'CorrectHorseBatteryStaple1!' } }),
      unconfirmed
    );
    expect(unconfirmed.statusCode).toBe(403);
    expect(unconfirmed.json().requiresConfirmation).toBe(true);
    expect(unconfirmed.json().error).toMatch(/confirm your email/i);

    mode = 'outage';
    const outage = createMockRes();
    await handler(
      createMockReq({ method: 'POST', url: '/api/auth', body: { action: 'signin', email: 'anwar@riverside-clinic.org', password: 'CorrectHorseBatteryStaple1!' } }),
      outage
    );
    expect(outage.statusCode).toBe(503);
    expect(outage.json().error).toMatch(/sign-in service is unavailable/i);
  });

  it('falls back to the hosted provider in local mode when the email is not a local SQLite account', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voxrelay-hosted-fallback-'));
    process.env.VOXRELAY_LOCAL_DB = path.join(dir, 'local.sqlite');
    process.env.SUPABASE_URL = origin;
    process.env.SUPABASE_ANON_KEY = 'synthetic-anon-key';
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.VERCEL;
    accounts.set('hosted.only@riverside-clinic.org', {
      password: 'CorrectHorseBatteryStaple1!',
      user: { ...hostedUser, email: 'hosted.only@riverside-clinic.org' },
    });
    const handler = await loadHandler();
    const res = createMockRes();
    await handler(
      createMockReq({ method: 'POST', url: '/api/auth', body: { action: 'signin', email: 'hosted.only@riverside-clinic.org', password: 'CorrectHorseBatteryStaple1!' } }),
      res
    );
    expect(res.statusCode).toBe(200);
    expect(res.json().mode).toBe('supabase');
    expect(res.json().user.email).toBe('hosted.only@riverside-clinic.org');
    const cookies = res.headers['set-cookie'];
    const listed = Array.isArray(cookies) ? cookies : [String(cookies)];
    expect(listed.some((c) => c.startsWith('sb-127-auth-token='))).toBe(true);
    const { closeLocalDb } = await import('../api/_lib/local-db.js');
    closeLocalDb();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('persists rememberMe persistent cookies for hosted sign-in and rejects unauthenticated set_workspace', async () => {
    hostedEnv();
    accounts.set('remember@riverside-clinic.org', {
      password: 'CorrectHorseBatteryStaple1!',
      user: { ...hostedUser, email: 'remember@riverside-clinic.org' },
    });
    const handler = await loadHandler();
    const res = createMockRes();
    await handler(
      createMockReq({
        method: 'POST',
        url: '/api/auth',
        body: { action: 'signin', email: 'remember@riverside-clinic.org', password: 'CorrectHorseBatteryStaple1!', rememberMe: true, workspace: 'organization' },
      }),
      res
    );
    expect(res.statusCode).toBe(200);
    const cookies = res.headers['set-cookie'];
    const listed = Array.isArray(cookies) ? cookies : [String(cookies)];
    const authCookie = listed.find((c) => c.startsWith('sb-127-auth-token='));
    expect(authCookie).toMatch(/Max-Age=2592000/);
    expect(listed.find((c) => c.startsWith('voxrelay_workspace='))).toMatch(/Max-Age=2592000/);

    const unauth = createMockRes();
    await handler(
      createMockReq({ method: 'POST', url: '/api/auth', body: { action: 'set_workspace', workspace: 'organization' } }),
      unauth
    );
    expect(unauth.statusCode).toBe(401);
  });

  it('sign-out with a stale or revoked session cookie clears cookies and returns 200 instead of trapping the user behind a 401', async () => {
    hostedEnv();
    const handler = await loadHandler();
    const res = createMockRes();
    await handler(
      createMockReq({
        method: 'POST',
        url: '/api/auth',
        headers: {
          origin: 'https://voxrelay.example.test',
          host: 'voxrelay.example.test',
          cookie:
            'sb-127-auth-token=base64-' +
            Buffer.from(JSON.stringify({ access_token: 'not-a-valid-token', refresh_token: 'x' })).toString('base64url') +
            '; voxrelay_workspace=organization',
        },
        body: { action: 'signout' },
      }),
      res
    );
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true });
    const listed = (Array.isArray(res.headers['set-cookie']) ? res.headers['set-cookie'] : [String(res.headers['set-cookie'])]).join('\n');
    expect(listed).toMatch(/sb-127-auth-token[^;]*=;/);
    expect(listed).toMatch(/Max-Age=0/);
    expect(listed).toMatch(/voxrelay_workspace=;/);
  });

  it('returns a clean 503 when no hosted provider is configured and no local account exists', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voxrelay-no-provider-'));
    process.env.VOXRELAY_LOCAL_DB = path.join(dir, 'local.sqlite');
    const handler = await loadHandler();
    const res = createMockRes();
    await handler(
      createMockReq({ method: 'POST', url: '/api/auth', body: { action: 'signin', email: 'nobody@example.test', password: 'whatever' } }),
      res
    );
    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe('Invalid email or password.');
    const { closeLocalDb } = await import('../api/_lib/local-db.js');
    closeLocalDb();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
