import crypto from 'node:crypto';
import { enforceSameOrigin, resolveActor } from './_lib/auth-session.js';
import { evaluateAssistantRequest, matchTopic } from './_lib/assistant.js';
import { runNotesAudioTranscribe, runNotesFlow } from './_lib/assistant-engine.js';
import { can, canReadDoc, canReopenDoc, canReviewDoc, HttpError, isPlatformAdminActor, requireCapability } from './_lib/authz.js';
import { enforceLocalRateLimit, enforceRateLimit, getClientIp, isUuid, logApiError, readJsonBody, sendJson, streamRoute } from './_lib/core.js';
import { getLocalDb, writeLocalAudit } from './_lib/local-db.js';
import { computeBillingAmountCents, computeQualityIndicators, summarizeReports } from './_lib/ops-metrics.js';
import { authenticateRequest } from './_lib/supabase.js';
import {
  assistantRequestSchema,
  availabilityCreateSchema,
  billingMarkPaidSchema,
  billingRecordCreateSchema,
  deviceCheckCreateSchema,
  diagnosticsRunSchema,
  notesAiRequestSchema,
  notesAudioRequestSchema,
  profileUpdateSchema,
  safeMeta,
  sessionDocSchema,
  sessionEventCreateSchema,
} from './_lib/validate.js';

async function handleLocalOps(req, res, actor, resource) {
  const db = actor.db;
  const userId = actor.user.id;
  const url = new URL(req.url, 'http://localhost');

  if (resource === 'billing') {
    if (req.method === 'GET') {
      const records = db
        .prepare('SELECT * FROM billing_records WHERE user_id = ? ORDER BY created_at DESC LIMIT 100')
        .all(userId);
      return sendJson(res, 200, { settings: null, records });
    }
    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const parsed = billingRecordCreateSchema.safeParse(body);
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid billing entry' });
      const d = parsed.data;
      const rateCents = d.rate_cents ?? 0;
      const calc = computeBillingAmountCents(d.minutes, rateCents, {
        minimum_minutes: d.minimum_minutes,
        round_to_minutes: d.round_to_minutes,
      });
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO billing_records (id, user_id, assignment_ref, minutes, rate_cents, currency, amount_cents, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'invoiced', ?)`
      ).run(id, userId, d.assignment_ref || null, calc.minutes, rateCents, d.currency, calc.amount_cents, now);
      writeLocalAudit(db, { actorId: userId, area: 'billing', type: 'billing_created', objectRef: id, result: 'ok' });
      const rec = db.prepare('SELECT * FROM billing_records WHERE id = ?').get(id);
      return sendJson(res, 201, { data: rec });
    }
    if (req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const parsed = billingMarkPaidSchema.safeParse(body);
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Billing record ID required.' });
      const paidAt = new Date().toISOString();
      const upd = db
        .prepare("UPDATE billing_records SET status = 'paid', paid_at = ? WHERE id = ? AND user_id = ?")
        .run(paidAt, parsed.data.id, userId);
      const rec = db.prepare('SELECT * FROM billing_records WHERE id = ? AND user_id = ?').get(parsed.data.id, userId);
      if (!rec) return sendJson(res, 404, { error: 'Billing record not found.' });
      if (upd.changes) {
        writeLocalAudit(db, { actorId: userId, area: 'billing', type: 'billing_marked_paid', objectRef: parsed.data.id, result: 'ok' });
      }
      return sendJson(res, 200, { data: rec });
    }
  }

  if (resource === 'device_check') {
    if (req.method === 'GET') {
      const rows = db
        .prepare('SELECT * FROM device_checks WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
        .all(userId);
      return sendJson(res, 200, { data: rows });
    }
    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const parsed = deviceCheckCreateSchema.safeParse(body);
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid device check' });
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const result = parsed.data.result;
      const latencyMs = parsed.data.latency_ms !== null && parsed.data.latency_ms !== undefined ? Math.round(parsed.data.latency_ms) : null;
      const peakLevel = Math.round(parsed.data.peak_level);
      let assignmentId = parsed.data.assignment_id || null;
      if (assignmentId) {
        const owned = db.prepare('SELECT id FROM assignments WHERE id = ? AND owner_id = ?').get(assignmentId, userId);
        if (!owned) return sendJson(res, 404, { error: 'Assignment not found.' });
      }
      db.prepare(
        `INSERT INTO device_checks (id, user_id, assignment_id, result, latency_ms, peak_level, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(id, userId, assignmentId, result, latencyMs, peakLevel, now);
      writeLocalAudit(db, { actorId: userId, area: 'device_check', type: 'device_check_run', result });
      const rec = db.prepare('SELECT * FROM device_checks WHERE id = ?').get(id);
      return sendJson(res, 201, { data: rec });
    }
  }

  if (resource === 'session_event') {
    const assignmentId = req.query?.assignment_id || url.searchParams.get('assignment_id') || 'preview';
    const isRealAssignment = assignmentId !== 'preview';
    const canAccessLocalAssignment = (targetId) => {
      const row = db.prepare('SELECT id, owner_id, org_id FROM assignments WHERE id = ?').get(targetId);
      if (!row) return false;
      if (row.owner_id === userId) return true;
      return Boolean(
        row.org_id &&
        actor.membership?.org_id === row.org_id &&
        ['owner', 'admin', 'coordinator'].includes(actor.membership.role)
      );
    };
    if (isRealAssignment && !canAccessLocalAssignment(assignmentId)) {
      return sendJson(res, 404, { error: 'Assignment not found.' });
    }
    if (req.method === 'GET') {
      if (!isRealAssignment) return sendJson(res, 200, { data: [] });
      const rows = db
        .prepare('SELECT * FROM session_events WHERE assignment_id = ? AND actor_id = ? ORDER BY id ASC')
        .all(assignmentId, userId);
      return sendJson(res, 200, { data: rows });
    }
    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const parsed = sessionEventCreateSchema.safeParse(body);
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid session event' });
      const aid = parsed.data.assignment_id || assignmentId;
      if (aid === 'preview') return sendJson(res, 400, { error: 'An assignment is required to log a session event.' });
      if (aid !== assignmentId && !canAccessLocalAssignment(aid)) {
        return sendJson(res, 404, { error: 'Assignment not found.' });
      }
      const now = new Date().toISOString();
      const info = db
        .prepare('INSERT INTO session_events (assignment_id, actor_id, type, created_at) VALUES (?, ?, ?, ?)')
        .run(aid, userId, parsed.data.type, now);
      const rec = db.prepare('SELECT * FROM session_events WHERE id = ?').get(info.lastInsertRowid);
      return sendJson(res, 201, { data: rec });
    }
  }

  if (resource === 'reports' && req.method === 'GET') {
    const assignments = db.prepare('SELECT * FROM assignments WHERE owner_id = ?').all(userId);
    return sendJson(res, 200, summarizeReports(assignments));
  }

  if (resource === 'quality' && req.method === 'GET') {
    let assignments, checks, events;
    db.exec('BEGIN');
    try {
      assignments = db.prepare('SELECT * FROM assignments WHERE owner_id = ?').all(userId);
      checks = db.prepare('SELECT * FROM device_checks WHERE user_id = ?').all(userId);
      events = db.prepare(`SELECT a.id AS assignment_id, e.type, e.created_at
        FROM audit_events e JOIN assignments a ON a.ref = e.object_ref
        WHERE a.owner_id = ? AND e.area = 'assignments' AND e.actor_id = ?`).all(userId, userId);
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    const indicators = computeQualityIndicators({ assignments, assignmentEvents: events, deviceChecks: checks });
    // SQLite does not implement documentation or follow-up storage. Do not
    // report missing data as a poor performance score.
    for (const indicator of indicators) {
      if (['documentation_submitted', 'followups_completed'].includes(indicator.key)) indicator.available = false;
    }
    return sendJson(res, 200, { scope: 'personal', indicators });
  }

  if (resource === 'profile') {
    const row = db
      .prepare('SELECT id, email, full_name, role, locale, time_zone, language_pairs, weekly_hours FROM local_users WHERE id = ?')
      .get(userId);
    if (req.method === 'GET') {
      return sendJson(res, 200, {
        data: row || {
          id: userId,
          email: actor.user.email,
          full_name: actor.user.full_name || '',
          role: actor.user.role || 'interpreter',
          locale: 'en',
          time_zone: 'UTC',
          language_pairs: '',
          weekly_hours: 30,
        },
      });
    }
    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const parsed = profileUpdateSchema.safeParse(body);
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid profile update' });
      const d = parsed.data;
      if (row) {
        db.prepare(
          'UPDATE local_users SET full_name = ?, locale = ?, time_zone = ?, language_pairs = ?, weekly_hours = ? WHERE id = ?'
        ).run(
          d.full_name ?? row.full_name,
          d.locale ?? row.locale,
          d.time_zone ?? row.time_zone,
          d.language_pairs ?? row.language_pairs,
          d.weekly_hours ?? row.weekly_hours,
          userId
        );
      }
      const updated = db
        .prepare('SELECT id, email, full_name, role, locale, time_zone, language_pairs, weekly_hours FROM local_users WHERE id = ?')
        .get(userId);
      return sendJson(res, 200, { data: updated || row });
    }
  }

  if (resource === 'availability') {
    if (req.method === 'GET') {
      const rows = db
        .prepare('SELECT * FROM availability_overrides WHERE user_id = ? ORDER BY date ASC')
        .all(userId);
      return sendJson(res, 200, { data: rows });
    }
    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const parsed = availabilityCreateSchema.safeParse(body);
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Valid YYYY-MM-DD date is required.' });
      const { date, kind, window_label: windowLabel } = parsed.data;
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO availability_overrides (id, user_id, date, kind, window_label, created_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id, date) DO UPDATE SET kind = excluded.kind, window_label = excluded.window_label`
      ).run(id, userId, date, kind, windowLabel, now);
      const saved = db.prepare('SELECT * FROM availability_overrides WHERE user_id = ? AND date = ?').get(userId, date);
      return sendJson(res, 201, { data: saved });
    }
    if (req.method === 'DELETE') {
      const id = req.query?.id || url.searchParams.get('id');
      if (!id) return sendJson(res, 400, { error: 'Override ID is required.' });
      db.prepare('DELETE FROM availability_overrides WHERE id = ? AND user_id = ?').run(id, userId);
      return sendJson(res, 200, { ok: true });
    }
  }

  if (resource === 'diagnostics') {
    if (req.method === 'GET') {
      const rows = db
        .prepare('SELECT id, profile, score, verdict, payload_json, created_at FROM diagnostics_runs WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
        .all(userId)
        .map((r) => {
          let payload = {};
          try {
            payload = JSON.parse(r.payload_json || '{}');
          } catch {
            payload = {};
          }
          const rest = { ...r };
          delete rest.payload_json;
          return { ...rest, payload };
        });
      return sendJson(res, 200, { data: rows });
    }
    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const parsed = diagnosticsRunSchema.safeParse(body);
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid diagnostics run' });
      const { profile, score, verdict, payload } = parsed.data;
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const payloadJson = JSON.stringify(payload || {});
      let linkedAssignment = null;
      if (parsed.data.assignment_id) {
        const owned = db.prepare('SELECT id FROM assignments WHERE id = ? AND owner_id = ?').get(parsed.data.assignment_id, userId);
        if (!owned) return sendJson(res, 404, { error: 'Assignment not found.' });
        linkedAssignment = parsed.data.assignment_id;
      }
      db.prepare(
        `INSERT INTO diagnostics_runs (id, user_id, profile, score, verdict, payload_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(id, userId, profile, score, verdict, payloadJson, now);
      // Hosted mode stores every diagnostics run as a device_checks row and
      // readiness reads device_checks; without this mirror a local-mode
      // interpreter could never satisfy the readiness gate.
      const checkId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO device_checks (id, user_id, assignment_id, result, latency_ms, peak_level, created_at)
         VALUES (?, ?, ?, ?, NULL, ?, ?)`
      ).run(checkId, userId, linkedAssignment, verdict === 'fail' ? 'fail' : 'pass', Math.max(0, Math.min(100, Math.round(Number(score) || 0))), now);
      writeLocalAudit(db, { actorId: userId, area: 'diagnostics', type: `run_${profile}`, objectRef: id, result: verdict });
      return sendJson(res, 201, { data: { id, profile, score, verdict, payload: payload || {}, created_at: now } });
    }
  }

  if (resource === 'audit' && req.method === 'GET') {
    const rows = isPlatformAdminActor(actor)
      ? db.prepare('SELECT * FROM audit_events ORDER BY id DESC LIMIT 100').all()
      : db.prepare('SELECT * FROM audit_events WHERE actor_id = ? ORDER BY id DESC LIMIT 100').all(userId);
    return sendJson(res, 200, { data: rows });
  }

  if (resource === 'gdpr_export' && req.method === 'GET') {
    const profile = db
      .prepare('SELECT id, email, full_name, role, locale, time_zone, language_pairs, weekly_hours, created_at FROM local_users WHERE id = ?')
      .get(userId);
    const assignments = db.prepare('SELECT * FROM assignments WHERE owner_id = ?').all(userId);
    const terms = db.prepare('SELECT * FROM terms WHERE owner_id = ?').all(userId);
    const deviceChecks = db.prepare('SELECT * FROM device_checks WHERE user_id = ?').all(userId);
    const diagnostics = db.prepare('SELECT * FROM diagnostics_runs WHERE user_id = ?').all(userId);
    const billing = db.prepare('SELECT * FROM billing_records WHERE user_id = ?').all(userId);
    const availability = db.prepare('SELECT * FROM availability_overrides WHERE user_id = ?').all(userId);
    const tickets = db.prepare('SELECT * FROM support_tickets WHERE requester_id = ?').all(userId);
    const audit = db.prepare('SELECT * FROM audit_events WHERE actor_id = ? ORDER BY id DESC LIMIT 200').all(userId);
    writeLocalAudit(db, { actorId: userId, area: 'privacy', type: 'gdpr_export', result: 'ok' });
    return sendJson(res, 200, {
      exportedAt: new Date().toISOString(),
      profile,
      assignments,
      terms,
      deviceChecks,
      diagnostics,
      billing,
      availability,
      tickets,
      audit,
    });
  }

  if (resource === 'assistant' && req.method === 'POST') {
    enforceLocalRateLimit(db, `assistant:${userId}`, { maxRequests: 20, windowMs: 60_000 });
    const body = await readJsonBody(req);
    const parsed = assistantRequestSchema.safeParse(body);
    if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0].message });

    const role = actor.user.role || 'interpreter';
    const topic = matchTopic(parsed.data.question);

    return streamRoute(res, async (emit) => {
      emit({ type: 'meta', topic });
      emit({ type: 'step', step: 'records', status: 'run' });

      const assignments = db.prepare('SELECT id, ref, status, start_at FROM assignments WHERE owner_id = ? LIMIT 50').all(userId);
      const billing = db.prepare('SELECT id, status, amount_cents FROM billing_records WHERE user_id = ? LIMIT 50').all(userId);
      const terms = db.prepare('SELECT id, label FROM terms WHERE owner_id = ? LIMIT 20').all(userId);

      emit({ type: 'step', step: 'records', status: 'done', count: assignments.length });

      const decision = evaluateAssistantRequest({
        ...parsed.data,
        role,
        records: { assignments, followups: [], billing, terms },
      });

      if (decision.auditType) {
        writeLocalAudit(db, {
          actorId: userId,
          area: 'assistant',
          type: decision.auditType,
          result: decision.refused ? 'denied' : 'ok',
        });
      }

      for (const block of decision.blocks) {
        emit({ type: 'block', key: block.key, vars: block.vars });
      }
      emit({
        type: 'sources',
        reads: decision.reads,
        at: new Date().toISOString(),
      });
      emit({ type: 'suggest', topics: decision.suggestions });
    });
  }

  if (resource === 'notes_audio' && req.method === 'POST') {
    enforceLocalRateLimit(db, `notes_ai:user:${userId}`, { maxRequests: 60, windowMs: 900_000 });
    const body = await readJsonBody(req, 2 * 1024 * 1024);
    const parsed = notesAudioRequestSchema.safeParse(body);
    if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid audio clip.' });
    let result;
    try {
      result = await runNotesAudioTranscribe(parsed.data);
    } catch (err) {
      writeLocalAudit(db, { actorId: userId, area: 'notes', type: 'notes_audio_transcribe', result: 'error' });
      if (err?.code === 'stt_unavailable') {
        return sendJson(res, 503, { error: 'Audio transcription provider is temporarily unavailable.' });
      }
      throw err;
    }
    writeLocalAudit(db, {
      actorId: userId,
      area: 'notes',
      type: 'notes_audio_transcribe',
      result: result.ok ? (result.speechDetected ? 'ok' : 'empty') : 'unavailable',
    });
    return sendJson(res, 200, result);
  }

  if (resource === 'notes_ai' && req.method === 'POST') {
    enforceLocalRateLimit(db, `notes_ai:user:${userId}`, { maxRequests: 40, windowMs: 900_000 });
    const body = await readJsonBody(req);
    const parsed = notesAiRequestSchema.safeParse(body);
    if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid notes request.' });
    const result = await runNotesFlow(parsed.data);
    writeLocalAudit(db, {
      actorId: userId,
      area: 'notes',
      type: `notes_ai_${parsed.data.action}`,
      result: result.refused ? 'denied' : 'ok',
    });
    return sendJson(res, 200, result);
  }

  return sendJson(res, 404, { error: 'Unknown ops resource.' });
}

export default async function handler(req, res) {
  try {
    if (!['GET','HEAD','OPTIONS'].includes(String(req.method||'GET').toUpperCase())) enforceSameOrigin(req);
    const url = new URL(req.url, 'http://localhost');
    const resource = req.query?.resource || url.searchParams.get('resource') || 'dashboard';

    if (resource === 'network_probe') {
      const localDb = getLocalDb();
      const clientIp = getClientIp(req);
      if (localDb) {
        enforceLocalRateLimit(localDb, `probe:${clientIp}`, { maxRequests: 60, windowMs: 60_000 });
      } else {
        const probeActor = await resolveActor(req, res);
        if (!probeActor) return sendJson(res, 401, { error: 'Sign in required for network probe.' });
        if (probeActor.supabase) {
          await enforceRateLimit(probeActor.supabase, `probe:${probeActor.user.id}`, { maxRequests: 60, windowMs: 60_000 });
        }
      }
      if (req.method === 'GET') {
        const rawBytesParam = url.searchParams.get('bytes');
        const parsedBytes = rawBytesParam === null || rawBytesParam === '' ? 65536 : Number(rawBytesParam);
        if (!Number.isFinite(parsedBytes)) {
          return sendJson(res, 400, { error: 'Invalid bytes parameter.' });
        }
        const size = Math.min(262144, Math.max(1024, Math.trunc(parsedBytes)));
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end('V'.repeat(size));
        return;
      }
      if (req.method === 'POST') {
        const body = await readJsonBody(req, 512 * 1024);
        const receivedBytes = typeof body?.payload === 'string' ? body.payload.length : 0;
        return sendJson(res, 200, { ok: true, receivedBytes, serverTs: Date.now() });
      }
    }

    const actor = await resolveActor(req, res);
    if (actor?.mode === 'local') {
      return await handleLocalOps(req, res, actor, resource);
    }
    if (!actor && getLocalDb()) {
      return sendJson(res, 401, { error: 'Sign in required.' });
    }

    const ctx = await authenticateRequest(req, res, actor);

    if (resource === 'assistant' && req.method === 'POST') {
      await enforceRateLimit(ctx.supabase, `assistant:${ctx.userId}`, { maxRequests: 20, windowMs: 60_000 });
      const body = await readJsonBody(req);
      const parsed = assistantRequestSchema.safeParse(body);
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0].message });

      const role = ctx.membership?.role || 'interpreter';
      const topic = matchTopic(parsed.data.question);

      return streamRoute(res, async (emit) => {
        emit({ type: 'meta', topic });
        emit({ type: 'step', step: 'records', status: 'run' });

        const [{ data: assignments }, { data: followups }, { data: billing }, { data: terms }] = await Promise.all([
          ctx.supabase.from('assignments').select('id, ref, status, start_at').eq('owner_id', ctx.userId).limit(50),
          ctx.supabase.from('followups').select('id, status, due_date').or(`proposer_id.eq.${ctx.userId},assignee_id.eq.${ctx.userId}`).limit(50),
          ctx.supabase.from('billing_records').select('id, status, amount_cents').eq('user_id', ctx.userId).limit(50),
          ctx.supabase.from('terms').select('id, label').eq('owner_id', ctx.userId).limit(20),
        ]);

        emit({ type: 'step', step: 'records', status: 'done', count: (assignments || []).length });

        const decision = evaluateAssistantRequest({
          ...parsed.data,
          role,
          records: {
            assignments: assignments || [],
            followups: followups || [],
            billing: billing || [],
            terms: terms || [],
          },
        });

        if (decision.auditType) {
          await ctx.supabase.from('audit_events').insert({
            actor_id: ctx.userId,
            org_id: ctx.membership?.org_id || null,
            area: 'assistant',
            type: decision.auditType,
            result: decision.refused ? 'denied' : 'ok',
            metadata: safeMeta({ topic }),
          });
        }

        for (const block of decision.blocks) {
          emit({ type: 'block', key: block.key, vars: block.vars });
        }
        emit({
          type: 'sources',
          reads: decision.reads,
          at: new Date().toISOString(),
        });
        emit({ type: 'suggest', topics: decision.suggestions });
      });
    }

    if (resource === 'quality' && req.method === 'GET') {
      await enforceRateLimit(ctx.supabase, `quality:user:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
      // Administrators retain the org overview; all other users get their own
      // metrics. An explicit org request is always capability-checked.
      const requestedScope = req.query?.scope || url.searchParams.get('scope');
      if (requestedScope && !['personal', 'org'].includes(requestedScope)) {
        return sendJson(res, 400, { error: 'Invalid quality scope.' });
      }
      const orgView = requestedScope === 'org' ||
        (!requestedScope && ctx.membership && can(ctx.membership.role, 'ops.quality.view'));
      if (orgView) requireCapability(ctx, 'ops.quality.view');
      const { data: snapshot, error } = await ctx.supabase.rpc('reporting_snapshot', {
        p_actor: ctx.userId, p_org: orgView ? ctx.membership.org_id : null, p_kind: 'quality',
      });
      if (error) throw new Error(error.message);
      if (!snapshot) return sendJson(res, 403, { error: 'You do not have permission for this action.' });
      const { assignments, events, checks, docs, followups } = snapshot;
      if (![assignments, events, checks, docs, followups].every(Array.isArray)) throw new Error('Invalid reporting snapshot.');
      return sendJson(res, 200, {
        scope: orgView ? 'org' : 'personal',
        indicators: computeQualityIndicators({ assignments, assignmentEvents: events,
          deviceChecks: checks, sessionDocs: docs, followups }),
      });
    }

    if (resource === 'reports' && req.method === 'GET') {
      await enforceRateLimit(ctx.supabase, `reports:user:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
      const orgView = ctx.membership && can(ctx.membership.role, 'ops.org.view');
      const { data: snapshot, error } = await ctx.supabase.rpc('reporting_snapshot', {
        p_actor: ctx.userId, p_org: orgView ? ctx.membership.org_id : null, p_kind: 'reports',
      });
      if (error) throw new Error(error.message);
      if (!snapshot) return sendJson(res, 403, { error: 'You do not have permission for this action.' });
      if (!Array.isArray(snapshot.assignments)) throw new Error('Invalid reporting snapshot.');
      return sendJson(res, 200, summarizeReports(snapshot.assignments));
    }

    if (resource === 'billing') {
      if (req.method === 'GET') {
        const [{ data: settings }, { data: records }] = await Promise.all([
          ctx.supabase.from('billing_settings').select('*').eq('user_id', ctx.userId).maybeSingle(),
          ctx.supabase.from('billing_records').select('*').eq('user_id', ctx.userId).order('created_at', { ascending: false }),
        ]);
        return sendJson(res, 200, { settings: settings || null, records: records || [] });
      }
      if (req.method === 'POST') {
        await enforceRateLimit(ctx.supabase, `billing:user:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
        const body = await readJsonBody(req);
        const parsed = billingRecordCreateSchema.safeParse(body);
        if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid billing entry' });
        const d = parsed.data;
        const { data: settings, error: settingsErr } = await ctx.supabase.from('billing_settings').select('*').eq('user_id', ctx.userId).maybeSingle();
        if (settingsErr) throw new Error(settingsErr.message);
        const isLockedRate = Boolean(settings?.rules?.locked && typeof settings?.rate_cents === 'number');
        const rateCents = isLockedRate ? settings.rate_cents : (d.rate_cents ?? settings?.rate_cents ?? 0);
        const currency = isLockedRate && settings?.currency ? settings.currency : (d.currency || settings?.currency || 'USD');
        const calc = computeBillingAmountCents(d.minutes, rateCents, settings?.rules || {
          minimum_minutes: d.minimum_minutes,
          round_to_minutes: d.round_to_minutes,
        });
        const { data: rec, error } = await ctx.supabase
          .from('billing_records')
          .insert({
            user_id: ctx.userId,
            assignment_ref: d.assignment_ref || null,
            minutes: calc.minutes,
            rate_cents: rateCents,
            currency,
            amount_cents: calc.amount_cents,
            status: 'invoiced',
          })
          .select('*')
          .single();
        if (error) throw new Error(error.message);
        return sendJson(res, 201, { data: rec });
      }
      if (req.method === 'PATCH') {
        await enforceRateLimit(ctx.supabase, `billing:patch:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
        const body = await readJsonBody(req);
        const parsed = billingMarkPaidSchema.safeParse(body);
        if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Billing record ID required.' });
        if (!isUuid(parsed.data.id)) return sendJson(res, 400, { error: 'Invalid billing record ID.' });
        const { data: rec, error } = await ctx.supabase
          .from('billing_records')
          .update({ status: 'paid', paid_at: new Date().toISOString() })
          .eq('id', parsed.data.id)
          .eq('user_id', ctx.userId)
          .eq('status', 'invoiced')
          .select('*')
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (!rec) return sendJson(res, 404, { error: 'Billing record not found.' });
        return sendJson(res, 200, { data: rec });
      }
    }

    if (resource === 'device_check') {
      if (req.method === 'GET') {
        const { data, error } = await ctx.supabase
          .from('device_checks')
          .select('*')
          .eq('user_id', ctx.userId)
          .order('created_at', { ascending: false })
          .limit(20);
        if (error) throw new Error(error.message);
        return sendJson(res, 200, { data: data || [] });
      }
      if (req.method === 'POST') {
        await enforceRateLimit(ctx.supabase, `device_check:user:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
        const body = await readJsonBody(req);
        const parsed = deviceCheckCreateSchema.safeParse(body);
        if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid device check' });
        let assignmentId = parsed.data.assignment_id || null;
        if (assignmentId) {
          const { data: owned, error: ownedError } = await ctx.supabase
            .from('assignments')
            .select('id')
            .eq('id', assignmentId)
            .eq('owner_id', ctx.userId)
            .maybeSingle();
          if (ownedError) throw new Error(ownedError.message);
          if (!owned) return sendJson(res, 404, { error: 'Assignment not found.' });
        }
        const { data: rec, error } = await ctx.supabase
          .from('device_checks')
          .insert({
            user_id: ctx.userId,
            assignment_id: assignmentId,
            result: parsed.data.result,
            figures: { latency_ms: parsed.data.latency_ms ?? null, peak_level: parsed.data.peak_level },
          })
          .select('*')
          .single();
        if (error) throw new Error(error.message);
        return sendJson(res, 201, { data: rec });
      }
    }

    if (resource === 'session_event') {
      const url = new URL(req.url, 'http://localhost');
      const assignmentId = req.query?.assignment_id || url.searchParams.get('assignment_id') || 'preview';
      const isRealAssignment = assignmentId !== 'preview';
      const canAccessAssignment = async (targetId) => {
        const { data, error } = await ctx.supabase.from('assignments')
          .select('id, owner_id, org_id').eq('id', targetId).maybeSingle();
        if (error) throw new Error(error.message);
        return Boolean(data && (data.owner_id === ctx.userId ||
          (data.org_id && ctx.membership?.org_id === data.org_id &&
           ['owner', 'admin', 'coordinator'].includes(ctx.membership.role))));
      };
      if (isRealAssignment && !isUuid(assignmentId)) {
        return sendJson(res, 400, { error: 'Invalid assignment ID.' });
      }
      if (isRealAssignment && !(await canAccessAssignment(assignmentId))) {
        return sendJson(res, 404, { error: 'Assignment not found.' });
      }
      if (req.method === 'GET') {
        if (!isRealAssignment) return sendJson(res, 200, { data: [] });
        const { data, error } = await ctx.supabase
          .from('session_events')
          .select('*')
          .eq('assignment_id', assignmentId)
          .eq('actor_id', ctx.userId)
          .order('at', { ascending: true });
        if (error) throw new Error(error.message);
        return sendJson(res, 200, {
          data: (data || []).map((row) => ({ ...row, created_at: row.created_at || row.at })),
        });
      }
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        const parsed = sessionEventCreateSchema.safeParse(body);
        if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid session event' });
        const aid = parsed.data.assignment_id || assignmentId;
        if (aid !== 'preview' && !isUuid(aid)) {
          return sendJson(res, 400, { error: 'Invalid assignment ID.' });
        }
        if (aid !== 'preview' && aid !== assignmentId && !(await canAccessAssignment(aid))) {
          return sendJson(res, 404, { error: 'Assignment not found.' });
        }
        if (aid === 'preview') return sendJson(res, 400, { error: 'An assignment is required to log a session event.' });
        const now = new Date().toISOString();
        const { data: rec, error } = await ctx.supabase
          .from('session_events')
          .insert({ assignment_id: aid, actor_id: ctx.userId, type: parsed.data.type, at: now, metadata: {} })
          .select('*')
          .single();
        if (error) throw new Error(error.message);
        // The UI renders `created_at` for every event; expose a uniform field.
        return sendJson(res, 201, { data: { ...rec, created_at: rec.created_at || rec.at || now } });
      }
      return sendJson(res, 405, { error: 'Method not allowed.' });
    }

    if (resource === 'gdpr_export' && req.method === 'GET') {
      await enforceRateLimit(ctx.supabase, `gdpr:user:${ctx.userId}`, { maxRequests: 5, windowMs: 3600_000 });
      const assignmentsQuery = ctx.membership?.org_id
        ? ctx.supabase.from('assignments').select('*').eq('owner_id', ctx.userId).or(`org_id.is.null,org_id.eq.${ctx.membership.org_id}`)
        : ctx.supabase.from('assignments').select('*').eq('owner_id', ctx.userId).is('org_id', null);
      const [
        profileR,
        assignmentsR,
        termsR,
        checksR,
        billingR,
        billingSettingsR,
        availabilityR,
        ticketsR,
        docsR,
        followupsR,
        auditR,
      ] = await Promise.all([
        ctx.supabase.from('profiles').select('*').eq('user_id', ctx.userId).maybeSingle(),
        assignmentsQuery,
        ctx.supabase.from('terms').select('*').eq('owner_id', ctx.userId),
        ctx.supabase.from('device_checks').select('*').eq('user_id', ctx.userId),
        ctx.supabase.from('billing_records').select('*').eq('user_id', ctx.userId),
        ctx.supabase.from('billing_settings').select('*').eq('user_id', ctx.userId).maybeSingle(),
        ctx.supabase.from('availability_overrides').select('*').eq('user_id', ctx.userId),
        ctx.supabase.from('support_requests').select('*').eq('requester_id', ctx.userId),
        ctx.supabase.from('session_docs').select('*').eq('author_id', ctx.userId),
        ctx.supabase.from('followups').select('*').or(`proposer_id.eq.${ctx.userId},assignee_id.eq.${ctx.userId}`),
        ctx.supabase.from('audit_events').select('*').eq('actor_id', ctx.userId).is('org_id', null).order('id', { ascending: false }).limit(200),
      ]);
      // A privacy export is a statement about everything the service holds.
      // If any table cannot be read, fail loudly instead of returning a
      // silently incomplete "complete export".
      const firstErr = [
        profileR,
        assignmentsR,
        termsR,
        checksR,
        billingR,
        billingSettingsR,
        availabilityR,
        ticketsR,
        docsR,
        followupsR,
        auditR,
      ].find((r) => r?.error)?.error;
      if (firstErr) throw new Error(`Export unavailable: ${firstErr.message}`);
      await ctx.supabase.from('audit_events').insert({
        actor_id: ctx.userId,
        org_id: ctx.membership?.org_id || null,
        area: 'privacy',
        type: 'gdpr_export',
        object_ref: null,
        result: 'ok',
        metadata: {},
      });
      return sendJson(res, 200, {
        exportedAt: new Date().toISOString(),
        account: {
          id: ctx.userId,
          email: ctx.email || null,
          role: ctx.membership?.role || 'interpreter',
        },
        profile: profileR.data || null,
        assignments: assignmentsR.data || [],
        terms: termsR.data || [],
        deviceChecks: checksR.data || [],
        billing: billingR.data || [],
        billingSettings: billingSettingsR.data || null,
        availability: availabilityR.data || [],
        tickets: ticketsR.data || [],
        sessionDocs: docsR.data || [],
        followups: followupsR.data || [],
        audit: auditR.data || [],
      });
    }

    if (resource === 'diagnostics') {
      if (req.method === 'GET') {
        const { data, error } = await ctx.supabase
          .from('device_checks')
          .select('*')
          .eq('user_id', ctx.userId)
          .order('created_at', { ascending: false })
          .limit(30);
        if (error) throw new Error(error.message);
        return sendJson(res, 200, {
          data: (data || []).map((row) => ({
            id: row.id,
            profile: row.figures?.profile || 'video',
            score: Number(row.figures?.score ?? (row.result === 'pass' ? 100 : 50)),
            verdict: row.figures?.verdict || (row.result === 'pass' ? 'pass' : 'fail'),
            payload: row.figures || {},
            created_at: row.created_at,
          })),
        });
      }
      if (req.method === 'POST') {
        await enforceRateLimit(ctx.supabase, `diagnostics:user:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
        const body = await readJsonBody(req);
        const parsed = diagnosticsRunSchema.safeParse(body);
        if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid diagnostics run' });
        const { profile, score, verdict, payload } = parsed.data;
        let linkedAssignment = null;
        if (parsed.data.assignment_id) {
          const { data: owned, error: ownedError } = await ctx.supabase
            .from('assignments')
            .select('id')
            .eq('id', parsed.data.assignment_id)
            .eq('owner_id', ctx.userId)
            .maybeSingle();
          if (ownedError) throw new Error(ownedError.message);
          if (!owned) return sendJson(res, 404, { error: 'Assignment not found.' });
          linkedAssignment = parsed.data.assignment_id;
        }
        const { data: rec, error } = await ctx.supabase
          .from('device_checks')
          .insert({
            user_id: ctx.userId,
            assignment_id: linkedAssignment,
            result: verdict === 'fail' ? 'fail' : 'pass',
            figures: { ...(payload || {}), profile, score, verdict },
          })
          .select('*')
          .single();
        if (error) throw new Error(error.message);
        return sendJson(res, 201, { data: { id: rec.id, profile, score, verdict, payload, created_at: rec.created_at } });
      }
    }

    if (resource === 'availability') {
      if (req.method === 'GET') {
        const { data, error } = await ctx.supabase
          .from('availability_overrides')
          .select('*')
          .eq('user_id', ctx.userId)
          .order('date', { ascending: true });
        if (error) throw new Error(error.message);
        return sendJson(res, 200, {
          data: (data || []).map((row) => ({
            ...row,
            window_label: row.hours?.window_label || '',
          })),
        });
      }
      if (req.method === 'POST') {
        await enforceRateLimit(ctx.supabase, `availability:user:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
        const body = await readJsonBody(req);
        const parsed = availabilityCreateSchema.safeParse(body);
        if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Valid YYYY-MM-DD date is required.' });
        const { data: saved, error } = await ctx.supabase
          .from('availability_overrides')
          .upsert(
            {
              user_id: ctx.userId,
              org_id: ctx.membership?.org_id || null,
              date: parsed.data.date,
              kind: parsed.data.kind,
              hours: { window_label: parsed.data.window_label },
            },
            { onConflict: 'user_id,date' }
          )
          .select('*')
          .single();
        if (error) throw new Error(error.message);
        return sendJson(res, 201, { data: { ...saved, window_label: saved.hours?.window_label || '' } });
      }
      if (req.method === 'DELETE') {
        const url = new URL(req.url, 'http://localhost');
        const id = req.query?.id || url.searchParams.get('id');
        if (!id) return sendJson(res, 400, { error: 'Override ID is required.' });
        if (!isUuid(id)) return sendJson(res, 400, { error: 'Invalid override ID.' });
        const { error } = await ctx.supabase.from('availability_overrides').delete().eq('id', id).eq('user_id', ctx.userId);
        if (error) throw new Error(error.message);
        return sendJson(res, 200, { ok: true });
      }
    }

    if (resource === 'profile') {
      if (req.method === 'GET') {
        const { data, error } = await ctx.supabase
          .from('profiles')
          .select('*')
          .eq('user_id', ctx.userId)
          .maybeSingle();
        if (error) throw new Error(error.message);
        return sendJson(res, 200, {
          data: data
            ? {
                id: ctx.userId,
                email: ctx.email,
                full_name: data.display_name || '',
                role: ctx.membership?.role || 'interpreter',
                locale: data.locale || 'en',
                time_zone: data.time_zone || 'UTC',
                language_pairs: Array.isArray(data.language_pairs) ? data.language_pairs.join(', ') : '',
                weekly_hours: data.weekly_hours ?? 30,
              }
            : {
                id: ctx.userId,
                email: ctx.email,
                full_name: '',
                role: ctx.membership?.role || 'interpreter',
                locale: 'en',
                time_zone: 'UTC',
                language_pairs: '',
                weekly_hours: 30,
              },
        });
      }
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        const parsed = profileUpdateSchema.safeParse(body);
        if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid profile update' });
        const d = parsed.data;
        const pairs = d.language_pairs !== undefined
          ? d.language_pairs.split(',').map((s) => s.trim()).filter(Boolean)
          : undefined;
        const { data: saved, error } = await ctx.supabase
          .from('profiles')
          .upsert(
            {
              user_id: ctx.userId,
              ...(d.full_name !== undefined ? { display_name: d.full_name } : {}),
              ...(d.locale !== undefined ? { locale: d.locale } : {}),
              ...(d.time_zone !== undefined ? { time_zone: d.time_zone } : {}),
              ...(pairs !== undefined ? { language_pairs: pairs } : {}),
              ...(d.weekly_hours !== undefined ? { weekly_hours: d.weekly_hours } : {}),
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id' }
          )
          .select('*')
          .single();
        if (error) throw new Error(error.message);
        return sendJson(res, 200, {
          data: {
            id: ctx.userId,
            email: ctx.email,
            full_name: saved.display_name || '',
            role: ctx.membership?.role || 'interpreter',
            locale: saved.locale || 'en',
            time_zone: saved.time_zone || 'UTC',
            language_pairs: Array.isArray(saved.language_pairs) ? saved.language_pairs.join(', ') : '',
            weekly_hours: saved.weekly_hours ?? 30,
          },
        });
      }
    }

    if (resource === 'audit' && req.method === 'GET') {
      await enforceRateLimit(ctx.supabase, `audit:user:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
      let query = ctx.supabase.from('audit_events').select('*').order('id', { ascending: false }).limit(100);
      if (isPlatformAdminActor(ctx)) {
        // Platform administrators may inspect global audit logs
      } else if (ctx.membership && can(ctx.membership.role, 'org.audit.view')) {
        query = query.eq('org_id', ctx.membership.org_id);
      } else {
        query = query.eq('actor_id', ctx.userId).is('org_id', null);
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return sendJson(res, 200, { data: data || [] });
    }

    if (resource === 'documentation' && req.method === 'POST') {
      await enforceRateLimit(ctx.supabase, `doc:user:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
      const body = await readJsonBody(req);
      const parsed = sessionDocSchema.safeParse(body);
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0].message });
      const d = parsed.data;

      // RT-01: Verify target assignment exists and belongs to the actor (or actor's org for review)
      const { data: assignment, error: assignmentErr } = await ctx.supabase
        .from('assignments')
        .select('id, owner_id, org_id')
        .eq('id', d.assignment_id)
        .maybeSingle();
      if (assignmentErr) throw new Error(assignmentErr.message);
      if (!assignment) {
        return sendJson(res, 404, { error: 'Documentation not found.' });
      }
      const isAssignmentOwner = assignment.owner_id === ctx.userId && (!assignment.org_id || ctx.membership?.org_id === assignment.org_id);
      const isSameOrgStaff = Boolean(
        assignment.org_id &&
        ctx.membership?.org_id === assignment.org_id &&
        can(ctx.membership.role, 'ops.org.view')
      );
      if (!isAssignmentOwner && !isSameOrgStaff) {
        return sendJson(res, 404, { error: 'Documentation not found.' });
      }

      const { data: existing, error: existingErr } = await ctx.supabase
        .from('session_docs')
        .select('*')
        .eq('assignment_id', d.assignment_id)
        .maybeSingle();
      if (existingErr) throw new Error(existingErr.message);

      if (d.action === 'approve') {
        if (!existing) return sendJson(res, 404, { error: 'Documentation not found.' });
        if (!canReviewDoc(existing, ctx)) {
          return sendJson(res, 403, { error: 'Cannot approve this documentation record.' });
        }
        const { data: updated, error } = await ctx.supabase
          .from('session_docs')
          .update({
            status: 'approved',
            reviewed_by: ctx.userId,
            reviewed_at: new Date().toISOString(),
            review_result: 'approved',
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id)
          .eq('status', 'submitted')
          .select('*')
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (!updated) return sendJson(res, 409, { error: 'Documentation status changed. Refresh and try again.' });
        return sendJson(res, 200, { data: updated });
      }

      if (d.action === 'reopen') {
        if (!existing) return sendJson(res, 404, { error: 'Documentation not found.' });
        const canReopen = existing.status === 'approved'
          ? canReopenDoc(existing, ctx)
          : isAssignmentOwner || canReviewDoc(existing, ctx);
        if (!canReopen) {
          return sendJson(res, 403, { error: 'Cannot reopen this documentation record.' });
        }
        const { data: reopened, error } = await ctx.supabase
          .from('session_docs')
          .update({
            status: 'draft',
            reviewed_by: null,
            reviewed_at: null,
            review_result: null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id)
          .select('*')
          .single();
        if (error) throw new Error(error.message);
        return sendJson(res, 200, { data: reopened });
      }

      // save_draft / submit are strictly interpreter-owner actions and cannot silently overwrite approved records
      if (!isAssignmentOwner) {
        return sendJson(res, 403, { error: 'Only the assigned interpreter can edit this documentation.' });
      }
      if (existing && !canReadDoc(existing, ctx)) {
        return sendJson(res, 404, { error: 'Documentation not found.' });
      }
      if (existing?.status === 'approved') {
        return sendJson(res, 409, { error: 'Approved documentation must be reopened by a reviewer before editing.' });
      }

      const nextStatus = d.action === 'submit' ? 'submitted' : 'draft';
      const payload = {
        assignment_id: d.assignment_id,
        author_id: existing?.author_id || ctx.userId,
        org_id: assignment.org_id || null,
        encounter_type: d.encounter_type,
        mode: d.mode,
        intervention_counts: d.intervention_counts,
        flags: d.flags,
        process_note: d.process_note,
        status: nextStatus,
        submitted_at: nextStatus === 'submitted' ? new Date().toISOString() : existing?.submitted_at || null,
        updated_at: new Date().toISOString(),
      };
      const { data: saved, error } = await ctx.supabase
        .from('session_docs')
        .upsert(payload, { onConflict: 'assignment_id' })
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return sendJson(res, 200, { data: saved });
    }

    if (resource === 'notes_audio' && req.method === 'POST') {
      await enforceRateLimit(ctx.supabase, `notes_ai:user:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
      const body = await readJsonBody(req, 2_400_000);
      const parsed = notesAudioRequestSchema.safeParse(body);
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid audio clip.' });
      let result;
      try {
        result = await runNotesAudioTranscribe(parsed.data);
      } catch (err) {
        await ctx.supabase.from('audit_events').insert({
          actor_id: ctx.userId,
          org_id: ctx.membership?.org_id || null,
          area: 'notes',
          type: 'notes_audio_transcribe',
          result: 'error',
          metadata: safeMeta({ code: err?.code || 'stt_error' }),
        });
        if (err?.code === 'stt_unavailable') {
          return sendJson(res, 503, { error: 'Audio transcription provider is temporarily unavailable.' });
        }
        throw err;
      }
      await ctx.supabase.from('audit_events').insert({
        actor_id: ctx.userId,
        org_id: ctx.membership?.org_id || null,
        area: 'notes',
        type: 'notes_audio_transcribe',
        result: result.ok ? (result.speechDetected ? 'ok' : 'empty') : 'unavailable',
        metadata: safeMeta({ provider: result.provider || 'none' }),
      });
      return sendJson(res, 200, result);
    }

    if (resource === 'notes_ai' && req.method === 'POST') {
      await enforceRateLimit(ctx.supabase, `notes_ai:user:${ctx.userId}`, { maxRequests: 40, windowMs: 900_000 });
      const body = await readJsonBody(req);
      const parsed = notesAiRequestSchema.safeParse(body);
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid notes request.' });
      const result = await runNotesFlow(parsed.data);
      await ctx.supabase.from('audit_events').insert({
        actor_id: ctx.userId,
        org_id: ctx.membership?.org_id || null,
        area: 'notes',
        type: `notes_ai_${parsed.data.action}`,
        result: result.refused ? 'denied' : 'ok',
        metadata: safeMeta({ provider: result.provider || 'local-flow' }),
      });
      return sendJson(res, 200, result);
    }

    return sendJson(res, 404, { error: 'Unknown ops resource.' });
  } catch (err) {
    if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
    logApiError('ops', req, err);
    return sendJson(res, 500, { error: 'Operations request failed.' });
  }
}
