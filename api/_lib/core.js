import crypto from 'node:crypto';
import { HttpError } from './authz.js';

const DANGEROUS_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeJsonObject(value, depth = 0) {
  if (depth > 16 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => sanitizeJsonObject(item, depth + 1));
  const clean = {};
  for (const [key, val] of Object.entries(value)) {
    if (DANGEROUS_JSON_KEYS.has(key)) continue;
    clean[key] = sanitizeJsonObject(val, depth + 1);
  }
  return clean;
}

export function withTimeout(promise, ms = 10_000, label = 'operation_timeout') {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(label)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

export function getCanonicalOrigin(req, { allowRequestHostInDev = false } = {}) {
  const configuredOrigin = String(process.env.APP_ORIGIN || '').trim().replace(/\/+$/, '');
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${String(process.env.VERCEL_PROJECT_PRODUCTION_URL).replace(/^https?:\/\//, '').replace(/\/+$/, '')}`
    : '';
  const vercelPreview = process.env.VERCEL_URL
    ? `https://${String(process.env.VERCEL_URL).replace(/^https?:\/\//, '').replace(/\/+$/, '')}`
    : '';
  const isProd = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  const reqHost = allowRequestHostInDev && !isProd ? String(req?.headers?.host || '').trim() : '';
  const safeReqHost = reqHost && !/[\s/@\\]/.test(reqHost) ? reqHost : '';
  const raw = configuredOrigin || vercelProd || vercelPreview || (safeReqHost ? `http://${safeReqHost}` : '');
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

export function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (typeof res.getHeader === 'function' && !res.getHeader('X-Request-Id')) {
    const rawId = res.req?.headers?.['x-vercel-id'] || res.req?.headers?.['x-request-id'];
    const safeId = typeof rawId === 'string' && /^[A-Za-z0-9_.:-]{1,64}$/.test(rawId)
      ? rawId
      : crypto.randomUUID();
    res.setHeader('X-Request-Id', safeId);
  }
}

export function sendJson(res, status, payload) {
  applySecurityHeaders(res);
  if (typeof res.getHeader === 'function' && !res.getHeader('Cache-Control')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export async function readJsonBody(req, maxBytes = 256 * 1024) {
  if (req.body && typeof req.body === 'object') return sanitizeJsonObject(req.body);
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) throw new HttpError(413, 'Request payload too large.');
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw, (key, value) => (DANGEROUS_JSON_KEYS.has(key) ? undefined : value));
  } catch {
    throw new HttpError(400, 'Invalid JSON body.');
  }
}

export function getClientIp(req) {
  const headers = req?.headers || {};
  const isVercel = process.env.VERCEL === '1';
  if (isVercel) {
    const vercelIp = String(headers['x-vercel-forwarded-for'] || '').split(',')[0].trim();
    if (vercelIp) return vercelIp;
    const realIp = String(headers['x-real-ip'] || '').trim();
    if (realIp) return realIp;
  }
  const trustProxy = process.env.TRUST_PROXY === '1';
  if (trustProxy) {
    const realIp = String(headers['x-real-ip'] || '').trim();
    if (realIp) return realIp;
    const xff = String(headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (xff) return xff;
  }
  if (req?.socket?.remoteAddress) return String(req.socket.remoteAddress).trim();
  return 'unknown';
}

export function logApiError(area, req, err) {
  const requestId =
    req?.headers?.['x-vercel-id'] ||
    req?.headers?.['x-request-id'] ||
    crypto.randomUUID();
  console.error(
    JSON.stringify({
      level: 'error',
      service: 'voxrelay-api',
      area,
      requestId,
      method: req?.method || 'UNKNOWN',
      path: String(req?.url || '').split('?')[0],
      errorName: err instanceof Error ? err.name : 'Error',
      message: err instanceof Error ? err.message : String(err),
    })
  );
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isUuid(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function hashKey(raw) {
  const sessionSecret = String(process.env.SESSION_SECRET || '').trim();
  const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const isProd = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  const secret = (sessionSecret && !sessionSecret.includes('replace-with-') ? sessionSecret : '') || serviceKey;
  if (!secret) {
    if (isProd) {
      throw new HttpError(503, 'Server secret configuration is missing.');
    }
    return crypto.createHmac('sha256', 'voxrelay-local-salt').update(String(raw)).digest('hex');
  }
  return crypto.createHmac('sha256', secret).update(String(raw)).digest('hex');
}

export function safeSecretEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const da = crypto.createHash('sha256').update(a).digest();
  const db = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(da, db);
}

export async function enforceRateLimit(supabase, bucketKey, { maxRequests = 15, windowMs = 60_000 } = {}) {
  if (!supabase) {
    throw new HttpError(503, 'Rate limit verification unavailable.');
  }
  const keyHash = hashKey(bucketKey);

  const { data: allowed, error } = await supabase.rpc('consume_rate_limit', {
    p_key_hash: keyHash,
    p_max_requests: maxRequests,
    p_window_ms: windowMs,
  });

  if (error || typeof allowed !== 'boolean') {
    throw new HttpError(503, 'Rate limit verification unavailable.');
  }

  if (!allowed) {
    throw new HttpError(429, 'Too many requests. Please wait a moment and try again.');
  }
}

export function enforceLocalRateLimit(db, bucketKey, { maxRequests = 15, windowMs = 60_000 } = {}) {
  if (!db) {
    throw new HttpError(503, 'Rate limit verification unavailable.');
  }
  const keyHash = hashKey(bucketKey);
  const since = new Date(Date.now() - windowMs).toISOString();
  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('DELETE FROM rate_events WHERE created_at < ?').run(since);
    const row = db
      .prepare('SELECT COUNT(*) AS count FROM rate_events WHERE key_hash = ? AND created_at >= ?')
      .get(keyHash, since);
    if ((row?.count || 0) >= maxRequests) {
      db.exec('ROLLBACK');
      throw new HttpError(429, 'Too many requests. Please wait a moment and try again.');
    }
    db.prepare('INSERT INTO rate_events (key_hash, created_at) VALUES (?, ?)').run(keyHash, now);
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // already rolled back
    }
    if (err instanceof HttpError) throw err;
    throw new HttpError(503, 'Rate limit verification unavailable.');
  }
}

export function streamRoute(res, handler) {
  applySecurityHeaders(res);
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');

  const emit = (obj) => {
    res.write(`${JSON.stringify(obj)}\n`);
  };

  return Promise.resolve(handler(emit))
    .then(() => {
      emit({ type: 'done' });
      res.end();
    })
    .catch((err) => {
      const safeMessage = err instanceof HttpError ? err.message : 'Assistant stream failed. Please try again.';
      emit({ type: 'error', message: safeMessage });
      res.end();
    });
}
