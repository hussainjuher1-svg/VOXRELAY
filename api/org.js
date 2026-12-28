import crypto from 'node:crypto';
import { z } from 'zod';
import { enforceSameOrigin, resolveActor } from './_lib/auth-session.js';
import { can, HttpError, requireCapability, serializeAssignment } from './_lib/authz.js';
import {
  enforceLocalRateLimit,
  enforceRateLimit,
  getCanonicalOrigin,
  isUuid,
  logApiError,
  readJsonBody,
  sendJson,
} from './_lib/core.js';
import { sendTransactionalEmail } from './_lib/email.js';
import { buildInviteEmail } from './_lib/email-templates.js';
import { getLocalDb, hashSecret, writeLocalAudit } from './_lib/local-db.js';
import { authenticateRequest } from './_lib/supabase.js';
import { emailAddressSchema, hasPotentialIdentifier, isoDateTimeSchema, maxCodePoints, safeMeta } from './_lib/validate.js';

const DEFAULT_RULES = Object.freeze({
  version: 0,
  ai_note_taker: false,
  recording_allowed: false,
  require_briefing_ack: true,
  identifier_check: true,
  verified_only: true,
});

const orgAssignmentCreateSchema = z.object({
  language_pair: maxCodePoints(64, 'Language pair').trim().min(1, 'Language pair is required.'),
  roster_id: z.string().trim().min(1).max(80).nullable().optional(),
  owner_id: z.string().trim().min(1).max(80).nullable().optional(),
  start_at: isoDateTimeSchema,
  duration_minutes: z.coerce.number().int().positive().max(24 * 60).default(60),
  time_zone: z.string().trim().min(1).max(64).default('UTC'),
  modality: z.enum(['video_remote', 'over_the_phone', 'onsite', 'scheduled', 'relay']).default('video_remote'),
  category: maxCodePoints(64, 'Category').trim().optional().default(''),
  briefing: maxCodePoints(2000, 'Briefing').trim().optional().default(''),
});

const orgAssignmentPatchSchema = z.object({
  id: z.string().trim().min(1).max(80),
  expected_updated_at: isoDateTimeSchema,
  briefing: maxCodePoints(2000, 'Briefing').trim().optional(),
});

const rosterCreateSchema = z.object({
  display_name: maxCodePoints(120, 'Name').trim().min(1, 'Interpreter name is required.'),
  email: emailAddressSchema.transform((v) => v.toLowerCase()).optional(),
  language_pairs: z
    .union([
      z.array(maxCodePoints(40, 'Language').trim().min(1)).max(12),
      maxCodePoints(240, 'Language pairs'),
    ])
    .default([]),
  credentials_status: z.enum(['verified', 'pending', 'unverified']).optional(),
  availability_status: z.enum(['available', 'on_assignment', 'off_today']).optional().default('available'),
});

const rosterPatchSchema = z.object({
  id: z.string().trim().min(1).max(80),
  display_name: maxCodePoints(120, 'Name').trim().min(1).optional(),
  language_pairs: z
    .union([
      z.array(maxCodePoints(40, 'Language').trim().min(1)).max(12),
      maxCodePoints(240, 'Language pairs'),
    ])
    .optional(),
  availability_status: z.enum(['available', 'on_assignment', 'off_today']).optional(),
  credentials_status: z.enum(['verified', 'pending', 'unverified']).optional(),
  status: z.enum(['active', 'invited', 'archived']).optional(),
});

const availabilitySlotSchema = z.object({
  roster_id: z.string().trim().min(1).max(80),
  day_of_week: z.coerce.number().int().min(1).max(7),
  status: z.enum(['available', 'off', 'gap']),
  window_label: maxCodePoints(40, 'Hours window').trim().optional().default(''),
});

const rulesPatchSchema = z
  .object({
    ai_note_taker: z.boolean().optional(),
    recording_allowed: z.boolean().optional(),
    require_briefing_ack: z.boolean().optional(),
    identifier_check: z.boolean().optional(),
    verified_only: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one governance rule to update.',
  });

const teamInviteSchema = z.object({
  email: emailAddressSchema.transform((v) => v.toLowerCase()),
  role: z.enum(['admin', 'coordinator', 'interpreter']).default('coordinator'),
});

const teamRoleSchema = z.object({
  membership_id: z.string().trim().min(1).max(80),
  role: z.enum(['admin', 'coordinator', 'interpreter']),
});

function normalizeLanguagePairs(raw) {
  const list = Array.isArray(raw)
    ? raw
    : String(raw || '')
        .split(/[,/↔→]+/)
        .map((s) => s.trim())
        .filter(Boolean);
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const clean = item.slice(0, 40);
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
    if (out.length >= 12) break;
  }
  return out;
}

function deriveInitials(name, email = '') {
  const source = String(name || email.split('@')[0] || 'VR').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

function primaryLanguageFromPair(pair) {
  const parts = String(pair || '')
    .split(/[↔→\-/,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const nonEnglish = parts.find((p) => p.toLowerCase() !== 'english' && p.toLowerCase() !== 'en');
  return nonEnglish || parts[0] || '';
}

function computeCoverage(assignments, roster, availability) {
  const activeRoster = roster.filter((r) => r.status !== 'archived');
  const now = Date.now();
  const weekAhead = now + 7 * 86_400_000;
  const demandByLang = new Map();
  for (const a of assignments) {
    if (a.status === 'cancelled' || a.status === 'completed') continue;
    const t = Date.parse(a.start_at || '');
    if (!Number.isFinite(t) || t < now - 86_400_000 || t > weekAhead) continue;
    const lang = primaryLanguageFromPair(a.language_pair);
    if (!lang) continue;
    const key = lang.toLowerCase();
    const cur = demandByLang.get(key) || { language: lang, needed: 0, available: 0 };
    cur.needed += 1;
    demandByLang.set(key, cur);
  }

  const slotStatusByRoster = new Map();
  for (const s of availability) {
    if (s.status === 'available') {
      slotStatusByRoster.set(s.roster_id, (slotStatusByRoster.get(s.roster_id) || 0) + 1);
    }
  }

  for (const r of activeRoster) {
    const langs = normalizeLanguagePairs(r.language_pairs);
    const hasFreeSlot = slotStatusByRoster.has(r.id) || r.availability_status === 'available';
    for (const lang of langs) {
      if (lang.toLowerCase() === 'english' || lang.toLowerCase() === 'en') continue;
      const key = lang.toLowerCase();
      const cur = demandByLang.get(key) || { language: lang, needed: 0, available: 0 };
      if (hasFreeSlot) cur.available += 1;
      demandByLang.set(key, cur);
    }
  }

  return [...demandByLang.values()]
    .sort((a, b) => (b.needed - b.available) - (a.needed - a.available) || b.needed - a.needed)
    .slice(0, 6);
}

const DAY_NAMES = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function computeAttention(assignments, roster, availability, invitations) {
  const items = [];
  const rosterById = new Map(roster.map((r) => [r.id, r]));

  for (const a of assignments) {
    if (a.status === 'cancelled' || a.status === 'completed') continue;
    if (!String(a.briefing || '').trim() || a.status === 'preparation_required') {
      const who = a.roster_id ? rosterById.get(a.roster_id)?.display_name : '';
      items.push({
        kind: 'missing_briefing',
        assignmentId: a.id,
        rosterId: a.roster_id || null,
        title: `${a.language_pair || a.ref} briefing needed`,
        detail: who ? `${who} cannot confirm until you send one.` : `Add briefing details for ${a.ref}.`,
      });
      if (items.length >= 3) break;
    }
  }

  for (const s of availability) {
    if (s.status !== 'gap') continue;
    const who = rosterById.get(s.roster_id);
    if (!who) continue;
    items.push({
      kind: 'availability_gap',
      day: DAY_NAMES[s.day_of_week] || 'Upcoming day',
      title: `${who.display_name} marked a gap on ${DAY_NAMES[s.day_of_week] || 'day ' + s.day_of_week}`,
      detail: 'Open availability to adjust shift coverage.',
    });
    if (items.length >= 5) break;
  }

  const pendingInvites = invitations.filter((inv) => inv.status === 'pending');
  if (pendingInvites.length > 0) {
    items.push({
      kind: 'pending_invite',
      count: pendingInvites.length,
      title: pendingInvites.length === 1 ? 'One team invite is waiting' : `${pendingInvites.length} team invites are waiting`,
      detail: pendingInvites.length === 1
        ? `${pendingInvites[0].email} has not accepted yet.`
        : 'Review pending invitations in Team.',
    });
  }

  return items.slice(0, 5);
}

function normalizeRules(row) {
  if (!row) return { ...DEFAULT_RULES };
  return {
    version: Number(row.version || 0),
    ai_note_taker: Boolean(row.ai_note_taker),
    recording_allowed: Boolean(row.recording_allowed),
    require_briefing_ack: row.require_briefing_ack === undefined ? true : Boolean(row.require_briefing_ack),
    identifier_check: row.identifier_check === undefined ? true : Boolean(row.identifier_check),
    verified_only: row.verified_only === undefined ? true : Boolean(row.verified_only),
    updated_at: row.updated_at || null,
  };
}

function buildPermissions(role) {
  return {
    canCreateAssignments: can(role, 'org.offers.create'),
    canEditRules: can(role, 'org.policy.save'),
    canManageTeam: can(role, 'org.members.manage'),
    canViewAudit: can(role, 'org.audit.view'),
  };
}

function nextUpdatedAt(previous) {
  const prevMs = Date.parse(previous || '');
  return new Date(Math.max(Date.now(), Number.isFinite(prevMs) ? prevMs + 1 : 0)).toISOString();
}

function parseMeta(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function handleLocalOrg(req, res, actor, resource) {
  const db = actor.db;
  const orgId = actor.membership?.org_id;
  if (!orgId) return sendJson(res, 404, { error: 'No active organization membership is linked to this account.' });
  const role = actor.membership.role;
  const ctx = { userId: actor.user.id, email: actor.user.email, membership: actor.membership };
  const url = new URL(req.url, 'http://localhost');

  if (resource === 'workspace' && req.method === 'GET') {
    requireCapability(ctx, 'ops.org.view');
    const org = db.prepare('SELECT id, name, created_at FROM organizations WHERE id = ?').get(orgId);
    if (!org) return sendJson(res, 404, { error: 'Organization not found.' });
    const rawAssignments = db
      .prepare('SELECT * FROM assignments WHERE org_id = ? ORDER BY start_at ASC, id ASC LIMIT 200')
      .all(orgId);
    const assignments = rawAssignments.map((row) => {
      const copy = { ...row, checklist: parseMeta(row.checklist_json || '[]') };
      delete copy.checklist_json;
      return serializeAssignment(copy, ctx.userId);
    });
    const roster = db
      .prepare("SELECT * FROM org_roster_members WHERE org_id = ? AND status <> 'archived' ORDER BY created_at ASC")
      .all(orgId)
      .map((r) => ({
        ...r,
        email: can(role, 'org.members.manage') || r.user_id === ctx.userId ? r.email : '',
        language_pairs: normalizeLanguagePairs(parseMeta(r.language_pairs_json)),
      }));
    const availability = db
      .prepare('SELECT id, org_id, roster_id, day_of_week, status, window_label, updated_at FROM org_availability_slots WHERE org_id = ? ORDER BY day_of_week ASC')
      .all(orgId);
    const rulesRow = db.prepare('SELECT * FROM org_governance_rules WHERE org_id = ?').get(orgId);
    const rules = normalizeRules(rulesRow);
    const rawTeam = db
      .prepare(
        `SELECT m.id, m.org_id, m.user_id, m.role, m.status, m.created_at, u.full_name, u.email
         FROM memberships m JOIN local_users u ON u.id = m.user_id
         WHERE m.org_id = ? AND m.status = 'active' ORDER BY m.created_at ASC`
      )
      .all(orgId);
    const team = rawTeam.map((m) => ({
      id: m.id,
      user_id: m.user_id,
      display_name: m.full_name || m.email.split('@')[0] || 'Member',
      initials: deriveInitials(m.full_name, m.email),
      email: can(role, 'org.members.manage') || m.user_id === ctx.userId ? (m.email || '') : '',
      role: m.role,
      status: m.status,
      created_at: m.created_at,
    }));
    const invitations = can(role, 'org.members.manage')
      ? db
          .prepare("SELECT id, email, role, status, expires_at, created_at FROM invitations WHERE org_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 50")
          .all(orgId)
      : [];
    const audit = can(role, 'org.audit.view')
      ? db
          .prepare('SELECT id, actor_id, org_id, area, type, object_ref, result, policy_version, metadata_json, created_at FROM audit_events WHERE org_id = ? ORDER BY id DESC LIMIT 100')
          .all(orgId)
          .map((e) => ({ ...e, metadata: parseMeta(e.metadata_json) }))
      : [];
    return sendJson(res, 200, {
      org,
      viewer: { id: ctx.userId, email: ctx.email, full_name: actor.user.full_name || '', role },
      permissions: buildPermissions(role),
      assignments,
      roster,
      availability,
      rules,
      team,
      invitations,
      audit,
      coverage: computeCoverage(assignments, roster, availability),
      attention: computeAttention(assignments, roster, availability, invitations),
    });
  }

  if (resource === 'assignment' && req.method === 'POST') {
    requireCapability(ctx, 'org.offers.create');
    enforceLocalRateLimit(db, `org:assign:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
    const parsed = orgAssignmentCreateSchema.safeParse(await readJsonBody(req));
    if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid assignment.' });
    const d = parsed.data;
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const ref = `VR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    db.exec('BEGIN IMMEDIATE');
    let created;
    try {
      const rules = normalizeRules(db.prepare('SELECT * FROM org_governance_rules WHERE org_id = ?').get(orgId));
      let ownerId = d.owner_id || ctx.userId;
      let rosterId = d.roster_id || null;
      if (rosterId) {
        const r = db
          .prepare("SELECT * FROM org_roster_members WHERE id = ? AND org_id = ? AND status <> 'archived'")
          .get(rosterId, orgId);
        if (!r) { db.exec('ROLLBACK'); return sendJson(res, 404, { error: 'Interpreter not found in this organization.' }); }
        if (rules.verified_only && r.credentials_status !== 'verified') {
          db.exec('ROLLBACK');
          return sendJson(res, 409, { error: 'Verified interpreters only rule is active. Verify this interpreter first.' });
        }
        if (!d.owner_id && r.user_id) ownerId = r.user_id;
      }
      if (ownerId !== ctx.userId) {
        const mem = db.prepare("SELECT 1 FROM memberships WHERE org_id = ? AND user_id = ? AND status = 'active'").get(orgId, ownerId);
        if (!mem) { db.exec('ROLLBACK'); return sendJson(res, 404, { error: 'Member not found in this organization.' }); }
      }
      const status = !d.briefing.trim()
        ? 'preparation_required'
        : ownerId !== ctx.userId
          ? 'offered'
          : 'scheduled';
      const offerState = status === 'offered' ? 'pending' : null;
      db.prepare(
        `INSERT INTO assignments (id, ref, owner_id, org_id, roster_id, start_at, duration_minutes, time_zone, language_pair, modality, category, status, offer_state, briefing, checklist_json, personal_note, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', '', ?, ?)`
      ).run(id, ref, ownerId, orgId, rosterId, d.start_at, d.duration_minutes, d.time_zone, d.language_pair, d.modality, d.category, status, offerState, d.briefing, now, now);
      db.prepare('INSERT INTO assignment_events (assignment_id, actor_id, type, created_at) VALUES (?, ?, ?, ?)').run(
        id, ctx.userId, offerState === 'pending' ? 'offer_created' : 'created', now
      );
      writeLocalAudit(db, { actorId: ctx.userId, orgId, area: 'assignments', type: 'assignment_created', objectRef: ref, result: 'ok', metadata: safeMeta({ modality: d.modality, status }) });
      const row = db.prepare('SELECT * FROM assignments WHERE id = ?').get(id);
      created = serializeAssignment({ ...row, checklist: [] }, ctx.userId);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    return sendJson(res, 201, { data: created });
  }

  if (resource === 'assignment' && req.method === 'PATCH') {
    requireCapability(ctx, 'org.offers.create');
    const parsed = orgAssignmentPatchSchema.safeParse(await readJsonBody(req));
    if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid assignment update.' });
    const d = parsed.data;
    const row = db.prepare('SELECT * FROM assignments WHERE id = ? AND org_id = ?').get(d.id, orgId);
    if (!row) return sendJson(res, 404, { error: 'Assignment not found.' });
    if (['in_progress', 'completed', 'cancelled'].includes(row.status)) {
      return sendJson(res, 409, { error: 'Cannot edit briefing after a session has started, completed, or been cancelled.' });
    }
    if (Math.trunc(Date.parse(row.updated_at)) !== Math.trunc(Date.parse(d.expected_updated_at))) {
      return sendJson(res, 409, { error: 'Assignment changed. Refresh and try again.' });
    }
    const nextBriefing = d.briefing !== undefined ? d.briefing : (row.briefing || '');
    const nextStatus = row.status === 'preparation_required' && nextBriefing.trim()
      ? (row.owner_id !== ctx.userId ? 'offered' : 'scheduled')
      : row.status;
    const nextOffer = nextStatus === 'offered' && !row.offer_state ? 'pending' : row.offer_state;
    const nextAck = nextBriefing !== (row.briefing || '') ? null : row.briefing_acknowledged_at;
    const now = nextUpdatedAt(row.updated_at);
    const upd = db
      .prepare('UPDATE assignments SET briefing = ?, briefing_acknowledged_at = ?, status = ?, offer_state = ?, updated_at = ? WHERE id = ? AND org_id = ? AND updated_at = ?')
      .run(nextBriefing, nextAck, nextStatus, nextOffer, now, d.id, orgId, row.updated_at);
    if (!upd.changes) return sendJson(res, 409, { error: 'Assignment changed. Refresh and try again.' });
    writeLocalAudit(db, { actorId: ctx.userId, orgId, area: 'assignments', type: 'briefing_updated', objectRef: row.ref, result: 'ok', metadata: safeMeta({ status: nextStatus }) });
    const updated = db.prepare('SELECT * FROM assignments WHERE id = ?').get(d.id);
    return sendJson(res, 200, {
      data: serializeAssignment({ ...updated, checklist: parseMeta(updated.checklist_json || '[]') }, ctx.userId),
      identifierWarning: hasPotentialIdentifier(nextBriefing),
    });
  }

  if (resource === 'roster' && req.method === 'POST') {
    requireCapability(ctx, 'org.offers.create');
    enforceLocalRateLimit(db, `org:roster:${ctx.userId}`, { maxRequests: 30, windowMs: 900_000 });
    const parsed = rosterCreateSchema.safeParse(await readJsonBody(req));
    if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid interpreter details.' });
    const d = parsed.data;
    const email = d.email || '';
    if (email && !can(role, 'org.members.manage')) {
      return sendJson(res, 403, { error: 'Only owners or admins can send interpreter invitations.' });
    }
    const creds = d.credentials_status && can(role, 'org.members.manage') ? d.credentials_status : 'pending';
    const pairs = normalizeLanguagePairs(d.language_pairs);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    let inviteUrl = null;
    if (email) {
      const existing = db.prepare("SELECT id FROM org_roster_members WHERE org_id = ? AND lower(email) = ? AND status <> 'archived'").get(orgId, email);
      if (existing) return sendJson(res, 409, { error: 'An interpreter with this email is already on your roster.' });
    }
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        `INSERT INTO org_roster_members (id, org_id, display_name, initials, email, language_pairs_json, availability_status, credentials_status, status, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, orgId, d.display_name, deriveInitials(d.display_name, email), email, JSON.stringify(pairs), d.availability_status, creds, email ? 'invited' : 'active', ctx.userId, now, now);
      if (email) {
        const rawToken = crypto.randomBytes(24).toString('base64url');
        const origin = getCanonicalOrigin(req, { allowRequestHostInDev: true }) || 'http://localhost:5173';
        inviteUrl = `${origin}/login?org_invite=${encodeURIComponent(rawToken)}`;
        db.prepare(
          `INSERT INTO invitations (id, org_id, email, role, token_hash, status, expires_at, created_at)
           VALUES (?, ?, ?, 'interpreter', ?, 'pending', ?, ?)`
        ).run(crypto.randomUUID(), orgId, email, hashSecret(rawToken), new Date(Date.now() + 7 * 86_400_000).toISOString(), now);
      }
      writeLocalAudit(db, { actorId: ctx.userId, orgId, area: 'roster', type: email ? 'interpreter_invited' : 'interpreter_added', objectRef: id, result: 'ok', metadata: safeMeta({ credentials_status: creds }) });
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    const row = db.prepare('SELECT * FROM org_roster_members WHERE id = ?').get(id);
    return sendJson(res, 201, { data: { ...row, language_pairs: pairs }, inviteUrl, emailDispatched: false });
  }

  if (resource === 'roster' && req.method === 'PATCH') {
    requireCapability(ctx, 'org.offers.create');
    const parsed = rosterPatchSchema.safeParse(await readJsonBody(req));
    if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid roster update.' });
    const d = parsed.data;
    if ((d.credentials_status !== undefined || d.status !== undefined) && !can(role, 'org.members.manage')) {
      return sendJson(res, 403, { error: 'Only owners or admins can change credentials or roster status.' });
    }
    const existing = db.prepare('SELECT * FROM org_roster_members WHERE id = ? AND org_id = ?').get(d.id, orgId);
    if (!existing) return sendJson(res, 404, { error: 'Interpreter not found.' });
    const nextName = d.display_name ?? existing.display_name;
    const nextPairs = d.language_pairs !== undefined ? normalizeLanguagePairs(d.language_pairs) : normalizeLanguagePairs(parseMeta(existing.language_pairs_json));
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE org_roster_members SET display_name = ?, initials = ?, language_pairs_json = ?, availability_status = ?, credentials_status = ?, status = ?, updated_at = ?
       WHERE id = ? AND org_id = ?`
    ).run(nextName, deriveInitials(nextName, existing.email), JSON.stringify(nextPairs), d.availability_status ?? existing.availability_status, d.credentials_status ?? existing.credentials_status, d.status ?? existing.status, now, d.id, orgId);
    writeLocalAudit(db, { actorId: ctx.userId, orgId, area: 'roster', type: 'interpreter_updated', objectRef: d.id, result: 'ok', metadata: safeMeta({ status: d.status ?? existing.status, credentials_status: d.credentials_status ?? existing.credentials_status }) });
    const updated = db.prepare('SELECT * FROM org_roster_members WHERE id = ?').get(d.id);
    return sendJson(res, 200, { data: { ...updated, language_pairs: nextPairs } });
  }

  if (resource === 'availability' && req.method === 'POST') {
    requireCapability(ctx, 'org.offers.create');
    const parsed = availabilitySlotSchema.safeParse(await readJsonBody(req));
    if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid availability slot.' });
    const d = parsed.data;
    const roster = db.prepare("SELECT id FROM org_roster_members WHERE id = ? AND org_id = ? AND status <> 'archived'").get(d.roster_id, orgId);
    if (!roster) return sendJson(res, 404, { error: 'Interpreter not found.' });
    const now = new Date().toISOString();
    const label = d.status === 'available' ? d.window_label : '';
    db.prepare(
      `INSERT INTO org_availability_slots (id, org_id, roster_id, day_of_week, status, window_label, updated_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(org_id, roster_id, day_of_week) DO UPDATE SET status = excluded.status, window_label = excluded.window_label, updated_by = excluded.updated_by, updated_at = excluded.updated_at`
    ).run(crypto.randomUUID(), orgId, d.roster_id, d.day_of_week, d.status, label, ctx.userId, now, now);
    writeLocalAudit(db, { actorId: ctx.userId, orgId, area: 'availability', type: 'availability_updated', objectRef: d.roster_id, result: 'ok', metadata: safeMeta({ day_of_week: d.day_of_week, status: d.status }) });
    const saved = db.prepare('SELECT id, org_id, roster_id, day_of_week, status, window_label, updated_at FROM org_availability_slots WHERE org_id = ? AND roster_id = ? AND day_of_week = ?').get(orgId, d.roster_id, d.day_of_week);
    return sendJson(res, 200, { data: saved });
  }

  if (resource === 'rules' && (req.method === 'PATCH' || req.method === 'POST')) {
    requireCapability(ctx, 'org.policy.save');
    const parsed = rulesPatchSchema.safeParse(await readJsonBody(req));
    if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid governance rules.' });
    const d = parsed.data;
    const now = new Date().toISOString();
    db.exec('BEGIN IMMEDIATE');
    let rules;
    try {
      const existing = db.prepare('SELECT * FROM org_governance_rules WHERE org_id = ?').get(orgId);
      const next = {
        version: (existing?.version || 0) + 1,
        ai_note_taker: d.ai_note_taker !== undefined ? (d.ai_note_taker ? 1 : 0) : (existing?.ai_note_taker ?? 0),
        recording_allowed: d.recording_allowed !== undefined ? (d.recording_allowed ? 1 : 0) : (existing?.recording_allowed ?? 0),
        require_briefing_ack: d.require_briefing_ack !== undefined ? (d.require_briefing_ack ? 1 : 0) : (existing?.require_briefing_ack ?? 1),
        identifier_check: d.identifier_check !== undefined ? (d.identifier_check ? 1 : 0) : (existing?.identifier_check ?? 1),
        verified_only: d.verified_only !== undefined ? (d.verified_only ? 1 : 0) : (existing?.verified_only ?? 1),
      };
      if (existing) {
        db.prepare(
          `UPDATE org_governance_rules SET version = ?, ai_note_taker = ?, recording_allowed = ?, require_briefing_ack = ?, identifier_check = ?, verified_only = ?, updated_by = ?, updated_at = ?
           WHERE org_id = ?`
        ).run(next.version, next.ai_note_taker, next.recording_allowed, next.require_briefing_ack, next.identifier_check, next.verified_only, ctx.userId, now, orgId);
      } else {
        db.prepare(
          `INSERT INTO org_governance_rules (id, org_id, version, ai_note_taker, recording_allowed, require_briefing_ack, identifier_check, verified_only, updated_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(crypto.randomUUID(), orgId, next.version, next.ai_note_taker, next.recording_allowed, next.require_briefing_ack, next.identifier_check, next.verified_only, ctx.userId, now, now);
      }
      rules = normalizeRules(db.prepare('SELECT * FROM org_governance_rules WHERE org_id = ?').get(orgId));
      writeLocalAudit(db, {
        actorId: ctx.userId,
        orgId,
        area: 'governance',
        type: 'rules_updated',
        objectRef: orgId,
        result: 'ok',
        policyVersion: rules.version,
        metadata: safeMeta({
          ai_note_taker: rules.ai_note_taker,
          recording_allowed: rules.recording_allowed,
          require_briefing_ack: rules.require_briefing_ack,
          identifier_check: rules.identifier_check,
          verified_only: rules.verified_only,
        }),
      });
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    return sendJson(res, 200, { data: rules });
  }

  if (resource === 'team_invite' && req.method === 'POST') {
    requireCapability(ctx, 'org.members.manage');
    const parsed = teamInviteSchema.safeParse(await readJsonBody(req));
    if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid invitation.' });
    const d = parsed.data;
    const dup = db.prepare("SELECT id FROM invitations WHERE org_id = ? AND lower(email) = ? AND status = 'pending'").get(orgId, d.email);
    if (dup) return sendJson(res, 409, { error: 'A pending invitation already exists for this email.' });
    const rawToken = crypto.randomBytes(24).toString('base64url');
    const origin = getCanonicalOrigin(req, { allowRequestHostInDev: true }) || 'http://localhost:5173';
    const inviteUrl = `${origin}/login?org_invite=${encodeURIComponent(rawToken)}`;
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 7 * 86_400_000).toISOString();
    db.prepare(
      `INSERT INTO invitations (id, org_id, email, role, token_hash, status, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`
    ).run(id, orgId, d.email, d.role, hashSecret(rawToken), expiresAt, now);
    writeLocalAudit(db, { actorId: ctx.userId, orgId, area: 'team', type: 'member_invited', objectRef: id, result: 'ok', metadata: safeMeta({ role: d.role }) });
    return sendJson(res, 201, {
      data: { id, email: d.email, role: d.role, status: 'pending', expires_at: expiresAt, created_at: now },
      inviteUrl,
      emailDispatched: false,
    });
  }

  if (resource === 'team_role' && req.method === 'PATCH') {
    requireCapability(ctx, 'org.members.manage');
    const parsed = teamRoleSchema.safeParse(await readJsonBody(req));
    if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid role update.' });
    const d = parsed.data;
    const target = db.prepare("SELECT * FROM memberships WHERE id = ? AND org_id = ? AND status = 'active'").get(d.membership_id, orgId);
    if (!target) return sendJson(res, 404, { error: 'Member not found.' });
    if (target.role === 'owner') return sendJson(res, 403, { error: 'The organization owner role cannot be changed.' });
    if (target.role === 'admin' && d.role !== 'admin') {
      const admins = db.prepare("SELECT COUNT(*) AS c FROM memberships WHERE org_id = ? AND status = 'active' AND role IN ('owner','admin')").get(orgId).c;
      if (admins <= 1) return sendJson(res, 409, { error: 'At least one active admin or owner is required.' });
    }
    db.prepare('UPDATE memberships SET role = ? WHERE id = ? AND org_id = ?').run(d.role, d.membership_id, orgId);
    writeLocalAudit(db, { actorId: ctx.userId, orgId, area: 'team', type: 'member_role_updated', objectRef: d.membership_id, result: 'ok', metadata: safeMeta({ role: d.role }) });
    return sendJson(res, 200, { data: { id: d.membership_id, role: d.role } });
  }

  if (resource === 'invitation' && req.method === 'DELETE') {
    requireCapability(ctx, 'org.members.manage');
    const id = req.query?.id || url.searchParams.get('id');
    if (!id) return sendJson(res, 400, { error: 'Invitation ID is required.' });
    const upd = db.prepare("UPDATE invitations SET status = 'revoked' WHERE id = ? AND org_id = ? AND status = 'pending'").run(id, orgId);
    if (!upd.changes) return sendJson(res, 404, { error: 'Pending invitation not found.' });
    writeLocalAudit(db, { actorId: ctx.userId, orgId, area: 'team', type: 'invitation_revoked', objectRef: id, result: 'ok' });
    return sendJson(res, 200, { ok: true });
  }

  if (resource === 'audit' && req.method === 'GET') {
    requireCapability(ctx, 'org.audit.view');
    const rows = db
      .prepare('SELECT id, actor_id, org_id, area, type, object_ref, result, policy_version, metadata_json, created_at FROM audit_events WHERE org_id = ? ORDER BY id DESC LIMIT 100')
      .all(orgId)
      .map((e) => ({ ...e, metadata: parseMeta(e.metadata_json) }));
    return sendJson(res, 200, { data: rows });
  }

  return sendJson(res, 404, { error: 'Unknown organization resource.' });
}

export default async function handler(req, res) {
  try {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(String(req.method || 'GET').toUpperCase())) {
      enforceSameOrigin(req);
    }
    const url = new URL(req.url, 'http://localhost');
    const resource = req.query?.resource || url.searchParams.get('resource') || 'workspace';
    const actor = await resolveActor(req, res);

    if (actor?.mode === 'local') {
      return await handleLocalOrg(req, res, actor, resource);
    }
    if (!actor && getLocalDb()) {
      return sendJson(res, 401, { error: 'Sign in required.' });
    }

    const ctx = await authenticateRequest(req, res, actor);
    const orgId = ctx.membership?.org_id;
    if (!orgId) {
      return sendJson(res, 404, { error: 'No active organization membership is linked to this account.' });
    }
    const role = ctx.membership.role;

    if (resource === 'workspace' && req.method === 'GET') {
      requireCapability(ctx, 'ops.org.view');
      await enforceRateLimit(ctx.supabase, `org:ws:${ctx.userId}`, { maxRequests: 120, windowMs: 900_000 });
      const activeWindowStart = new Date(Date.now() - 86_400_000).toISOString();
      const [
        orgR,
        assignmentsR,
        rosterR,
        availabilityR,
        rulesR,
        teamR,
        invitationsR,
        auditR,
      ] = await Promise.all([
        ctx.supabase.from('organizations').select('id, name, created_at').eq('id', orgId).maybeSingle(),
        ctx.supabase
          .from('assignments')
          .select('id, ref, owner_id, org_id, roster_id, start_at, duration_minutes, time_zone, language_pair, modality, category, status, offer_state, briefing, briefing_acknowledged_at, exception_category, started_at, ended_at, created_at, updated_at')
          .eq('org_id', orgId)
          .or(`start_at.gte.${activeWindowStart},status.in.(offered,preparation_required,scheduled,ready,rescheduled,in_progress)`)
          .order('start_at', { ascending: true })
          .order('id', { ascending: true })
          .limit(201),
        ctx.supabase
          .from('org_roster_members')
          .select('id, org_id, user_id, display_name, initials, email, language_pairs, availability_status, credentials_status, status, created_at, updated_at')
          .eq('org_id', orgId)
          .neq('status', 'archived')
          .order('created_at', { ascending: true })
          .limit(200),
        ctx.supabase
          .from('org_availability_slots')
          .select('id, org_id, roster_id, day_of_week, status, window_label, updated_at')
          .eq('org_id', orgId)
          .order('day_of_week', { ascending: true })
          .limit(1000),
        ctx.supabase
          .from('org_governance_rules')
          .select('id, org_id, version, ai_note_taker, recording_allowed, require_briefing_ack, identifier_check, verified_only, updated_at')
          .eq('org_id', orgId)
          .maybeSingle(),
        ctx.supabase
          .from('memberships')
          .select('id, org_id, user_id, role, status, contact_email, created_at')
          .eq('org_id', orgId)
          .eq('status', 'active')
          .order('created_at', { ascending: true })
          .limit(200),
        can(role, 'org.members.manage')
          ? ctx.supabase
              .from('invitations')
              .select('id, email, role, status, expires_at, created_at')
              .eq('org_id', orgId)
              .eq('status', 'pending')
              .order('created_at', { ascending: false })
              .limit(50)
          : Promise.resolve({ data: [], error: null }),
        can(role, 'org.audit.view')
          ? ctx.supabase
              .from('audit_events')
              .select('id, actor_id, org_id, area, type, object_ref, result, policy_version, metadata, created_at')
              .eq('org_id', orgId)
              .order('id', { ascending: false })
              .limit(100)
          : Promise.resolve({ data: [], error: null }),
      ]);

      const firstErr = [orgR, assignmentsR, rosterR, availabilityR, rulesR, teamR, invitationsR, auditR].find((r) => r?.error)?.error;
      if (firstErr) throw new Error(firstErr.message);
      if (!orgR.data) return sendJson(res, 404, { error: 'Organization not found.' });

      const rawTeam = teamR.data || [];
      const memberIds = [...new Set(rawTeam.map((m) => m.user_id).filter(Boolean))];
      const profilesR = memberIds.length
        ? await ctx.supabase.from('profiles').select('user_id, display_name').in('user_id', memberIds)
        : { data: [], error: null };
      if (profilesR.error) throw new Error(profilesR.error.message);

      const profileById = new Map((profilesR.data || []).map((p) => [p.user_id, p.display_name || '']));
      const rosterByUserId = new Map((rosterR.data || []).filter((r) => r.user_id).map((r) => [r.user_id, r]));

      // Prefer cached memberships.contact_email; only fall back to Admin API for uncached rows (capped at 10).
      const emailById = new Map();
      if (ctx.userId && ctx.email) emailById.set(ctx.userId, ctx.email);
      for (const m of rawTeam) {
        if (m.user_id && m.contact_email) emailById.set(m.user_id, m.contact_email);
      }
      for (const r of rosterR.data || []) {
        if (r.user_id && r.email && !emailById.has(r.user_id)) emailById.set(r.user_id, r.email);
      }
      if (can(role, 'org.members.manage') && ctx.supabase.auth?.admin?.getUserById) {
        const missing = memberIds.filter((uid) => !emailById.has(uid)).slice(0, 10);
        await Promise.all(
          missing.map(async (uid) => {
            try {
              const resUser = await ctx.supabase.auth.admin.getUserById(uid);
              const foundEmail = resUser?.data?.user?.email;
              if (foundEmail) {
                emailById.set(uid, foundEmail);
                await ctx.supabase.from('memberships').update({ contact_email: foundEmail.toLowerCase() }).eq('org_id', orgId).eq('user_id', uid).eq('contact_email', '');
              }
            } catch {
              // ignore optional email enrichment failure
            }
          })
        );
      }

      const rawAssignmentRows = assignmentsR.data || [];
      const assignmentsTruncated = rawAssignmentRows.length > 200;
      const assignments = rawAssignmentRows.slice(0, 200).map((row) => serializeAssignment(row, ctx.userId));
      const roster = (rosterR.data || []).map((r) => ({
        ...r,
        email: can(role, 'org.members.manage') || r.user_id === ctx.userId ? r.email : '',
        language_pairs: normalizeLanguagePairs(r.language_pairs),
      }));
      const availability = availabilityR.data || [];
      const rules = normalizeRules(rulesR.data);
      const team = rawTeam.map((m) => {
        const rosterMatch = rosterByUserId.get(m.user_id);
        const email = emailById.get(m.user_id) || '';
        const displayName =
          profileById.get(m.user_id) ||
          rosterMatch?.display_name ||
          (email ? email.split('@')[0] : `Member ${String(m.user_id).slice(0, 6)}`);
        return {
          id: m.id,
          user_id: m.user_id,
          display_name: displayName,
          initials: deriveInitials(displayName, email),
          email: can(role, 'org.members.manage') || m.user_id === ctx.userId ? email : '',
          role: m.role,
          status: m.status,
          created_at: m.created_at,
        };
      });
      const invitations = invitationsR.data || [];
      const audit = auditR.data || [];
      const viewerDisplayName = profileById.get(ctx.userId) || (ctx.email ? ctx.email.split('@')[0] : 'Member');

      return sendJson(res, 200, {
        org: orgR.data,
        viewer: { id: ctx.userId, email: ctx.email, full_name: viewerDisplayName, role },
        permissions: buildPermissions(role),
        assignments,
        roster,
        availability,
        rules,
        team,
        invitations,
        audit,
        coverage: computeCoverage(assignments, roster, availability),
        attention: computeAttention(assignments, roster, availability, invitations),
        meta: { assignmentsTruncated },
      });
    }

    if (resource === 'assignment' && req.method === 'POST') {
      requireCapability(ctx, 'org.offers.create');
      await enforceRateLimit(ctx.supabase, `org:assign:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
      const parsed = orgAssignmentCreateSchema.safeParse(await readJsonBody(req));
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid assignment.' });
      const d = parsed.data;
      if (d.roster_id && !isUuid(d.roster_id)) return sendJson(res, 400, { error: 'Invalid interpreter ID.' });
      if (d.owner_id && !isUuid(d.owner_id)) return sendJson(res, 400, { error: 'Invalid member ID.' });
      const ref = `VR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const { data: result, error } = await ctx.supabase.rpc('create_org_assignment', {
        p_actor: ctx.userId,
        p_org_id: orgId,
        p_record: {
          ref,
          roster_id: d.roster_id || null,
          owner_id: d.owner_id || null,
          start_at: d.start_at,
          duration_minutes: d.duration_minutes,
          time_zone: d.time_zone,
          language_pair: d.language_pair,
          modality: d.modality,
          category: d.category,
          briefing: d.briefing,
        },
      });
      if (error) throw new Error(error.message);
      if (result?.code === 'forbidden') return sendJson(res, 403, { error: 'You do not have permission for this action.' });
      if (result?.code === 'roster_not_found') return sendJson(res, 404, { error: 'Interpreter not found in this organization.' });
      if (result?.code === 'member_not_found') return sendJson(res, 404, { error: 'Member not found in this organization.' });
      if (result?.code === 'owner_roster_mismatch') return sendJson(res, 400, { error: 'Selected member does not match the linked interpreter.' });
      if (result?.code === 'unverified_interpreter') return sendJson(res, 409, { error: 'Verified interpreters only rule is active. Verify this interpreter first.' });
      if (!result?.ok || !result.assignment) throw new Error('Invalid assignment creation response.');
      return sendJson(res, 201, {
        data: serializeAssignment(result.assignment, ctx.userId),
        identifierWarning: hasPotentialIdentifier(d.briefing),
      });
    }

    if (resource === 'assignment' && req.method === 'PATCH') {
      requireCapability(ctx, 'org.offers.create');
      await enforceRateLimit(ctx.supabase, `org:assign:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
      const parsed = orgAssignmentPatchSchema.safeParse(await readJsonBody(req));
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid assignment update.' });
      const d = parsed.data;
      if (!isUuid(d.id)) return sendJson(res, 400, { error: 'Invalid assignment ID.' });
      const { data: result, error } = await ctx.supabase.rpc('update_org_assignment_briefing', {
        p_actor: ctx.userId,
        p_org_id: orgId,
        p_id: d.id,
        p_expected_updated_at: d.expected_updated_at,
        p_briefing: d.briefing ?? '',
      });
      if (error) throw new Error(error.message);
      if (result?.code === 'forbidden') return sendJson(res, 403, { error: 'You do not have permission for this action.' });
      if (result?.code === 'not_found') return sendJson(res, 404, { error: 'Assignment not found.' });
      if (result?.code === 'immutable_status') return sendJson(res, 409, { error: 'Cannot edit briefing after a session has started, completed, or been cancelled.' });
      if (result?.code === 'unverified_interpreter') return sendJson(res, 409, { error: 'Verified interpreters only rule is active. Verify this interpreter first.' });
      if (result?.code === 'conflict') return sendJson(res, 409, { error: 'Assignment changed. Refresh and try again.' });
      if (!result?.ok || !result.assignment) throw new Error('Invalid briefing update response.');
      return sendJson(res, 200, {
        data: serializeAssignment(result.assignment, ctx.userId),
        identifierWarning: hasPotentialIdentifier(d.briefing ?? ''),
      });
    }

    if (resource === 'roster' && req.method === 'POST') {
      requireCapability(ctx, 'org.offers.create');
      await enforceRateLimit(ctx.supabase, `org:roster:${ctx.userId}`, { maxRequests: 30, windowMs: 900_000 });
      const parsed = rosterCreateSchema.safeParse(await readJsonBody(req));
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid interpreter details.' });
      const d = parsed.data;
      const email = d.email || '';
      if (email && !can(role, 'org.members.manage')) {
        return sendJson(res, 403, { error: 'Only owners or admins can send interpreter invitations.' });
      }
      const creds = d.credentials_status && can(role, 'org.members.manage') ? d.credentials_status : 'pending';
      const pairs = normalizeLanguagePairs(d.language_pairs);
      const origin = email ? getCanonicalOrigin(req) : '';
      if (email && !origin) {
        return sendJson(res, 503, { error: 'APP_ORIGIN must be configured before issuing invitation links.' });
      }
      const rawToken = email ? crypto.randomBytes(24).toString('base64url') : null;
      const inviteUrl = rawToken ? `${origin}/login?org_invite=${encodeURIComponent(rawToken)}` : null;
      const expiresAt = rawToken ? new Date(Date.now() + 7 * 86_400_000).toISOString() : null;
      const { data: result, error } = await ctx.supabase.rpc('create_org_invitation', {
        p_actor: ctx.userId,
        p_org_id: orgId,
        p_email: email,
        p_role: email ? 'interpreter' : null,
        p_token_hash: rawToken ? hashSecret(rawToken) : null,
        p_expires_at: expiresAt,
        p_roster: {
          display_name: d.display_name,
          initials: deriveInitials(d.display_name, email),
          language_pairs: pairs,
          credentials_status: creds,
          availability_status: d.availability_status,
        },
      });
      if (error) {
        if (error.code === '23505') return sendJson(res, 409, { error: 'An interpreter or pending invitation with this email already exists.' });
        throw new Error(error.message);
      }
      if (result?.code === 'forbidden') return sendJson(res, 403, { error: 'You do not have permission for this action.' });
      if (result?.code === 'already_member') return sendJson(res, 409, { error: 'This email already belongs to an active organization member.' });
      if (result?.code === 'duplicate_invite' || result?.code === 'duplicate_roster') {
        return sendJson(res, 409, { error: 'An interpreter or pending invitation with this email already exists.' });
      }
      if (!result?.ok || !result.roster) throw new Error('Invalid roster creation response.');

      let emailDispatched = false;
      if (email && inviteUrl) {
        const mail = buildInviteEmail({ locale: 'en', fullName: d.display_name, role: 'interpreter', inviteUrl });
        const mailRes = await sendTransactionalEmail({ to: email, subject: mail.subject, text: mail.textBody, html: mail.htmlBody });
        emailDispatched = Boolean(mailRes?.dispatched);
      }
      return sendJson(res, 201, { data: result.roster, inviteUrl, emailDispatched });
    }

    if (resource === 'roster' && req.method === 'PATCH') {
      requireCapability(ctx, 'org.offers.create');
      await enforceRateLimit(ctx.supabase, `org:roster:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
      const parsed = rosterPatchSchema.safeParse(await readJsonBody(req));
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid roster update.' });
      const d = parsed.data;
      if (!isUuid(d.id)) return sendJson(res, 400, { error: 'Invalid interpreter ID.' });
      if ((d.credentials_status !== undefined || d.status !== undefined) && !can(role, 'org.members.manage')) {
        return sendJson(res, 403, { error: 'Only owners or admins can change credentials or roster status.' });
      }
      const patch = { updated_at: new Date().toISOString() };
      if (d.display_name !== undefined) {
        patch.display_name = d.display_name;
        patch.initials = deriveInitials(d.display_name);
      }
      if (d.language_pairs !== undefined) patch.language_pairs = normalizeLanguagePairs(d.language_pairs);
      if (d.availability_status !== undefined) patch.availability_status = d.availability_status;
      if (d.credentials_status !== undefined) patch.credentials_status = d.credentials_status;
      if (d.status !== undefined) patch.status = d.status;
      const { data: updated, error } = await ctx.supabase
        .from('org_roster_members')
        .update(patch)
        .eq('id', d.id)
        .eq('org_id', orgId)
        .select('id, org_id, user_id, display_name, initials, email, language_pairs, availability_status, credentials_status, status, created_at, updated_at')
        .maybeSingle();
      if (error) {
        if (error.code === '23505') return sendJson(res, 409, { error: 'An active interpreter with this email already exists.' });
        throw new Error(error.message);
      }
      if (!updated) return sendJson(res, 404, { error: 'Interpreter not found.' });
      const { error: auditErr } = await ctx.supabase.from('audit_events').insert({
        actor_id: ctx.userId,
        org_id: orgId,
        area: 'roster',
        type: 'interpreter_updated',
        object_ref: d.id,
        result: 'ok',
        metadata: safeMeta({ status: updated.status, credentials_status: updated.credentials_status }),
      });
      if (auditErr) throw new Error(auditErr.message);
      return sendJson(res, 200, { data: updated });
    }

    if (resource === 'availability' && req.method === 'POST') {
      requireCapability(ctx, 'org.offers.create');
      await enforceRateLimit(ctx.supabase, `org:avail:${ctx.userId}`, { maxRequests: 120, windowMs: 900_000 });
      const parsed = availabilitySlotSchema.safeParse(await readJsonBody(req));
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid availability slot.' });
      const d = parsed.data;
      if (!isUuid(d.roster_id)) return sendJson(res, 400, { error: 'Invalid interpreter ID.' });
      const { data: result, error } = await ctx.supabase.rpc('upsert_org_availability_slot', {
        p_actor: ctx.userId,
        p_org_id: orgId,
        p_roster_id: d.roster_id,
        p_day_of_week: d.day_of_week,
        p_status: d.status,
        p_window_label: d.window_label,
      });
      if (error) throw new Error(error.message);
      if (result?.code === 'forbidden') return sendJson(res, 403, { error: 'You do not have permission for this action.' });
      if (result?.code === 'not_found') return sendJson(res, 404, { error: 'Interpreter not found.' });
      if (!result?.ok || !result.slot) throw new Error('Invalid availability slot response.');
      return sendJson(res, 200, { data: result.slot });
    }

    if (resource === 'rules' && (req.method === 'PATCH' || req.method === 'POST')) {
      requireCapability(ctx, 'org.policy.save');
      await enforceRateLimit(ctx.supabase, `org:rules:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
      const parsed = rulesPatchSchema.safeParse(await readJsonBody(req));
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid governance rules.' });
      const { data: result, error } = await ctx.supabase.rpc('save_org_governance_rules', {
        p_actor: ctx.userId,
        p_org_id: orgId,
        p_rules: parsed.data,
      });
      if (error) throw new Error(error.message);
      if (result?.code === 'forbidden') return sendJson(res, 403, { error: 'You do not have permission for this action.' });
      if (!result?.ok || !result.rules) throw new Error('Invalid governance rules response.');
      return sendJson(res, 200, { data: normalizeRules(result.rules) });
    }

    if (resource === 'team_invite' && req.method === 'POST') {
      requireCapability(ctx, 'org.members.manage');
      await enforceRateLimit(ctx.supabase, `org:invite:${ctx.userId}`, { maxRequests: 30, windowMs: 900_000 });
      const parsed = teamInviteSchema.safeParse(await readJsonBody(req));
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid invitation.' });
      const d = parsed.data;
      const origin = getCanonicalOrigin(req);
      if (!origin) return sendJson(res, 503, { error: 'APP_ORIGIN must be configured before issuing invitation links.' });
      const rawToken = crypto.randomBytes(24).toString('base64url');
      const inviteUrl = `${origin}/login?org_invite=${encodeURIComponent(rawToken)}`;
      const { data: result, error } = await ctx.supabase.rpc('create_org_invitation', {
        p_actor: ctx.userId,
        p_org_id: orgId,
        p_email: d.email,
        p_role: d.role,
        p_token_hash: hashSecret(rawToken),
        p_expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString(),
        p_roster: null,
      });
      if (error) {
        if (error.code === '23505') return sendJson(res, 409, { error: 'A pending invitation already exists for this email.' });
        throw new Error(error.message);
      }
      if (result?.code === 'forbidden') return sendJson(res, 403, { error: 'You do not have permission for this action.' });
      if (result?.code === 'already_member') return sendJson(res, 409, { error: 'This email already belongs to an active organization member.' });
      if (result?.code === 'duplicate_invite') return sendJson(res, 409, { error: 'A pending invitation already exists for this email.' });
      if (!result?.ok || !result.invitation) throw new Error('Invalid team invitation response.');
      const mail = buildInviteEmail({ locale: 'en', fullName: '', role: d.role, inviteUrl });
      const mailRes = await sendTransactionalEmail({ to: d.email, subject: mail.subject, text: mail.textBody, html: mail.htmlBody });
      return sendJson(res, 201, { data: result.invitation, inviteUrl, emailDispatched: Boolean(mailRes?.dispatched) });
    }

    if (resource === 'team_role' && req.method === 'PATCH') {
      requireCapability(ctx, 'org.members.manage');
      await enforceRateLimit(ctx.supabase, `org:role:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
      const parsed = teamRoleSchema.safeParse(await readJsonBody(req));
      if (!parsed.success) return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid role update.' });
      if (!isUuid(parsed.data.membership_id)) return sendJson(res, 400, { error: 'Invalid membership ID.' });
      const { data: result, error } = await ctx.supabase.rpc('update_org_member_role', {
        p_actor: ctx.userId,
        p_org_id: orgId,
        p_membership_id: parsed.data.membership_id,
        p_role: parsed.data.role,
      });
      if (error) throw new Error(error.message);
      if (result?.code === 'forbidden') return sendJson(res, 403, { error: 'You do not have permission for this action.' });
      if (result?.code === 'not_found') return sendJson(res, 404, { error: 'Member not found.' });
      if (result?.code === 'owner_locked') return sendJson(res, 403, { error: 'The organization owner role cannot be changed.' });
      if (result?.code === 'last_admin') return sendJson(res, 409, { error: 'At least one active admin or owner is required.' });
      if (!result?.ok || !result.membership) throw new Error('Invalid member role update response.');
      return sendJson(res, 200, { data: { id: result.membership.id, role: result.membership.role } });
    }

    if (resource === 'invitation' && req.method === 'DELETE') {
      requireCapability(ctx, 'org.members.manage');
      await enforceRateLimit(ctx.supabase, `org:invite:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
      const id = req.query?.id || url.searchParams.get('id');
      if (!id || !isUuid(id)) return sendJson(res, 400, { error: 'Valid invitation ID is required.' });
      const { data: result, error } = await ctx.supabase.rpc('revoke_org_invitation', {
        p_actor: ctx.userId,
        p_org_id: orgId,
        p_invitation_id: id,
      });
      if (error) throw new Error(error.message);
      if (result?.code === 'forbidden') return sendJson(res, 403, { error: 'You do not have permission for this action.' });
      if (result?.code === 'not_found') return sendJson(res, 404, { error: 'Pending invitation not found.' });
      if (!result?.ok) throw new Error('Invalid revocation response.');
      return sendJson(res, 200, { ok: true });
    }

    if (resource === 'audit' && req.method === 'GET') {
      requireCapability(ctx, 'org.audit.view');
      await enforceRateLimit(ctx.supabase, `org:audit:${ctx.userId}`, { maxRequests: 60, windowMs: 900_000 });
      const { data, error } = await ctx.supabase
        .from('audit_events')
        .select('id, actor_id, org_id, area, type, object_ref, result, policy_version, metadata, created_at')
        .eq('org_id', orgId)
        .order('id', { ascending: false })
        .limit(100);
      if (error) throw new Error(error.message);
      return sendJson(res, 200, { data: data || [] });
    }

    return sendJson(res, 404, { error: 'Unknown organization resource.' });
  } catch (err) {
    if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
    logApiError('org', req, err);
    return sendJson(res, 500, { error: 'Unable to process organization request.' });
  }
}
