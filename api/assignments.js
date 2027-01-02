import crypto from 'node:crypto';
import { enforceSameOrigin, resolveActor } from './_lib/auth-session.js';
import { HttpError, requireCapability, serializeAssignment } from './_lib/authz.js';
import { enforceLocalRateLimit, enforceRateLimit, isUuid, logApiError, readJsonBody, sendJson } from './_lib/core.js';
import { getLocalDb, writeLocalAudit } from './_lib/local-db.js';
import { computeReadiness } from './_lib/readiness.js';
import { authenticateRequest } from './_lib/supabase.js';
import { assignmentCreateSchema, assignmentPatchSchema } from './_lib/validate.js';

const TRANSITIONS = {
  accept: { from: ['offered'], to: 'scheduled', event: 'offer_accepted', offerState: 'accepted' },
  decline: { from: ['offered'], to: 'cancelled', event: 'offer_declined', offerState: 'declined' },
  acknowledge_briefing: { from: ['offered', 'scheduled', 'preparation_required', 'ready', 'rescheduled'], event: 'briefing_acknowledged' },
  start_preparation: { from: ['scheduled', 'rescheduled'], to: 'preparation_required', event: 'preparation_started' },
  update_preparation: { from: ['scheduled', 'rescheduled', 'preparation_required', 'ready'], event: 'preparation_updated' },
  mark_ready: { from: ['preparation_required', 'scheduled', 'rescheduled'], event: 'marked_ready' },
  reschedule: { from: ['scheduled', 'preparation_required', 'ready', 'rescheduled'], to: 'rescheduled', event: 'rescheduled' },
  start_session: { from: ['scheduled', 'preparation_required', 'ready', 'rescheduled'], to: 'in_progress', event: 'session_started' },
  close_out: { from: ['in_progress'], to: 'completed', event: 'closed_out' },
  cancel: { from: ['scheduled', 'preparation_required', 'ready', 'rescheduled'], to: 'cancelled', event: 'cancelled' },
};

// Fetch only evidence that can qualify, rather than arbitrarily truncating the
// user's history. Both queries remain bounded even for long-lived accounts.
function localReadinessChecks(db, userId, assignmentId, startAt) {
  return db.prepare(`SELECT * FROM device_checks
    WHERE user_id = ? AND result = 'pass' AND
      (assignment_id = ? OR (julianday(created_at) <= julianday(?) AND
        julianday(created_at) >= julianday(?) - 1)) LIMIT 1`)
    .all(userId, assignmentId, startAt, startAt);
}

async function hostedReadinessChecks(supabase, userId, assignmentId, startAt) {
  const start = new Date(startAt);
  const linked = supabase.from('device_checks').select('*').eq('user_id', userId)
    .eq('result', 'pass').eq('assignment_id', assignmentId).limit(1);
  const window = Number.isNaN(start.getTime()) ? null : supabase.from('device_checks')
    .select('*').eq('user_id', userId).eq('result', 'pass')
    .gte('created_at', new Date(start.getTime() - 86400000).toISOString())
    .lte('created_at', start.toISOString()).limit(1);
  const results = await Promise.all(window ? [linked, window] : [linked]);
  for (const result of results) if (result.error) throw new Error(result.error.message);
  return results.flatMap((result) => result.data || []);
}

function nextUpdatedAt(previous) {
  const previousTime = Date.parse(previous);
  return new Date(Math.max(Date.now(), Number.isFinite(previousTime) ? previousTime + 1 : 0)).toISOString();
}

function isAuthorizedStartOverride(actor, row) {
  if (!row.org_id) return actor.user?.id === row.owner_id;
  if (actor.membership?.org_id !== row.org_id) return false;
  return ['owner', 'admin', 'coordinator'].includes(actor.membership.role);
}

function isAuthorizedHostedStartOverride(ctx, row) {
  if (!row.org_id) return ctx.userId === row.owner_id;
  if (ctx.membership?.org_id !== row.org_id) return false;
  return ['owner', 'admin', 'coordinator'].includes(ctx.membership.role);
}

function readinessForStart(db, actor, row, startAt) {
  const checks = localReadinessChecks(db, row.owner_id, row.id, startAt);
  return computeReadiness({
    checklist: JSON.parse(row.checklist_json || '[]'),
    deviceChecks: checks,
    assignmentId: row.id,
    startAt,
  });
}

// Idempotency is opt-in for backwards compatibility. Keys are scoped to the
// authenticated actor. Hash only validated, defaulted input, never random refs.
function creationKey(req, data) {
  const raw = req.headers?.['idempotency-key'];
  if (raw === undefined) return null;
  if (typeof raw !== 'string' || !/^[A-Za-z0-9._:-]{1,128}$/.test(raw)) {
    throw new HttpError(400, 'Invalid Idempotency-Key.');
  }
  const digest = (value) => crypto.createHash('sha256').update(value).digest('hex');
  return { key: digest(raw), payload: digest(JSON.stringify(data)) };
}

const DEFAULT_LIST_LIMIT = 50;
const MAX_LIST_LIMIT = 100;
const ISO_CURSOR_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const LOCAL_CURSOR_ID_RE = /^[A-Za-z0-9._:-]{1,80}$/;

const BASE_ASSIGNMENT_COLUMNS = [
  'id', 'ref', 'owner_id', 'org_id', 'roster_id', 'start_at', 'duration_minutes',
  'time_zone', 'language_pair', 'modality', 'category', 'status',
  'offer_state', 'briefing', 'briefing_acknowledged_at', 'personal_note', 'exception_category',
  'started_at', 'ended_at', 'created_at', 'updated_at',
];
const HOSTED_ASSIGNMENT_LIST_COLUMNS = [...BASE_ASSIGNMENT_COLUMNS, 'checklist'].join(', ');
const LOCAL_ASSIGNMENT_LIST_COLUMNS = [...BASE_ASSIGNMENT_COLUMNS, 'checklist_json'].join(', ');

function parseListOptions(req, url, { requireUuidCursor = false } = {}) {
  const rawLimit = req.query?.limit ?? url.searchParams.get('limit');
  let limit = DEFAULT_LIST_LIMIT;
  if (rawLimit !== undefined && rawLimit !== null && rawLimit !== '') {
    const str = String(rawLimit);
    if (!/^\d+$/.test(str)) throw new HttpError(400, 'Invalid limit.');
    const num = Number(str);
    if (!Number.isSafeInteger(num) || num < 1 || num > MAX_LIST_LIMIT) {
      throw new HttpError(400, `Limit must be between 1 and ${MAX_LIST_LIMIT}.`);
    }
    limit = num;
  }

  const rawCursor = req.query?.cursor ?? url.searchParams.get('cursor');
  let cursor = null;
  if (rawCursor !== undefined && rawCursor !== null && rawCursor !== '') {
    if (typeof rawCursor !== 'string' || rawCursor.length > 256 || !/^[A-Za-z0-9_-]+$/.test(rawCursor)) {
      throw new HttpError(400, 'Invalid cursor.');
    }
    let decoded;
    try {
      decoded = JSON.parse(Buffer.from(rawCursor, 'base64url').toString('utf8'));
    } catch {
      throw new HttpError(400, 'Invalid cursor.');
    }
    const startAt = typeof decoded?.s === 'string' ? decoded.s : '';
    const cursorId = typeof decoded?.i === 'string' ? decoded.i : '';
    if (!ISO_CURSOR_RE.test(startAt) || !Number.isFinite(Date.parse(startAt))) {
      throw new HttpError(400, 'Invalid cursor.');
    }
    if (requireUuidCursor ? !isUuid(cursorId) : !LOCAL_CURSOR_ID_RE.test(cursorId)) {
      throw new HttpError(400, 'Invalid cursor.');
    }
    cursor = { s: startAt, i: cursorId };
  }

  return { limit, cursor };
}

function encodeCursor(row) {
  if (!row || typeof row.start_at !== 'string' || typeof row.id !== 'string') return null;
  if (!ISO_CURSOR_RE.test(row.start_at) || !Number.isFinite(Date.parse(row.start_at))) return null;
  return Buffer.from(JSON.stringify({ s: row.start_at, i: row.id }), 'utf8').toString('base64url');
}

function paginateRows(rows, limit) {
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? encodeCursor(page[page.length - 1]) : null;
  return {
    page,
    pagination: {
      limit,
      hasMore: Boolean(nextCursor),
      nextCursor,
    },
  };
}

function localAssignment(row, viewer) {
  const data = { ...row, checklist: JSON.parse(row.checklist_json || '[]') };
  delete data.checklist_json;
  return serializeAssignment(data, viewer);
}
function localStaff(actor, orgId) {
  return Boolean(orgId && actor.membership?.org_id === orgId && ['owner', 'admin', 'coordinator'].includes(actor.membership.role));
}

async function handleLocal(req, res, actor) {
  const db = actor.db;
  const url = new URL(req.url, 'http://localhost');
  const id = req.query?.id || url.searchParams.get('id');

  if (req.method === 'GET' && !id) {
    const rawKey = req.headers?.['idempotency-key'];
    if (typeof rawKey === 'string' && /^[A-Za-z0-9._:-]{1,128}$/.test(rawKey)) {
      const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
      const prior = db.prepare('SELECT payload_hash, original_json FROM assignment_create_keys WHERE actor_id = ? AND key_hash = ?')
        .get(actor.user.id, keyHash);
      if (prior) {
        if (!prior.original_json) return sendJson(res, 410, { error: 'Assignment previously created with this key was deleted.' });
        return sendJson(res, 200, { data: JSON.parse(prior.original_json), recovered: true });
      }
    }
  }

  if (req.method === 'GET' && !id) {
    const { limit, cursor } = parseListOptions(req, url, { requireUuidCursor: false });
    const scope = req.query?.scope || url.searchParams.get('scope');
    const orgView = scope === 'org' && localStaff(actor, actor.membership?.org_id);
    const rows = orgView
      ? (cursor
          ? db.prepare(
              `SELECT ${LOCAL_ASSIGNMENT_LIST_COLUMNS} FROM assignments
               WHERE org_id = ? AND (start_at > ? OR (start_at = ? AND id > ?))
               ORDER BY start_at ASC, id ASC LIMIT ?`
            ).all(actor.membership.org_id, cursor.s, cursor.s, cursor.i, limit + 1)
          : db.prepare(
              `SELECT ${LOCAL_ASSIGNMENT_LIST_COLUMNS} FROM assignments
               WHERE org_id = ?
               ORDER BY start_at ASC, id ASC LIMIT ?`
            ).all(actor.membership.org_id, limit + 1))
      : (cursor
          ? (actor.membership?.org_id
              ? db.prepare(
                  `SELECT ${LOCAL_ASSIGNMENT_LIST_COLUMNS} FROM assignments
                   WHERE owner_id = ? AND (org_id IS NULL OR org_id = ?) AND (start_at > ? OR (start_at = ? AND id > ?))
                   ORDER BY start_at ASC, id ASC LIMIT ?`
                ).all(actor.user.id, actor.membership.org_id, cursor.s, cursor.s, cursor.i, limit + 1)
              : db.prepare(
                  `SELECT ${LOCAL_ASSIGNMENT_LIST_COLUMNS} FROM assignments
                   WHERE owner_id = ? AND org_id IS NULL AND (start_at > ? OR (start_at = ? AND id > ?))
                   ORDER BY start_at ASC, id ASC LIMIT ?`
                ).all(actor.user.id, cursor.s, cursor.s, cursor.i, limit + 1))
          : (actor.membership?.org_id
              ? db.prepare(
                  `SELECT ${LOCAL_ASSIGNMENT_LIST_COLUMNS} FROM assignments
                   WHERE owner_id = ? AND (org_id IS NULL OR org_id = ?)
                   ORDER BY start_at ASC, id ASC LIMIT ?`
                ).all(actor.user.id, actor.membership.org_id, limit + 1)
              : db.prepare(
                  `SELECT ${LOCAL_ASSIGNMENT_LIST_COLUMNS} FROM assignments
                   WHERE owner_id = ? AND org_id IS NULL
                   ORDER BY start_at ASC, id ASC LIMIT ?`
                ).all(actor.user.id, limit + 1)));
    const { page, pagination } = paginateRows(rows, limit);
    return sendJson(res, 200, { data: page.map((row) => localAssignment(row, actor.user.id)), pagination });
  }

  if (req.method === 'POST') {
    enforceLocalRateLimit(db, `assignments:user:${actor.user.id}`, { maxRequests: 60, windowMs: 900_000 });
    const body = await readJsonBody(req);
    const parsed = assignmentCreateSchema.safeParse(body);
    if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0].message });
    const d = parsed.data;
    if (d.assignee_user_id && !d.org_id) return sendJson(res, 400, { error: 'Organization is required for an assignee.' });
    const key = creationKey(req, d);
    const ref = `VR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const newId = crypto.randomUUID();
    const now = new Date().toISOString();
    let created;
    db.exec('BEGIN IMMEDIATE');
    try {
      let ownerId = actor.user.id;
      if (d.org_id) {
        const membership = db.prepare("SELECT role FROM memberships WHERE user_id = ? AND org_id = ? AND status = 'active'").get(actor.user.id, d.org_id);
        if (!membership) { db.exec('ROLLBACK'); return sendJson(res, 404, { error: 'Organization not found.' }); }
        if (!['owner','admin','coordinator'].includes(membership.role)) { db.exec('ROLLBACK'); return sendJson(res, 403, { error: 'You do not have permission for this action.' }); }
        ownerId = d.assignee_user_id || actor.user.id;
        if (!db.prepare("SELECT 1 FROM memberships WHERE user_id = ? AND org_id = ? AND status = 'active'").get(ownerId, d.org_id)) { db.exec('ROLLBACK'); return sendJson(res, 404, { error: 'Member not found in this organization.' }); }
      }
      const offered = ownerId !== actor.user.id;
      if (key) {
        const prior = db.prepare('SELECT payload_hash, original_json FROM assignment_create_keys WHERE actor_id = ? AND key_hash = ?').get(actor.user.id, key.key);
        if (prior) {
          db.exec('COMMIT');
          if (prior.payload_hash !== key.payload) return sendJson(res, 409, { error: 'Idempotency key already used with different input.' });
          if (!prior.original_json) return sendJson(res, 410, { error: 'Assignment previously created with this key was deleted.' });
          return sendJson(res, 201, { data: JSON.parse(prior.original_json) });
        }
      }
      db.prepare(
      `INSERT INTO assignments (id, ref, owner_id, org_id, start_at, duration_minutes, time_zone, language_pair, modality, category, status, offer_state, checklist_json, personal_note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      newId,
      ref,
      ownerId,
      d.org_id || null,
      d.start_at,
      d.duration_minutes,
      d.time_zone,
      d.language_pair,
      d.modality,
      d.category,
      offered ? 'offered' : 'scheduled',
      offered ? 'pending' : null,
      JSON.stringify(d.checklist),
      d.personal_note,
      now,
      now
    );
      const eventType = offered ? 'offer_created' : 'created';
      db.prepare('INSERT INTO assignment_events (assignment_id,actor_id,type,created_at) VALUES (?,?,?,?)').run(newId, actor.user.id, eventType, now);
      writeLocalAudit(db, { actorId: actor.user.id, area: 'assignments', type: eventType, objectRef: ref, result: 'ok' });
      const row = db.prepare('SELECT * FROM assignments WHERE id = ?').get(newId);
      created = localAssignment(row, actor.user.id);
      if (key) db.prepare('INSERT INTO assignment_create_keys (actor_id,key_hash,payload_hash,assignment_id,original_json) VALUES (?,?,?,?,?)').run(actor.user.id, key.key, key.payload, newId, JSON.stringify(created));
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    return sendJson(res, 201, { data: created });
  }

  if (req.method === 'GET' && id) {
    const row = db.prepare('SELECT * FROM assignments WHERE id = ?').get(id);
    if (!row || (row.owner_id !== actor.user.id && !localStaff(actor, row.org_id))) return sendJson(res, 404, { error: 'Assignment not found.' });
    const checks = localReadinessChecks(db, row.owner_id, row.id, row.start_at);
    const events = db
      .prepare('SELECT * FROM assignment_events WHERE assignment_id = ? ORDER BY id ASC')
      .all(id);
    const checklist = JSON.parse(row.checklist_json || '[]');
    const readiness = computeReadiness({
      checklist,
      deviceChecks: checks,
      assignmentId: row.id,
      startAt: row.start_at,
    });
    return sendJson(res, 200, { data: localAssignment(row, actor.user.id), events, readiness });
  }

  if (req.method === 'PATCH' && id) {
    const row = db.prepare('SELECT * FROM assignments WHERE id = ?').get(id);
    if (!row || (row.owner_id !== actor.user.id && !localStaff(actor, row.org_id))) return sendJson(res, 404, { error: 'Assignment not found.' });
    if (row.owner_id !== actor.user.id) return sendJson(res, 403, { error: 'Only the assigned interpreter can update this stage.' });
    const body = await readJsonBody(req);
    const parsed = assignmentPatchSchema.safeParse(body);
    if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0].message });
    const d = parsed.data;
    const rule = TRANSITIONS[d.action];
    if (d.expected_updated_at !== row.updated_at) {
      return sendJson(res, 409, { error: 'Assignment changed. Refresh and try again.' });
    }
    if (!rule.from.includes(row.status)) {
      return sendJson(res, 409, { error: `Cannot ${d.action.replace('_', ' ')} while status is "${row.status}".` });
    }
    let startOverride = null;
    if (d.action === 'start_session') {
      const startReadiness = readinessForStart(db, actor, row, row.start_at);
      if (!startReadiness.ready) {
        if (!d.start_override_reason) {
          return sendJson(res, 409, { error: 'Assignment is not ready. Complete preparation and provide an authorized override reason to start.' });
        }
        if (!isAuthorizedStartOverride(actor, row)) {
          return sendJson(res, 403, { error: 'You are not authorized to override assignment readiness.' });
        }
        startOverride = d.start_override_reason;
      }
    }
    if (d.action === 'close_out' && !d.exception_category) {
      return sendJson(res, 400, { error: 'Close-out requires an exception category.' });
    }
    if (d.action === 'reschedule' && !d.start_at && !d.duration_minutes) {
      return sendJson(res, 400, { error: 'Provide a new start or duration.' });
    }
    const now = nextUpdatedAt(row.updated_at);
    const nextChecklist = d.checklist !== undefined ? JSON.stringify(d.checklist) : row.checklist_json;
    const nextNote = d.personal_note !== undefined ? d.personal_note : row.personal_note;
    const nextStart = d.action === 'reschedule' && d.start_at ? d.start_at : row.start_at;
    const nextDuration = d.action === 'reschedule' && d.duration_minutes ? d.duration_minutes : row.duration_minutes;
    const nextException = d.action === 'close_out' ? d.exception_category : row.exception_category;
    const nextStarted = d.action === 'start_session' ? now : row.started_at;
    const nextEnded = d.action === 'close_out' ? now : row.ended_at;
    const nextAck = d.action === 'acknowledge_briefing' ? now : row.briefing_acknowledged_at;
    if (row.org_id && d.action === 'start_session' && String(row.briefing || '').trim()) {
      const ruleRow = db.prepare('SELECT require_briefing_ack FROM org_governance_rules WHERE org_id = ?').get(row.org_id);
      if ((ruleRow ? Boolean(ruleRow.require_briefing_ack) : true) && !nextAck) {
        return sendJson(res, 409, { error: 'Please acknowledge the briefing before starting this session.' });
      }
    }
    let nextStatus = rule.to || row.status;
    const checks = localReadinessChecks(db, actor.user.id, row.id, nextStart);
    if (d.action === 'mark_ready' || (d.action === 'update_preparation' && row.status === 'ready')) {
      // Parity with hosted mode: ready only when every checklist item is done
      // AND a passing device check counts for this assignment / start window.
      // Previously local mode marked anything ready, so readiness ratios lied.
      const readiness = computeReadiness({
        checklist: JSON.parse(nextChecklist || '[]'),
        deviceChecks: checks,
        assignmentId: row.id,
        startAt: nextStart,
      });
      nextStatus = readiness.ready ? 'ready' : 'preparation_required';
    }
    let change;
    db.exec('BEGIN IMMEDIATE');
    try {
      change = db.prepare(
      `UPDATE assignments
       SET status = ?, start_at = ?, duration_minutes = ?, exception_category = ?, started_at = ?, ended_at = ?, briefing_acknowledged_at = ?, checklist_json = ?, personal_note = ?, updated_at = ?, offer_state = ?
       WHERE id = ? AND owner_id = ? AND updated_at = ?`
    ).run(nextStatus, nextStart, nextDuration, nextException, nextStarted, nextEnded, nextAck, nextChecklist, nextNote, now, rule.offerState || row.offer_state, id, actor.user.id, row.updated_at);
      if (change.changes) {
        db.prepare('INSERT INTO assignment_events (assignment_id,actor_id,type,created_at) VALUES (?,?,?,?)').run(id, actor.user.id, rule.event, now);
        writeLocalAudit(db, { actorId: actor.user.id, area: 'assignments', type: rule.event, objectRef: row.ref, result: 'ok' });
        if (startOverride) {
          writeLocalAudit(db, {
            actorId: actor.user.id,
            orgId: row.org_id || null,
            area: 'assignments',
            type: 'readiness_override',
            objectRef: row.ref,
            result: 'ok',
            metadata: { reason: startOverride, readiness: 'not_ready' },
          });
        }
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    if (!change.changes) return sendJson(res, 409, { error: 'Assignment changed. Refresh and try again.' });
    const updated = db.prepare('SELECT * FROM assignments WHERE id = ?').get(id);
    const checklist = JSON.parse(updated.checklist_json || '[]');
    const readiness = computeReadiness({
      checklist,
      deviceChecks: checks,
      assignmentId: updated.id,
      startAt: updated.start_at,
    });
    return sendJson(res, 200, { data: localAssignment(updated, actor.user.id), readiness });
  }

  if (req.method === 'DELETE' && id) {
    const row = db.prepare('SELECT * FROM assignments WHERE id = ?').get(id);
    if (!row || (row.owner_id !== actor.user.id && !localStaff(actor, row.org_id))) return sendJson(res, 404, { error: 'Assignment not found.' });
    if (row.owner_id !== actor.user.id) return sendJson(res, 403, { error: 'Only the assigned interpreter can delete this assignment.' });
    const body = await readJsonBody(req);
    if (!body || typeof body !== 'object' || typeof body.expected_updated_at !== 'string' || !body.expected_updated_at || body.expected_updated_at.length > 80) return sendJson(res, 400, { error: 'Assignment version is required.' });
    db.exec('BEGIN IMMEDIATE');
    try {
      const change = db.prepare('DELETE FROM assignments WHERE id = ? AND owner_id = ? AND updated_at = ?').run(id, actor.user.id, body.expected_updated_at);
      if (!change.changes) { db.exec('ROLLBACK'); return sendJson(res, 409, { error: 'Assignment changed. Refresh and try again.' }); }
      writeLocalAudit(db, { actorId: actor.user.id, area: 'assignments', type: 'deleted', objectRef: row.ref, result: 'ok' });
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 405, { error: 'Method not allowed.' });
}

export default async function handler(req, res) {
  try {
    if (!['GET','HEAD','OPTIONS'].includes(String(req.method||'GET').toUpperCase())) enforceSameOrigin(req);
    const actor = await resolveActor(req, res);
    if (actor?.mode === 'local') {
      return await handleLocal(req, res, actor);
    }
    if (!actor && getLocalDb()) {
      return sendJson(res, 401, { error: 'Sign in required.' });
    }

    const ctx = await authenticateRequest(req, res, actor);
    const url = new URL(req.url, 'http://localhost');
    const id = req.query?.id || url.searchParams.get('id');

    if (req.method === 'GET' && !id) {
      const rawKey = req.headers?.['idempotency-key'];
      if (typeof rawKey === 'string' && /^[A-Za-z0-9._:-]{1,128}$/.test(rawKey)) {
        const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
        const { data, error } = await ctx.supabase
          .from('assignment_create_keys')
          .select('payload_hash, original_json')
          .eq('actor_id', ctx.userId)
          .eq('key_hash', keyHash)
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (data) {
          if (!data.original_json) return sendJson(res, 410, { error: 'Assignment previously created with this key was deleted.' });
          return sendJson(res, 200, { data: serializeAssignment(data.original_json, ctx.userId), recovered: true });
        }
      }
    }

    if (req.method === 'GET' && !id) {
      const { limit, cursor } = parseListOptions(req, url, { requireUuidCursor: true });
      const scope = req.query?.scope || url.searchParams.get('scope');
      let query = ctx.supabase
        .from('assignments')
        .select(HOSTED_ASSIGNMENT_LIST_COLUMNS)
        .order('start_at', { ascending: true })
        .order('id', { ascending: true })
        .limit(limit + 1);
      if (scope === 'org' && ctx.membership && ['owner', 'admin', 'coordinator'].includes(ctx.membership.role)) {
        query = query.eq('org_id', ctx.membership.org_id);
      } else {
        query = query.eq('owner_id', ctx.userId);
        if (ctx.membership?.org_id) {
          query = query.or(`org_id.is.null,org_id.eq.${ctx.membership.org_id}`);
        } else {
          query = query.is('org_id', null);
        }
      }
      if (cursor) {
        const iso = new Date(cursor.s).toISOString();
        query = query.or(`start_at.gt.${iso},and(start_at.eq.${iso},id.gt.${cursor.i})`);
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      const { page, pagination } = paginateRows(data || [], limit);
      return sendJson(res, 200, { data: page.map((row) => serializeAssignment(row, ctx.userId)), pagination });
    }

    if (req.method === 'POST') {
      await enforceRateLimit(ctx.supabase, `assignments:user:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
      const body = await readJsonBody(req);
      const parsed = assignmentCreateSchema.safeParse(body);
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0].message });
      const d = parsed.data;
      if (d.assignee_user_id && !d.org_id) {
        return sendJson(res, 400, { error: 'Organization is required for an assignee.' });
      }
      const key = creationKey(req, d);

      let ownerId = ctx.userId;

      if (d.org_id) {
        if (!ctx.membership || ctx.membership.org_id !== d.org_id) {
          return sendJson(res, 404, { error: 'Organization not found.' });
        }
        requireCapability(ctx, 'org.offers.create');
        if (d.assignee_user_id && d.assignee_user_id !== ctx.userId) {
          const { data: target, error: targetError } = await ctx.supabase
            .from('memberships')
            .select('user_id')
            .eq('org_id', d.org_id)
            .eq('user_id', d.assignee_user_id)
            .eq('status', 'active')
            .maybeSingle();
          if (targetError) throw new Error(targetError.message);
          if (!target) return sendJson(res, 404, { error: 'Member not found in this organization.' });
          ownerId = d.assignee_user_id;
        }
      }

      const ref = `VR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

      const record = {
          ref, owner_id: ownerId, org_id: d.org_id || null, start_at: d.start_at,
          duration_minutes: d.duration_minutes, time_zone: d.time_zone,
          language_pair: d.language_pair, modality: d.modality, category: d.category,
          checklist: d.checklist, personal_note: d.personal_note,
      };
      const { data: result, error } = await ctx.supabase.rpc(key ? 'create_assignment_idempotent' : 'create_assignment_with_event', key
        ? { p_actor: ctx.userId, p_record: record, p_key_hash: key.key, p_payload_hash: key.payload }
        : { p_actor: ctx.userId, p_record: record });
      if (error) throw new Error(error.message);
      if (result?.code === 'conflict') return sendJson(res, 409, { error: 'Idempotency key already used with different input.' });
      if (result?.code === 'deleted') return sendJson(res, 410, { error: 'Assignment previously created with this key was deleted.' });
      if (result?.code === 'unverified_interpreter') return sendJson(res, 409, { error: 'Verified interpreters only rule is active. Verify this interpreter first.' });
      if (result?.code === 'not_found') return sendJson(res, 404, { error: 'Member or organization not found.' });
      if (!result?.ok || !result.assignment) throw new Error('Invalid assignment creation response.');
      const created = result.assignment;

      return sendJson(res, 201, { data: serializeAssignment(created, ctx.userId) });
    }

    if (!id) return sendJson(res, 400, { error: 'Assignment ID is required.' });
    if (!isUuid(id)) return sendJson(res, 400, { error: 'Invalid assignment ID.' });

    const { data: assignment, error: assignmentError } = await ctx.supabase.from('assignments').select('*').eq('id', id).maybeSingle();
    if (assignmentError) throw new Error(assignmentError.message);
    if (!assignment) return sendJson(res, 404, { error: 'Assignment not found.' });

    const isOwner = assignment.owner_id === ctx.userId && (!assignment.org_id || ctx.membership?.org_id === assignment.org_id);
    const isOrgStaff = Boolean(
      assignment.org_id &&
        ctx.membership?.org_id === assignment.org_id &&
        ['owner', 'admin', 'coordinator'].includes(ctx.membership.role)
    );
    if (!isOwner && !isOrgStaff) return sendJson(res, 404, { error: 'Assignment not found.' });

    if (req.method === 'GET') {
      const [eventsResult, checks] = await Promise.all([
        ctx.supabase.from('assignment_events').select('*').eq('assignment_id', id).order('created_at', { ascending: true }),
        hostedReadinessChecks(ctx.supabase, assignment.owner_id, id, assignment.start_at),
      ]);
      if (eventsResult.error) throw new Error(eventsResult.error.message);
      const events = eventsResult.data;
      const readiness = computeReadiness({
        checklist: assignment.checklist,
        deviceChecks: checks || [],
        assignmentId: assignment.id,
        startAt: assignment.start_at,
      });
      return sendJson(res, 200, { data: serializeAssignment(assignment, ctx.userId), events: events || [], readiness });
    }

    if (req.method === 'DELETE') {
      await enforceRateLimit(ctx.supabase, `assignments:del:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
      if (!isOwner) return sendJson(res, 403, { error: 'Only the assigned interpreter can delete this assignment.' });
      const body = await readJsonBody(req);
      if (!body || typeof body !== 'object' || typeof body.expected_updated_at !== 'string' || !body.expected_updated_at || body.expected_updated_at.length > 80) return sendJson(res, 400, { error: 'Assignment version is required.' });
      const expectedMs = Date.parse(body.expected_updated_at);
      const actualMs = Date.parse(assignment.updated_at);
      if (!Number.isFinite(expectedMs) || !Number.isFinite(actualMs) || Math.trunc(expectedMs) !== Math.trunc(actualMs)) {
        return sendJson(res, 409, { error: 'Assignment changed. Refresh and try again.' });
      }
      const { data: result, error } = await ctx.supabase.rpc('delete_assignment_with_audit', {
        p_id: id, p_actor: ctx.userId, p_expected_updated_at: assignment.updated_at,
      });
      if (error) throw new Error(error.message);
      if (result?.code === 'conflict') return sendJson(res, 409, { error: 'Assignment changed. Refresh and try again.' });
      if (result?.code === 'briefing_ack_required') return sendJson(res, 409, { error: 'Please acknowledge the briefing before starting this session.' });
      if (result?.code === 'not_found') return sendJson(res, 404, { error: 'Assignment not found.' });
      if (result?.code === 'not_found') return sendJson(res, 404, { error: 'Assignment not found.' });
      if (!result?.ok) throw new Error('Invalid assignment deletion response.');
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'PATCH') {
      await enforceRateLimit(ctx.supabase, `assignments:patch:${ctx.userId}`, { maxRequests: 120, windowMs: 900_000 });
      if (!isOwner) return sendJson(res, 403, { error: 'Only the assigned interpreter can update this stage.' });

      const body = await readJsonBody(req);
      const parsed = assignmentPatchSchema.safeParse(body);
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0].message });
      const d = parsed.data;
      const rule = TRANSITIONS[d.action];

      if (!Number.isFinite(Date.parse(d.expected_updated_at)) || !Number.isFinite(Date.parse(assignment.updated_at)) ||
          Math.trunc(Date.parse(d.expected_updated_at)) !== Math.trunc(Date.parse(assignment.updated_at))) {
        return sendJson(res, 409, { error: 'Assignment changed. Refresh and try again.' });
      }
      if (!rule.from.includes(assignment.status)) {
        return sendJson(res, 409, { error: `Cannot ${d.action.replace('_', ' ')} while status is "${assignment.status}".` });
      }

      const patch = { updated_at: nextUpdatedAt(assignment.updated_at) };
      if (rule.to) patch.status = rule.to;
      if (rule.offerState) patch.offer_state = rule.offerState;
      if (d.action === 'acknowledge_briefing') patch.briefing_acknowledged_at = new Date().toISOString();
      if (d.action === 'start_session') patch.started_at = new Date().toISOString();
      if (d.action === 'close_out') {
        if (!d.exception_category) return sendJson(res, 400, { error: 'Close-out requires an exception category.' });
        patch.exception_category = d.exception_category;
        patch.ended_at = new Date().toISOString();
      }
      if (d.action === 'reschedule') {
        if (!d.start_at && !d.duration_minutes) return sendJson(res, 400, { error: 'Provide a new start or duration.' });
        if (d.start_at) patch.start_at = d.start_at;
        if (d.duration_minutes) patch.duration_minutes = d.duration_minutes;
      }
      if (d.checklist !== undefined) patch.checklist = d.checklist;
      if (d.personal_note !== undefined) patch.personal_note = d.personal_note;

      const checks = await hostedReadinessChecks(ctx.supabase, assignment.owner_id, id, patch.start_at || assignment.start_at);
      let startOverride = null;
      if (d.action === 'start_session') {
        const startReadiness = computeReadiness({
          checklist: assignment.checklist,
          deviceChecks: checks || [],
          assignmentId: id,
          startAt: assignment.start_at,
        });
        if (!startReadiness.ready) {
          if (!d.start_override_reason) {
            return sendJson(res, 409, { error: 'Assignment is not ready. Complete preparation and provide an authorized override reason to start.' });
          }
          if (!isAuthorizedHostedStartOverride(ctx, assignment)) {
            return sendJson(res, 403, { error: 'You are not authorized to override assignment readiness.' });
          }
          startOverride = d.start_override_reason;
        }
      }
      if (d.action === 'mark_ready' || (d.action === 'update_preparation' && assignment.status === 'ready')) {
        const readiness = computeReadiness({
          checklist: patch.checklist ?? assignment.checklist,
          deviceChecks: checks || [],
          assignmentId: id,
          startAt: assignment.start_at,
        });
        patch.status = readiness.ready ? 'ready' : 'preparation_required';
      }

      const { data: result, error } = await ctx.supabase.rpc('apply_assignment_transition', {
        p_id: id, p_owner_id: ctx.userId, p_expected_updated_at: assignment.updated_at,
        p_patch: patch, p_event_type: rule.event,
        p_metadata: startOverride
          ? { exception_category: d.exception_category || null, readiness_override_reason: startOverride }
          : (d.exception_category ? { exception_category: d.exception_category } : {}),
      });
      if (error) throw new Error(error.message);
      if (result?.code === 'conflict') return sendJson(res, 409, { error: 'Assignment changed. Refresh and try again.' });
      if (result?.code === 'readiness_required') return sendJson(res, 409, { error: 'Assignment is not ready. Complete preparation and provide an authorized override reason to start.' });
      if (result?.code === 'override_forbidden') return sendJson(res, 403, { error: 'You are not authorized to override assignment readiness.' });
      if (result?.code === 'briefing_ack_required') return sendJson(res, 409, { error: 'Please acknowledge the briefing before starting this session.' });
      if (result?.code === 'not_found') return sendJson(res, 404, { error: 'Assignment not found.' });
      if (!result?.ok || !result.assignment) throw new Error('Invalid assignment transition response.');
      const updated = result.assignment;

      const readiness = computeReadiness({
        checklist: (updated && updated.checklist) || [],
        deviceChecks: checks || [],
        assignmentId: id,
        startAt: (updated && updated.start_at) || assignment.start_at,
      });
      return sendJson(res, 200, { data: serializeAssignment(updated, ctx.userId), readiness });
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (err) {
    if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
    logApiError('assignments', req, err);
    return sendJson(res, 500, { error: 'Unable to process assignment request.' });
  }
}
