import fs from 'node:fs';
import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { escapeHtml, hashKey, isUuid } from '../api/_lib/core.js';
import { buildWorkspaceSnapshotAsync } from '../api/_lib/assistant-engine.js';
import { sendTransactionalEmail } from '../api/_lib/email.js';
import { assignmentCreateSchema, availabilityCreateSchema, contactRequestSchema } from '../api/_lib/validate.js';
import adminHandler from '../api/admin.js';
import assignmentsHandler from '../api/assignments.js';
import assistantHandler from '../api/assistant.js';
import opsHandler from '../api/ops.js';
import supportHandler from '../api/support.js';
import termsHandler from '../api/terms.js';
import { exportCsv } from '../src/lib/text.ts';

function mockRes() {
  const headers = {};
  return {
    statusCode: 200,
    writableEnded: false,
    destroyed: false,
    headers,
    bodyText: '',
    setHeader(k, v) {
      headers[String(k).toLowerCase()] = v;
    },
    getHeader(k) {
      return headers[String(k).toLowerCase()];
    },
    write(chunk) {
      this.bodyText += String(chunk);
    },
    end(chunk = '') {
      this.bodyText += String(chunk);
      this.writableEnded = true;
    },
    json() {
      return JSON.parse(this.bodyText || '{}');
    },
  };
}

function makeRawJsonReq(method, url, rawBody, headers = {}) {
  const stream = Readable.from([rawBody]);
  stream.method = method;
  stream.url = url;
  stream.headers = { host: 'app.voxrelay.com', origin: 'https://app.voxrelay.com', ...headers };
  return stream;
}

describe('Phase 4 Red-Team Security & Integrity Hardening', () => {
  it('RT-07: cross-origin POSTs return clean 403 JSON instead of uncaught 500 across all 5 API routes', async () => {
    const routes = [
      ['admin', adminHandler, '/api/admin'],
      ['assignments', assignmentsHandler, '/api/assignments'],
      ['ops', opsHandler, '/api/ops?resource=documentation'],
      ['support', supportHandler, '/api/support'],
      ['terms', termsHandler, '/api/terms'],
    ];

    for (const [, handler, url] of routes) {
      const req = {
        method: 'POST',
        url,
        headers: {
          host: 'app.voxrelay.com',
          origin: 'https://evil.example',
        },
        body: {},
      };
      const res = mockRes();
      await handler(req, res);
      expect(res.statusCode).toBe(403);
      expect(res.writableEnded).toBe(true);
      expect(res.json().error).toBeTruthy();
      expect(res.getHeader('x-content-type-options')).toBe('nosniff');
    }
  });

  it('RT-06: api/assistant.js returns 400 on literal JSON null instead of hanging, and rejects invalid feedback ratings', async () => {
    const resNull = mockRes();
    await assistantHandler(makeRawJsonReq('POST', '/api/assistant', 'null'), resNull);
    expect(resNull.statusCode).toBe(400);
    expect(resNull.writableEnded).toBe(true);

    const resBadFeedback = mockRes();
    await assistantHandler(
      makeRawJsonReq('POST', '/api/assistant', JSON.stringify({ action: 'feedback', vote: '<script>alert(1)</script>' })),
      resBadFeedback
    );
    expect(resBadFeedback.statusCode).toBe(400);
    expect(resBadFeedback.writableEnded).toBe(true);
  });

  it('RT-09: escapeHtml neutralizes HTML and attribute injection payloads', () => {
    const escaped = escapeHtml('<img src=x onerror="alert(\'xss\')">&');
    expect(escaped).toBe('&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;');
  });

  it('RT-11: rejects invalid ISO datetimes and impossible calendar dates like 2026-02-31', () => {
    const badAssignment = assignmentCreateSchema.safeParse({
      start_at: 'not-a-date',
      duration_minutes: 30,
      language_pair: 'EN-AR',
      modality: 'video_remote',
    });
    expect(badAssignment.success).toBe(false);

    const goodAssignment = assignmentCreateSchema.safeParse({
      start_at: '2026-05-10T14:00:00Z',
      duration_minutes: 30,
      language_pair: 'EN-AR',
      modality: 'video_remote',
    });
    expect(goodAssignment.success).toBe(true);

    expect(availabilityCreateSchema.safeParse({ date: '2026-02-31', kind: 'unavailable' }).success).toBe(false);
    expect(availabilityCreateSchema.safeParse({ date: '2026-02-28', kind: 'unavailable' }).success).toBe(true);
  });

  it('RT-15 & RT-17: hashKey prefers SESSION_SECRET over SUPABASE_SERVICE_ROLE_KEY and isUuid validates UUIDs strictly', () => {
    const prevSession = process.env.SESSION_SECRET;
    const prevSvc = process.env.SUPABASE_SERVICE_ROLE_KEY;
    try {
      process.env.SESSION_SECRET = 'independent-session-secret-123';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key-A';
      const h1 = hashKey('bucket:1');
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key-B';
      const h2 = hashKey('bucket:1');
      expect(h1).toBe(h2);
    } finally {
      if (prevSession === undefined) delete process.env.SESSION_SECRET;
      else process.env.SESSION_SECRET = prevSession;
      if (prevSvc === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      else process.env.SUPABASE_SERVICE_ROLE_KEY = prevSvc;
    }

    expect(isUuid('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    expect(isUuid('not-a-uuid')).toBe(false);
    expect(isUuid('')).toBe(false);
  });

  it('RT-18: exportCsv neutralizes formula cells even with leading whitespace', () => {
    const csv = exportCsv(['Term'], [[' =HYPERLINK("http://evil.example")']]);
    expect(csv).toContain('\' =HYPERLINK(""http://evil.example"")');
  });

  it('vercel.json includes Strict-Transport-Security (HSTS)', () => {
    const cfg = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
    const headers = cfg.headers?.[0]?.headers || [];
    const hsts = headers.find((h) => h.key === 'Strict-Transport-Security');
    expect(hsts?.value).toContain('max-age=31536000');
  });

  it('RT-12: contactRequestSchema rejects missing or false consent and accepts explicit consent: true', () => {
    expect(contactRequestSchema.safeParse({ email: 'a@b.com', message: 'Hello' }).success).toBe(false);
    expect(contactRequestSchema.safeParse({ email: 'a@b.com', message: 'Hello', consent: false }).success).toBe(false);
    expect(contactRequestSchema.safeParse({ email: 'a@b.com', message: 'Hello', consent: true }).success).toBe(true);
  });

  it('RT-04: buildWorkspaceSnapshotAsync reads real counts from Supabase when local SQLite db is null', async () => {
    const fakeSupabase = {
      from(table) {
        const counts = { assignments: 4, terms: 12, support_requests: 2 };
        const chain = {
          select: () => chain,
          eq: () => chain,
          neq: () => Promise.resolve({ count: counts[table] }),
          then: (resolve) => resolve({ count: counts[table] }),
        };
        return chain;
      },
    };
    const snap = await buildWorkspaceSnapshotAsync({ db: null, supabase: fakeSupabase, userId: 'user-1' });
    expect(snap).toEqual({ assignments: 4, terms: 12, openTickets: 2 });
  });

  it('sendTransactionalEmail safely returns dispatched: false when RESEND_API_KEY is unset', async () => {
    const prevKey = process.env.RESEND_API_KEY;
    try {
      delete process.env.RESEND_API_KEY;
      const out = await sendTransactionalEmail({ to: 'a@b.com', subject: 'Test', text: 'Hi', html: '<p>Hi</p>' });
      expect(out.dispatched).toBe(false);
    } finally {
      if (prevKey !== undefined) process.env.RESEND_API_KEY = prevKey;
    }
  });
});
