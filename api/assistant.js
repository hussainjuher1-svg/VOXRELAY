import crypto from 'node:crypto';
import { enforceSameOrigin, resolveActor } from './_lib/auth-session.js';
import { hashQuestion, runAssistantStream } from './_lib/assistant-engine.js';
import { HttpError } from './_lib/authz.js';
import { applySecurityHeaders, enforceLocalRateLimit, enforceRateLimit, getClientIp, logApiError, readJsonBody, sendJson } from './_lib/core.js';
import { getLocalDb } from './_lib/local-db.js';
import { getServiceClient } from './_lib/supabase.js';
import { assistantRequestSchema } from './_lib/validate.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  try {
    enforceSameOrigin(req);
  } catch (err) {
    if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
    return sendJson(res, 403, { error: 'Cross-origin request rejected.' });
  }

  let raw;
  try {
    raw = await readJsonBody(req);
  } catch (err) {
    if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
    return sendJson(res, 400, { error: 'Invalid JSON body.' });
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return sendJson(res, 400, { error: 'Invalid JSON body.' });
  }

  // Pass res so Supabase cookie rotation persists Set-Cookie before streaming begins (RT-06)
  const actor = await resolveActor(req, res).catch(() => null);
  const service = actor?.mode === 'local' ? null : getServiceClient();
  const db = actor?.mode === 'local' ? actor.db : service ? null : getLocalDb();
  const ip = getClientIp(req);
  const bucket = actor?.user?.id ? `assistant:user:${actor.user.id}` : `assistant:ip:${ip}`;

  try {
    if (service) {
      await enforceRateLimit(service, bucket, { maxRequests: actor ? 30 : 15, windowMs: 60_000 });
    } else if (db) {
      enforceLocalRateLimit(db, bucket, { maxRequests: actor ? 30 : 15, windowMs: 60_000 });
    } else if (process.env.NODE_ENV === 'production') {
      return sendJson(res, 503, { error: 'Assistant rate limiting service is unavailable.' });
    }
  } catch (err) {
    if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
    logApiError('assistant', req, err);
    return sendJson(res, 503, { error: 'Assistant temporarily unavailable.' });
  }

  // Allow feedback recording on same endpoint (supports both { action: 'feedback', vote } and { feedback })
  const rawRating = typeof raw.feedback === 'string' ? raw.feedback : raw.action === 'feedback' && typeof raw.vote === 'string' ? raw.vote : null;
  if (rawRating) {
    const rating = rawRating.trim().slice(0, 32);
    const mode = raw.mode === 'research' ? 'research' : 'ask';
    if (!['up', 'down', 'helpful', 'unhelpful', 'positive', 'negative'].includes(rating.toLowerCase())) {
      return sendJson(res, 400, { error: 'Invalid feedback rating.' });
    }
    if (db) {
      db.prepare(
        'INSERT INTO assistant_feedback (id, mode, rating, question_hash, created_at) VALUES (?, ?, ?, ?, ?)'
      ).run(crypto.randomUUID(), mode, rating, hashQuestion(String(raw.question || raw.messageId || '').slice(0, 400)), new Date().toISOString());
    } else if (service) {
      try {
        await service.from('assistant_feedback').insert({
          id: crypto.randomUUID(),
          mode,
          rating,
          question_hash: hashQuestion(String(raw.question || raw.messageId || '').slice(0, 400)),
        });
      } catch {
        // Best-effort if migration 011 has not been applied yet.
      }
    }
    return sendJson(res, 200, { ok: true });
  }

  const parsed = assistantRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid assistant request' });
  }

  let closed = false;
  req.on?.('close', () => { closed = true; });
  const canWrite = () => !closed && !res.destroyed && !res.writableEnded;
  const verifiedUserId = actor?.user?.id && (actor.mode === 'local' || actor.user.email_confirmed_at)
    ? actor.user.id
    : null;

  const wantsSse = String(req.headers.accept || '').includes('text/event-stream');
  applySecurityHeaders(res);
  res.statusCode = 200;
  res.setHeader('Content-Type', wantsSse ? 'text/event-stream; charset=utf-8' : 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  if (wantsSse) res.setHeader('Connection', 'keep-alive');

  const emit = (payload) => {
    if (!canWrite()) return;
    res.write(wantsSse ? `data: ${JSON.stringify(payload)}\n\n` : `${JSON.stringify(payload)}\n`);
  };

  const callerRole = actor?.membership?.role || actor?.user?.role || (actor ? 'interpreter' : 'visitor');

  try {
    await runAssistantStream({
      mode: parsed.data.mode,
      question: parsed.data.question,
      locale: parsed.data.locale,
      route: parsed.data.route,
      role: callerRole,
      history: parsed.data.history || [],
      db,
      supabase: service,
      userId: verifiedUserId,
      emit,
    });
    emit({ type: 'done' });
  } catch (err) {
    logApiError('assistant', req, err);
    emit({ type: 'error', message: 'Assistant stream failed.' });
  } finally {
    if (!res.writableEnded) res.end();
  }
}
