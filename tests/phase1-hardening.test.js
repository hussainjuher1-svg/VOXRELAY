import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { enforceSameOrigin, isSecureRequest, setRememberMeCookie } from '../api/_lib/auth-session.js';
import { getClientIp, logApiError } from '../api/_lib/core.js';
import assistantHandler from '../api/assistant.js';
import contactHandler from '../api/contact.js';
import healthHandler from '../api/health.js';

function mockReq({ method = 'POST', url = '/', headers = {}, body = {}, ip = '127.0.0.1' } = {}) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = { ...headers };
  req.body = body;
  req.socket = { remoteAddress: ip };
  return req;
}

function mockRes() {
  const headers = {};
  let raw = '';
  return {
    statusCode: 200,
    headers,
    writableEnded: false,
    setHeader(k, v) { headers[String(k).toLowerCase()] = v; },
    getHeader(k) { return headers[String(k).toLowerCase()]; },
    write(c) { raw += String(c); },
    end(c = '') { raw += String(c); this.writableEnded = true; },
    json() { return raw ? JSON.parse(raw) : null; },
  };
}

describe('Phase 1 Production Hardening Security & Readiness Guards', () => {
  const origEnv = { ...process.env };

  afterEach(() => {
    for (const k of Object.keys(process.env)) {
      if (!(k in origEnv)) delete process.env[k];
    }
    Object.assign(process.env, origEnv);
  });

  it('enforceSameOrigin blocks same-site subdomains, spoofed x-forwarded-host, and HTTP downgrades in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.VERCEL = '1';
    process.env.APP_ORIGIN = 'https://voxrelay.app';
    process.env.VERCEL_URL = 'voxrelay-preview-123.vercel.app';

    // Rejects sibling subdomain (same-site)
    expect(() =>
      enforceSameOrigin(mockReq({ headers: { 'sec-fetch-site': 'same-site', origin: 'https://voxrelay.app' } }))
    ).toThrow(/cross-origin/i);

    // Rejects spoofed x-forwarded-host
    expect(() =>
      enforceSameOrigin(mockReq({ headers: { origin: 'https://evil.voxrelay.app', 'x-forwarded-host': 'evil.voxrelay.app' } }))
    ).toThrow(/cross-origin/i);

    // Rejects HTTP downgrade
    expect(() =>
      enforceSameOrigin(mockReq({ headers: { origin: 'http://voxrelay.app', host: 'voxrelay.app' } }))
    ).toThrow(/cross-origin/i);

    // Rejects cookie-authenticated POST without Origin/Referer/same-origin signal in production
    expect(() =>
      enforceSameOrigin(mockReq({ headers: { cookie: 'voxrelay_session=abc', host: 'voxrelay.app' } }))
    ).toThrow(/cross-origin/i);

    // Allows configured APP_ORIGIN and Vercel preview origin
    expect(() =>
      enforceSameOrigin(mockReq({ headers: { origin: 'https://voxrelay.app', 'sec-fetch-site': 'same-origin' } }))
    ).not.toThrow();
    expect(() =>
      enforceSameOrigin(mockReq({ headers: { origin: 'https://voxrelay-preview-123.vercel.app', 'sec-fetch-site': 'same-origin' } }))
    ).not.toThrow();
  });

  it('enforceSameOrigin allows http:// loopback origins when VERCEL=1 runs a plain-HTTP dev server', () => {
    process.env.NODE_ENV = 'development';
    process.env.VERCEL = '1';
    delete process.env.APP_ORIGIN;
    delete process.env.VERCEL_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;

    // Readiness browser stage: Vite dev server on http://localhost:5173 with
    // VERCEL=1 (to disable the local SQLite path) — must be accepted.
    expect(() =>
      enforceSameOrigin(mockReq({ headers: { origin: 'http://localhost:5173', host: 'localhost:5173', 'sec-fetch-site': 'same-origin' } }))
    ).not.toThrow();
    expect(() =>
      enforceSameOrigin(mockReq({ headers: { origin: 'http://127.0.0.1:5173', host: '127.0.0.1:5173', 'sec-fetch-site': 'same-origin' } }))
    ).not.toThrow();
    expect(() =>
      enforceSameOrigin(mockReq({ headers: { origin: 'https://localhost:5173', host: 'localhost:5173', 'sec-fetch-site': 'same-origin' } }))
    ).not.toThrow();

    // A non-loopback host is still HTTPS-only even with VERCEL=1.
    expect(() =>
      enforceSameOrigin(mockReq({ headers: { origin: 'http://staging.example.com', host: 'staging.example.com', 'sec-fetch-site': 'same-origin' } }))
    ).toThrow(/cross-origin/i);
    // A spoofed loopback-looking Host from a real origin is still rejected.
    expect(() =>
      enforceSameOrigin(mockReq({ headers: { origin: 'https://evil.example.com', host: 'localhost:5173', 'sec-fetch-site': 'same-origin' } }))
    ).toThrow(/cross-origin/i);
  });

  it('isSecureRequest always enforces Secure cookies in production even if x-forwarded-proto is spoofed', () => {
    process.env.NODE_ENV = 'production';
    expect(isSecureRequest(mockReq({ headers: { 'x-forwarded-proto': 'http' } }))).toBe(true);

    const res = mockRes();
    setRememberMeCookie(mockReq({ headers: { 'x-forwarded-proto': 'http' } }), res, true);
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('HttpOnly');
  });

  it('getClientIp prioritizes Vercel trusted headers over spoofable x-forwarded-for', () => {
    process.env.VERCEL = '1';
    const ip = getClientIp(
      mockReq({
        headers: {
          'x-forwarded-for': '1.2.3.4',
          'x-vercel-forwarded-for': '203.0.113.42, 10.0.0.1',
        },
        ip: '127.0.0.1',
      })
    );
    expect(ip).toBe('203.0.113.42');
  });

  it('api/contact.js and api/assistant.js reject cross-origin POST requests with 403', async () => {
    process.env.NODE_ENV = 'production';
    process.env.APP_ORIGIN = 'https://voxrelay.app';

    const contactRes = mockRes();
    await contactHandler(
      mockReq({ method: 'POST', url: '/api/contact', headers: { origin: 'https://attacker.example' }, body: {} }),
      contactRes
    );
    expect(contactRes.statusCode).toBe(403);

    const assistantRes = mockRes();
    await assistantHandler(
      mockReq({ method: 'POST', url: '/api/assistant', headers: { origin: 'https://attacker.example' }, body: {} }),
      assistantRes
    );
    expect(assistantRes.statusCode).toBe(403);
  });

  it('api/health.js fails closed in production when Supabase is unconfigured (no silent SQLite fallback)', async () => {
    process.env.VERCEL = '1';
    delete process.env.SUPABASE_URL;
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const res = mockRes();
    await healthHandler(mockReq({ method: 'GET', url: '/api/health' }), res);
    expect(res.statusCode).toBe(503);
    expect(res.json().ok).toBe(false);
  });

  it('vercel.json allows camera=(self) and microphone=(self) for /app/device-check', () => {
    const config = JSON.parse(fs.readFileSync(path.resolve('vercel.json'), 'utf8'));
    const allHeaders = config.headers.flatMap((h) => h.headers);
    const perm = allHeaders.find((h) => h.key === 'Permissions-Policy');
    expect(perm?.value).toContain('camera=(self)');
    expect(perm?.value).toContain('microphone=(self)');
  });
});

describe('Phase 3 structured API error logging', () => {
  it('emits structured JSON with requestId and strips query strings and cookies', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      logApiError(
        'ops',
        {
          method: 'POST',
          url: '/api/ops?token=super-secret-value',
          headers: {
            'x-vercel-id': 'iad1::req-12345',
            cookie: 'voxrelay_access=secret-jwt',
          },
        },
        new Error('Database timeout')
      );
      expect(spy).toHaveBeenCalledTimes(1);
      const raw = spy.mock.calls[0][0];
      expect(raw).not.toContain('super-secret-value');
      expect(raw).not.toContain('secret-jwt');
      const parsed = JSON.parse(raw);
      expect(parsed).toMatchObject({
        level: 'error',
        service: 'voxrelay-api',
        area: 'ops',
        requestId: 'iad1::req-12345',
        method: 'POST',
        path: '/api/ops',
        errorName: 'Error',
        message: 'Database timeout',
      });
    } finally {
      spy.mockRestore();
    }
  });
});
