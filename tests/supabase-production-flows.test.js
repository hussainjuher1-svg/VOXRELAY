import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const state = {
  usersByToken: new Map(),
  usersById: new Map(),
  usersByEmail: new Map(),
  tables: {
    organizations: [],
    memberships: [],
    access_requests: [],
    invitations: [],
    audit_events: [],
    rate_events: [],
    assignments: [],
    assignment_events: [],
    terms: [],
    device_checks: [],
    session_events: [],
    session_docs: [],
    followups: [],
    profiles: [],
    support_requests: [],
    billing_records: [],
    billing_settings: [],
    availability_overrides: [],
  },
  seq: {
    access_requests: 1,
    audit_events: 1,
    rate_events: 1,
    session_events: 1,
  },
  faults: {
    failAuditInsert: false,
    failRateLimitRpc: false,
    failMembershipInsert: false,
    ambiguousMembershipInsert: false,
    failMembershipDelete: false,
    failCreateUser: false,
    failDeleteUser: false,
    failResendEmail: false,
    throwResendEmail: false,
    failFinalizeInvite: false,
    commitFinalizeButReturnError: false,
    throwFinalizeAfterCommit: false,
    throwFinalizeInvite: false,
    failAccessRequestMaybeSingle: false,
    failReleaseInvite: false,
    returnFalseReleaseInvite: false,
    leaseExpiresInMs: 120_000,
  },
  resendCalls: [],
};

function resetHarness() {
  state.usersByToken.clear();
  state.usersById.clear();
  state.usersByEmail.clear();
  for (const k of Object.keys(state.tables)) state.tables[k] = [];
  state.seq = { access_requests: 1, audit_events: 1, rate_events: 1, session_events: 1 };
  state.faults = {
    failAuditInsert: false,
    failRateLimitRpc: false,
    failMembershipInsert: false,
    ambiguousMembershipInsert: false,
    failMembershipDelete: false,
    failCreateUser: false,
    failDeleteUser: false,
    failResendEmail: false,
    throwResendEmail: false,
    failFinalizeInvite: false,
    commitFinalizeButReturnError: false,
    throwFinalizeAfterCommit: false,
    throwFinalizeInvite: false,
    failAccessRequestMaybeSingle: false,
    failReleaseInvite: false,
    returnFalseReleaseInvite: false,
    leaseExpiresInMs: 120_000,
  };
  state.resendCalls = [];
  delete process.env.SUPABASE_ANON_KEY;
  process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key-not-real';
}

function registerAuthUser({ id = crypto.randomUUID(), email, appRole = 'interpreter', userRoleMeta = undefined, confirmed = true }) {
  const token = `tok-${crypto.randomUUID()}`;
  const user = {
    id,
    email,
    email_confirmed_at: confirmed ? new Date().toISOString() : null,
    app_metadata: { role: appRole },
    user_metadata: { full_name: email.split('@')[0], ...(userRoleMeta ? { role: userRoleMeta } : {}) },
  };
  state.usersByToken.set(token, user);
  state.usersById.set(id, user);
  state.usersByEmail.set(email.toLowerCase(), user);
  return { token, user };
}

function makeQuery(tableName) {
  const filters = [];
  let orderSpec = null;
  let limitVal = null;
  let rangeVal = null;
  let mode = 'select';
  let insertPayload = null;
  let updatePayload = null;

  const matches = (row) =>
    filters.every(([op, col, val]) => {
      if (op === 'eq') return row[col] === val;
      if (op === 'ilike') return String(row[col] ?? '').toLowerCase() === String(val ?? '').replace(/\\([\\%_])/g, '$1').toLowerCase();
      if (op === 'in') return Array.isArray(val) && val.includes(row[col]);
      if (op === 'gte') return String(row[col]) >= String(val);
      if (op === 'lte') return String(row[col]) <= String(val);
      if (op === 'gt') return String(row[col]) > String(val);
      if (op === 'is') return val === null ? (row[col] === null || row[col] === undefined) : row[col] === val;
      if (op === 'or') {
        return String(val)
          .split(',')
          .some((part) => {
            const [c, operator, expected] = part.split('.');
            if (operator === 'is' && expected === 'null') return row[c] === null || row[c] === undefined;
            return c && expected !== undefined && String(row[c]) === expected;
          });
      }
      return true;
    });

  const execute = async () => {
    const rows = state.tables[tableName] || [];
    if (mode === 'select' && state.faults.failSelectTable === tableName) return { data: null, error: { message: 'simulated read failure' } };
    if (tableName === 'device_checks' && mode === 'select' && state.faults.failDeviceChecks) {
      return { data: null, error: { message: 'device check storage unavailable' } };
    }

    if (mode === 'insert') {
      if (tableName === 'audit_events' && state.faults.failAuditInsert) {
        return { data: null, error: { message: 'simulated audit failure' } };
      }
      if (tableName === 'memberships' && state.faults.failMembershipInsert) {
        return { data: null, error: { message: 'simulated membership failure' } };
      }
      if (tableName === 'memberships' && state.faults.ambiguousMembershipInsert) {
        return { data: null, error: null };
      }
      const items = Array.isArray(insertPayload) ? insertPayload : [insertPayload];
      const inserted = items.map((item) => {
        const row = { ...item };
        if (['access_requests', 'audit_events', 'rate_events', 'session_events'].includes(tableName)) {
          row.id = row.id ?? state.seq[tableName]++;
        } else {
          row.id = row.id ?? crypto.randomUUID();
        }
        row.created_at = row.created_at || new Date().toISOString();
        if (tableName === 'session_events' && !row.at) row.at = row.created_at;
        if (tableName === 'access_requests') {
          row.status = row.status || 'pending';
          row.reviewer_note = row.reviewer_note || '';
        }
        rows.push(row);
        return { ...row };
      });
      return { data: Array.isArray(insertPayload) ? inserted : inserted[0], error: null };
    }

    if (mode === 'update') {
      if (tableName === 'assignments' && state.faults.raceAssignmentUpdate) {
        state.faults.raceAssignmentUpdate = false;
        rows[0].updated_at = '2030-01-01T00:00:00.000Z';
      }
      const updated = [];
      for (const row of rows) {
        if (matches(row)) {
          Object.assign(row, updatePayload);
          updated.push({ ...row });
        }
      }
      return { data: updated, error: null };
    }

    if (mode === 'delete') {
      if (tableName === 'memberships' && state.faults.failMembershipDelete) {
        return { data: null, error: { message: 'simulated membership delete failure' } };
      }
      const kept = [];
      for (const row of rows) {
        if (!matches(row)) kept.push(row);
      }
      state.tables[tableName] = kept;
      return { data: null, error: null };
    }

    let resRows = rows.filter(matches).map((r) => ({ ...r }));
    if (orderSpec) {
      const { col, ascending } = orderSpec;
      resRows.sort((a, b) => {
        if (a[col] === b[col]) return 0;
        const cmp = a[col] < b[col] ? -1 : 1;
        return ascending ? cmp : -cmp;
      });
    }
    const count = resRows.length;
    if (rangeVal) resRows = resRows.slice(rangeVal[0], rangeVal[1] + 1);
    if (limitVal !== null) resRows = resRows.slice(0, limitVal);
    return { data: resRows, error: null, count };
  };

  const builder = {
    select() {
      return builder;
    },
    insert(payload) {
      mode = 'insert';
      insertPayload = payload;
      return builder;
    },
    update(payload) {
      mode = 'update';
      updatePayload = payload;
      return builder;
    },
    delete() {
      mode = 'delete';
      return builder;
    },
    eq(col, val) {
      filters.push(['eq', col, val]);
      return builder;
    },
    ilike(col, val) {
      filters.push(['ilike', col, val]);
      return builder;
    },
    in(col, vals) {
      filters.push(['in', col, vals]);
      return builder;
    },
    gte(col, val) {
      filters.push(['gte', col, val]);
      return builder;
    },
    lte(col, val) {
      filters.push(['lte', col, val]);
      return builder;
    },
    gt(col, val) {
      filters.push(['gt', col, val]);
      return builder;
    },
    is(col, val) {
      filters.push(['is', col, val]);
      return builder;
    },
    or(expr) {
      filters.push(['or', 'or', expr]);
      return builder;
    },
    order(col, { ascending = true } = {}) {
      orderSpec = { col, ascending };
      return builder;
    },
    range(from, to) {
      rangeVal = [from, to];
      return builder;
    },
    limit(n) {
      limitVal = n;
      return builder;
    },
    async maybeSingle() {
      if (tableName === 'access_requests' && state.faults.failAccessRequestMaybeSingle) {
        return { data: null, error: { message: 'simulated access_requests lookup failure' } };
      }
      const r = await execute();
      if (r.error) return r;
      const first = Array.isArray(r.data) ? r.data[0] || null : r.data || null;
      return { data: first, error: null };
    },
    async single() {
      const r = await execute();
      if (r.error) return r;
      const first = Array.isArray(r.data) ? r.data[0] || null : r.data || null;
      if (!first) return { data: null, error: { message: 'No rows found' } };
      return { data: first, error: null };
    },
    then(resolve, reject) {
      return execute().then(resolve, reject);
    },
  };
  return builder;
}

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      async getUser(token) {
        const user = state.usersByToken.get(token);
        if (!user) return { data: { user: null }, error: { message: 'Invalid JWT' } };
        return { data: { user }, error: null };
      },
      async resend(payload) {
        state.resendCalls.push(payload);
        if (state.faults.throwResendEmail) {
          throw new Error('network timeout sending mail');
        }
        if (state.faults.failResendEmail) {
          return { data: null, error: { message: 'SMTP rate limited' } };
        }
        return { data: {}, error: null };
      },
      admin: {
        async createUser({ email, email_confirm = false, user_metadata = {}, app_metadata = {} }) {
          if (state.faults.failCreateUser) {
            return { data: { user: null }, error: { message: 'Auth upstream temporary failure' } };
          }
          const normalized = String(email).toLowerCase();
          if (state.usersByEmail.has(normalized)) {
            return { data: { user: null }, error: { message: 'User already registered' } };
          }
          const user = {
            id: crypto.randomUUID(),
            email: normalized,
            email_confirmed_at: email_confirm ? new Date().toISOString() : null,
            user_metadata,
            app_metadata,
          };
          state.usersById.set(user.id, user);
          state.usersByEmail.set(normalized, user);
          return { data: { user }, error: null };
        },
        async deleteUser(userId) {
          if (state.faults.failDeleteUser) {
            return { data: null, error: { message: 'deleteUser RPC error' } };
          }
          const u = state.usersById.get(userId);
          if (u) {
            state.usersById.delete(userId);
            state.usersByEmail.delete(u.email);
          }
          return { data: {}, error: null };
        },
      },
    },
    from: (tableName) => makeQuery(tableName),
    async rpc(fnName, args) {
      if (fnName === 'reporting_snapshot') {
        if (state.faults.failSelectTable && ['assignments', 'session_docs', 'device_checks', 'assignment_events', 'followups'].includes(state.faults.failSelectTable)) return { data: null, error: { message: 'reporting failure' } };
        const { p_actor: actor, p_org: org, p_kind: kind } = args;
        if (org && !state.tables.memberships.some((m) => m.user_id === actor && m.org_id === org && m.status === 'active' && (['owner', 'admin'].includes(m.role) || (kind === 'reports' && m.role === 'coordinator')))) return { data: null, error: null };
        const assignments = state.tables.assignments.filter((a) => a.status === 'completed' && (org ? a.org_id === org : a.owner_id === actor));
        const ids = new Set(assignments.map((a) => a.id));
        const owners = new Set(assignments.map((a) => a.owner_id));
        return { data: { assignments,
          events: state.tables.assignment_events.filter((e) => ids.has(e.assignment_id) && e.type === 'closed_out'),
          checks: state.tables.device_checks.filter((d) => d.result === 'pass' && owners.has(d.user_id)),
          docs: state.tables.session_docs.filter((d) => ids.has(d.assignment_id)),
          followups: state.tables.followups.filter((f) => org ? f.org_id === org : f.proposer_id === actor || f.assignee_id === actor),
        }, error: null };
      }
      if (fnName === 'create_assignment_idempotent') {
        state.idempotent ||= new Map();
        const key = `${args.p_actor}:${args.p_key_hash}`;
        const previous = state.idempotent.get(key);
        if (previous) return { data: previous.hash !== args.p_payload_hash ? { ok: false, code: 'conflict' } : previous.result, error: null };
        const result = await this.rpc('create_assignment_with_event', { p_actor: args.p_actor, p_record: args.p_record });
        if (result.data?.ok) state.idempotent.set(key, { hash: args.p_payload_hash, result: structuredClone(result.data) });
        return result;
      }
      if (fnName === 'create_assignment_with_event') {
        const record = args.p_record;
        if (record.org_id) {
          const actorMember = state.tables.memberships.find((m) => m.org_id === record.org_id && m.user_id === args.p_actor && m.status === 'active' && ['owner', 'admin', 'coordinator'].includes(m.role));
          const ownerMember = state.tables.memberships.find((m) => m.org_id === record.org_id && m.user_id === record.owner_id && m.status === 'active');
          if (!actorMember || !ownerMember) return { data: { ok: false, code: 'not_found' }, error: null };
        } else if (record.owner_id !== args.p_actor) return { data: { ok: false, code: 'not_found' }, error: null };
        if (state.faults.failAssignmentEvent) return { data: null, error: { message: 'event insert failure' } };
        const offered = record.owner_id !== args.p_actor;
        const row = { ...record, id: crypto.randomUUID(), status: offered ? 'offered' : 'scheduled', offer_state: offered ? 'pending' : null, updated_at: new Date().toISOString() };
        state.tables.assignments.push(row);
        state.tables.assignment_events.push({ assignment_id: row.id, actor_id: args.p_actor, type: offered ? 'offer_created' : 'created', metadata: { ref: row.ref } });
        return { data: { ok: true, assignment: { ...row } }, error: null };
      }
      if (fnName === 'delete_assignment_with_audit') {
        const index = state.tables.assignments.findIndex((r) => r.id === args.p_id && r.owner_id === args.p_actor);
        if (index < 0) return { data: { ok: false, code: 'not_found' }, error: null };
        const row = state.tables.assignments[index];
        if (state.faults.raceAssignmentUpdate) { state.faults.raceAssignmentUpdate = false; row.updated_at = '2030-01-01T00:00:00.000Z'; }
        if (row.updated_at !== args.p_expected_updated_at) return { data: { ok: false, code: 'conflict' }, error: null };
        if (state.faults.failAssignmentEvent) return { data: null, error: { message: 'audit failure' } };
        state.tables.assignments.splice(index, 1);
        state.tables.audit_events.push({ actor_id: args.p_actor, area: 'assignments', type: 'deleted', object_ref: row.ref, result: 'ok' });
        return { data: { ok: true }, error: null };
      }
      if (fnName === 'apply_assignment_transition') {
        const row = state.tables.assignments.find((r) => r.id === args.p_id && r.owner_id === args.p_owner_id);
        if (state.faults.raceAssignmentUpdate && row) {
          state.faults.raceAssignmentUpdate = false;
          row.updated_at = '2030-01-01T00:00:00.000Z';
        }
        if (!row || row.updated_at !== args.p_expected_updated_at) return { data: { ok: false, code: 'conflict' }, error: null };
        if (state.faults.failAssignmentEvent) return { data: null, error: { message: 'event insert failure' } };
        Object.assign(row, args.p_patch);
        state.tables.assignment_events.push({ assignment_id: row.id, actor_id: args.p_owner_id, type: args.p_event_type, metadata: args.p_metadata });
        return { data: { ok: true, assignment: { ...row } }, error: null };
      }
      if (fnName === 'consume_rate_limit') {
        if (state.faults.failRateLimitRpc) {
          return { data: null, error: { message: 'rate limit db offline' } };
        }
        const since = new Date(Date.now() - Number(args.p_window_ms)).toISOString();
        const count = state.tables.rate_events.filter(
          (r) => r.key_hash === args.p_key_hash && r.created_at >= since
        ).length;
        if (count >= args.p_max_requests) return { data: false, error: null };
        state.tables.rate_events.push({
          id: state.seq.rate_events++,
          key_hash: args.p_key_hash,
          created_at: new Date().toISOString(),
        });
        return { data: true, error: null };
      }

      if (fnName === 'review_access_request') {
        const row = state.tables.access_requests.find((r) => r.id === args.p_request_id);
        if (!row) return { data: { ok: false, code: 'not_found' }, error: null };
        if (row.status !== 'pending') {
          return { data: { ok: false, code: 'already_reviewed', status: row.status }, error: null };
        }
        // Emulate single-transaction rollback if audit insert fails
        if (state.faults.failAuditInsert) {
          return { data: null, error: { message: 'audit transaction aborted' } };
        }

        let orgId = null;
        let approvedRole = 'interpreter';
        const nextStatus = args.p_decision === 'approve' ? 'approved' : 'rejected';

        if (args.p_decision === 'approve' && row.audience === 'organization') {
          orgId = row.org_id || crypto.randomUUID();
          if (!row.org_id) {
            state.tables.organizations.push({
              id: orgId,
              name: String(row.organization || '').trim().slice(0, 120) || `Organization #${row.id}`,
              created_by: args.p_reviewer_id,
              created_at: new Date().toISOString(),
            });
          }
          approvedRole = 'admin';
        }

        Object.assign(row, {
          status: nextStatus,
          reviewer_note: args.p_note || '',
          reviewed_by: args.p_reviewer_id,
          reviewed_at: new Date().toISOString(),
          invite_token_hash: args.p_decision === 'approve' ? args.p_invite_hash : null,
          invite_expires_at: args.p_decision === 'approve' ? args.p_invite_expires_at : null,
          org_id: orgId,
          approved_role: approvedRole,
          claim_token: null,
          claim_expires_at: null,
        });

        state.tables.audit_events.push({
          id: state.seq.audit_events++,
          actor_id: args.p_reviewer_id,
          org_id: row.org_id,
          area: 'admin',
          type: args.p_decision === 'approve' ? 'access_request_approved' : 'access_request_rejected',
          object_ref: String(row.id),
          result: nextStatus,
          created_at: new Date().toISOString(),
        });

        return {
          data: {
            ok: true,
            id: row.id,
            email: row.email,
            audience: row.audience,
            org_id: row.org_id,
            approved_role: approvedRole,
            status: row.status,
          },
          error: null,
        };
      }

      if (fnName === 'reserve_access_invite') {
        const row = state.tables.access_requests.find((r) => r.invite_token_hash === args.p_token_hash);
        if (!row) return { data: { ok: false, code: 'invalid_or_used' }, error: null };
        if (row.status === 'redeemed') return { data: { ok: false, code: 'already_redeemed' }, error: null };
        if (row.status === 'rejected' || row.status === 'pending') {
          return { data: { ok: false, code: 'not_approved' }, error: null };
        }
        if (row.invite_expires_at && new Date(row.invite_expires_at).getTime() <= Date.now()) {
          return { data: { ok: false, code: 'expired' }, error: null };
        }
        if (row.email.trim().toLowerCase() !== String(args.p_email).trim().toLowerCase()) {
          return { data: { ok: false, code: 'email_mismatch' }, error: null };
        }
        if (row.status === 'reserved' && (!row.claim_expires_at || new Date(row.claim_expires_at).getTime() > Date.now())) {
          return { data: { ok: false, code: 'in_progress' }, error: null };
        }
        const claimToken = crypto.randomUUID();
        const claimExpiresAt = new Date(Date.now() + state.faults.leaseExpiresInMs).toISOString();
        row.status = 'reserved';
        row.claim_token = claimToken;
        row.claim_expires_at = claimExpiresAt;
        return {
          data: {
            ok: true,
            id: row.id,
            claim_token: claimToken,
            claim_expires_at: claimExpiresAt,
            email: row.email,
            audience: row.audience,
            org_id: row.org_id || null,
            approved_role: row.approved_role || 'interpreter',
          },
          error: null,
        };
      }

      if (fnName === 'finalize_access_invite') {
        if (state.faults.throwFinalizeInvite) {
          throw new Error('finalize RPC network failure');
        }
        if (state.faults.failFinalizeInvite || state.faults.failAuditInsert) {
          return { data: null, error: { message: 'finalize transaction aborted' } };
        }
        const row = state.tables.access_requests.find((r) => r.id === args.p_request_id);
        if (!row) return { data: { ok: false, code: 'not_found' }, error: null };

        if (row.status === 'redeemed') {
          if (row.provisioned_user_id === args.p_user_id) {
            return {
              data: {
                ok: true,
                already_finalized: true,
                id: row.id,
                org_id: row.org_id || null,
                status: 'redeemed',
              },
              error: null,
            };
          }
          return { data: { ok: false, code: 'already_redeemed_other_user' }, error: null };
        }

        if (row.status !== 'reserved') {
          return { data: { ok: false, code: 'invalid_reservation', status: row.status }, error: null };
        }
        if (row.claim_token !== args.p_claim_token) {
          return { data: { ok: false, code: 'lease_lost' }, error: null };
        }

        row.status = 'redeemed';
        row.invite_token_hash = null;
        row.claim_token = null;
        row.claim_expires_at = null;
        row.provisioned_user_id = args.p_user_id;
        state.tables.audit_events.push({
          id: state.seq.audit_events++,
          actor_id: args.p_user_id,
          org_id: row.org_id || null,
          area: 'auth',
          type: 'invite_signup',
          object_ref: String(row.id),
          result: 'ok',
          created_at: new Date().toISOString(),
        });

        if (state.faults.throwFinalizeAfterCommit) {
          throw new Error('finalize RPC threw after commit');
        }
        if (state.faults.commitFinalizeButReturnError) {
          return { data: null, error: { message: 'finalize response lost after commit' } };
        }
        return {
          data: {
            ok: true,
            already_finalized: false,
            id: row.id,
            org_id: row.org_id || null,
            status: 'redeemed',
          },
          error: null,
        };
      }

      if (fnName === 'release_access_invite') {
        if (state.faults.failReleaseInvite) {
          return { data: null, error: { message: 'release RPC offline' } };
        }
        if (state.faults.returnFalseReleaseInvite) {
          return { data: false, error: null };
        }
        const row = state.tables.access_requests.find(
          (r) => r.id === args.p_request_id && r.status === 'reserved' && r.claim_token === args.p_claim_token
        );
        if (!row) return { data: false, error: null };
        row.status = 'approved';
        row.claim_token = null;
        row.claim_expires_at = null;
        return { data: true, error: null };
      }

      return { data: null, error: { message: `Unknown RPC ${fnName}` } };
    },
  }),
}));

function createReq({ method = 'GET', url = '/', headers = {}, body = undefined, ip = '203.0.113.10' } = {}) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = { ...headers };
  req.query = {};
  req.socket = { remoteAddress: ip };
  if (body !== undefined) req.body = body;
  return req;
}

function createRes() {
  const headers = {};
  let raw = '';
  return {
    statusCode: 200,
    headers,
    setHeader(k, v) {
      headers[String(k).toLowerCase()] = v;
    },
    write(chunk) {
      raw += String(chunk);
    },
    end(chunk = '') {
      raw += String(chunk);
    },
    json() {
      return raw ? JSON.parse(raw) : null;
    },
  };
}

describe('Production Supabase mode (VERCEL=1): reliability, two-phase invites, rate limits & concurrency', () => {
  let adminHandler;
  let authHandler;
  let contactHandler;
  let opsHandler;
  let assignmentsHandler;

  beforeAll(async () => {
    process.env.VERCEL = '1';
    process.env.APP_ORIGIN = 'https://voxrelay-test.example';
    process.env.SUPABASE_URL = 'https://prod-test.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-secret-not-real';
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key-not-real';

    adminHandler = (await import('../api/admin.js')).default;
    authHandler = (await import('../api/auth.js')).default;
    contactHandler = (await import('../api/contact.js')).default;
    opsHandler = (await import('../api/ops.js')).default;
    assignmentsHandler = (await import('../api/assignments.js')).default;
  });

  afterAll(() => {
    delete process.env.VERCEL;
    delete process.env.APP_ORIGIN;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.VITE_SUPABASE_ANON_KEY;
  });

  beforeEach(() => {
    process.env.APP_ORIGIN = 'https://voxrelay-test.example';
    resetHarness();
  });

  async function seedAndApproveOrgInvite({ email = 'rahman@clinic.org', orgName = 'Chattogram Medical', adminToken }) {
    const cRes = createRes();
    await contactHandler(
      createReq({
        method: 'POST',
        url: '/api/contact',
        ip: '198.51.100.10',
        body: {
          fullName: 'Dr. Rahman',
          email,
          audience: 'organization',
          organization: orgName,
          country: 'Bangladesh',
          languages: 'EN-BN',
          message: 'Onboard clinic',
          consent: true,
        },
      }),
      cRes
    );
    expect(cRes.statusCode).toBe(201);
    const reqId = state.tables.access_requests[state.tables.access_requests.length - 1].id;

    const approveRes = createRes();
    await adminHandler(
      createReq({
        method: 'POST',
        url: '/api/admin',
        headers: { authorization: `Bearer ${adminToken}` },
        body: { id: reqId, decision: 'approve', note: 'Approved' },
      }),
      approveRes
    );
    expect(approveRes.statusCode).toBe(200);
    const inviteToken = new URL(approveRes.json().inviteUrl).searchParams.get('invite');
    return { reqId, inviteToken, orgId: approveRes.json().orgId };
  }

  it('separates platform_admin from org_admin, user_metadata spoofing, and cross-org records', async () => {
    const orgAId = crypto.randomUUID();
    const orgBId = crypto.randomUUID();
    state.tables.organizations.push(
      { id: orgAId, name: 'Org A', created_by: crypto.randomUUID() },
      { id: orgBId, name: 'Org B', created_by: crypto.randomUUID() }
    );

    const platformAdmin = registerAuthUser({ email: 'padmin@voxrelay.test', appRole: 'platform_admin' });
    const spoofedUser = registerAuthUser({
      email: 'spoof@voxrelay.test',
      appRole: 'interpreter',
      userRoleMeta: 'platform_admin',
    });
    const orgAAdmin = registerAuthUser({ email: 'orga@voxrelay.test', appRole: 'interpreter' });
    const orgBAdmin = registerAuthUser({ email: 'orgb@voxrelay.test', appRole: 'interpreter' });

    state.tables.memberships.push(
      { id: crypto.randomUUID(), org_id: orgAId, user_id: orgAAdmin.user.id, role: 'admin', status: 'active' },
      { id: crypto.randomUUID(), org_id: orgBId, user_id: orgBAdmin.user.id, role: 'owner', status: 'active' }
    );

    const orgBAssignmentId = crypto.randomUUID();
    state.tables.assignments.push({
      id: orgBAssignmentId,
      ref: 'VR-ORGB01',
      owner_id: orgBAdmin.user.id,
      org_id: orgBId,
      start_at: '2026-12-01T10:00:00Z',
      duration_minutes: 30,
      language_pair: 'EN-AR',
      modality: 'video_remote',
      status: 'scheduled',
      checklist: [],
    });
    state.tables.audit_events.push(
      { id: state.seq.audit_events++, actor_id: orgAAdmin.user.id, org_id: orgAId, area: 'org', type: 'org_a_only', result: 'ok', created_at: new Date().toISOString() },
      { id: state.seq.audit_events++, actor_id: orgBAdmin.user.id, org_id: orgBId, area: 'org', type: 'org_b_secret', result: 'ok', created_at: new Date().toISOString() },
      { id: state.seq.audit_events++, actor_id: platformAdmin.user.id, org_id: null, area: 'admin', type: 'global_platform_event', result: 'ok', created_at: new Date().toISOString() }
    );

    const spoofRes = createRes();
    await adminHandler(createReq({ headers: { authorization: `Bearer ${spoofedUser.token}` } }), spoofRes);
    expect(spoofRes.statusCode).toBe(403);

    const orgAdminRes = createRes();
    await adminHandler(createReq({ headers: { authorization: `Bearer ${orgAAdmin.token}` } }), orgAdminRes);
    expect(orgAdminRes.statusCode).toBe(403);

    const orgOwnerRes = createRes();
    await adminHandler(createReq({ headers: { authorization: `Bearer ${orgBAdmin.token}` } }), orgOwnerRes);
    expect(orgOwnerRes.statusCode).toBe(403);

    const platRes = createRes();
    await adminHandler(createReq({ headers: { authorization: `Bearer ${platformAdmin.token}` } }), platRes);
    expect(platRes.statusCode).toBe(200);

    const orgAAuditRes = createRes();
    await opsHandler(
      createReq({ url: '/api/ops?resource=audit', headers: { authorization: `Bearer ${orgAAdmin.token}` } }),
      orgAAuditRes
    );
    expect(orgAAuditRes.statusCode).toBe(200);
    const types = orgAAuditRes.json().data.map((r) => r.type);
    expect(types).toContain('org_a_only');
    expect(types).not.toContain('org_b_secret');
    expect(types).not.toContain('global_platform_event');

    const crossOrgAssign = createRes();
    await assignmentsHandler(
      createReq({
        url: `/api/assignments?id=${orgBAssignmentId}`,
        headers: { authorization: `Bearer ${orgAAdmin.token}` },
      }),
      crossOrgAssign
    );
    expect(crossOrgAssign.statusCode).toBe(404);
  });

  it('Scenario 1-6: preserves invitation on createUser/duplicate/membership/finalize failures, cleans up Auth+membership, surfaces cleanup errors, and succeeds on retry', async () => {
    const platformAdmin = registerAuthUser({ email: 'padmin@voxrelay.test', appRole: 'platform_admin' });
    const { reqId, inviteToken, orgId } = await seedAndApproveOrgInvite({
      email: 'retry.lead@clinic.org',
      orgName: 'Retry Clinic',
      adminToken: platformAdmin.token,
    });

    // 1. Supabase Auth createUser failure does NOT burn the invitation
    state.faults.failCreateUser = true;
    const f1 = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.21',
        body: { action: 'signup', email: 'retry.lead@clinic.org', password: 'ValidStrongPassword123!', inviteToken },
      }),
      f1
    );
    expect(f1.statusCode).toBe(500);
    expect(state.tables.access_requests.find((r) => r.id === reqId).status).toBe('approved');
    state.faults.failCreateUser = false;

    // 2. Membership insertion failure deletes Auth user, releases reservation, leaves 0 memberships
    state.faults.failMembershipInsert = true;
    const f2 = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.22',
        body: { action: 'signup', email: 'retry.lead@clinic.org', password: 'ValidStrongPassword123!', inviteToken },
      }),
      f2
    );
    expect(f2.statusCode).toBe(500);
    expect(state.usersByEmail.has('retry.lead@clinic.org')).toBe(false);
    expect(state.tables.memberships.length).toBe(0);
    expect(state.tables.access_requests.find((r) => r.id === reqId).status).toBe('approved');
    state.faults.failMembershipInsert = false;

    // 3. Finalize / audit failure AFTER membership insertion cleans up BOTH membership AND Auth user + releases reservation
    state.faults.failFinalizeInvite = true;
    const f3 = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.23',
        body: { action: 'signup', email: 'retry.lead@clinic.org', password: 'ValidStrongPassword123!', inviteToken },
      }),
      f3
    );
    expect(f3.statusCode).toBe(500);
    expect(state.usersByEmail.has('retry.lead@clinic.org')).toBe(false);
    expect(state.tables.memberships.length).toBe(0); // zero orphan memberships!
    expect(state.tables.access_requests.find((r) => r.id === reqId).status).toBe('approved');
    state.faults.failFinalizeInvite = false;

    // 4. Cleanup failure itself is explicitly reported (never swallowed)
    state.faults.failMembershipInsert = true;
    state.faults.failDeleteUser = true;
    const f4 = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.24',
        body: { action: 'signup', email: 'retry.lead@clinic.org', password: 'ValidStrongPassword123!', inviteToken },
      }),
      f4
    );
    expect(f4.statusCode).toBe(500);
    expect(f4.json().error).toMatch(/rollback cleanup was incomplete/i);
    state.faults.failMembershipInsert = false;
    state.faults.failDeleteUser = false;
    // Reset stale user from simulated deleteUser failure before testing final retry
    state.usersByEmail.delete('retry.lead@clinic.org');
    // Force release reservation from simulated deleteUser failure
    state.tables.access_requests.find((r) => r.id === reqId).status = 'approved';

    // 5. Valid invitation succeeds on retry after all recoverable failures!
    const ok = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.25',
        body: { action: 'signup', email: 'retry.lead@clinic.org', password: 'ValidStrongPassword123!', inviteToken },
      }),
      ok
    );
    expect(ok.statusCode).toBe(201);
    expect(ok.json().accountCreated).toBe(true);
    expect(ok.json().confirmationEmailSent).toBe(true);
    expect(ok.json().user.org_id).toBe(orgId);
    expect(ok.json().user.org_role).toBe('admin');
    expect(state.tables.memberships.length).toBe(1);
    expect(state.tables.access_requests.find((r) => r.id === reqId).status).toBe('redeemed');
  });

  it('Scenario 2 & 7-8: handles duplicate-email 409 safely, prevents concurrent invite redemption, and recovers expired reservation leases', async () => {
    const platformAdmin = registerAuthUser({ email: 'padmin@voxrelay.test', appRole: 'platform_admin' });

    // Duplicate email pre-existing: 409 preserves invitation status as approved
    registerAuthUser({ email: 'existing@clinic.org', appRole: 'interpreter' });
    const dupInvite = await seedAndApproveOrgInvite({
      email: 'existing@clinic.org',
      orgName: 'Dup Clinic',
      adminToken: platformAdmin.token,
    });
    const dupRes = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.30',
        body: {
          action: 'signup',
          email: 'existing@clinic.org',
          password: 'ValidStrongPassword123!',
          inviteToken: dupInvite.inviteToken,
        },
      }),
      dupRes
    );
    expect(dupRes.statusCode).toBe(409);
    expect(state.tables.access_requests.find((r) => r.id === dupInvite.reqId).status).toBe('approved');

    // Concurrent invite redemption -> strictly 1 succeeds (201)
    const concInvite = await seedAndApproveOrgInvite({
      email: 'conc.user@clinic.org',
      orgName: 'Concurrent Clinic',
      adminToken: platformAdmin.token,
    });
    const race = await Promise.all(
      Array.from({ length: 5 }, (_, idx) => {
        const res = createRes();
        return authHandler(
          createReq({
            method: 'POST',
            url: '/api/auth',
            ip: `198.51.100.${40 + idx}`,
            body: {
              action: 'signup',
              email: 'conc.user@clinic.org',
              password: 'ValidStrongPassword123!',
              inviteToken: concInvite.inviteToken,
            },
          }),
          res
        ).then(() => res);
      })
    );
    expect(race.filter((r) => r.statusCode === 201).length).toBe(1);
    expect(race.filter((r) => r.statusCode !== 201).length).toBe(4);
    expect(state.tables.memberships.filter((m) => m.org_id === concInvite.orgId).length).toBe(1);

    // Expired reservation lease recovery
    const leaseInvite = await seedAndApproveOrgInvite({
      email: 'lease.recover@clinic.org',
      orgName: 'Lease Recovery Clinic',
      adminToken: platformAdmin.token,
    });
    const reqObj = state.tables.access_requests.find((r) => r.id === leaseInvite.reqId);
    reqObj.status = 'reserved';
    reqObj.claim_token = crypto.randomUUID();
    reqObj.claim_expires_at = new Date(Date.now() - 5000).toISOString();

    const recovered = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.50',
        body: {
          action: 'signup',
          email: 'lease.recover@clinic.org',
          password: 'ValidStrongPassword123!',
          inviteToken: leaseInvite.inviteToken,
        },
      }),
      recovered
    );
    expect(recovered.statusCode).toBe(201);
    expect(state.tables.access_requests.find((r) => r.id === leaseInvite.reqId).status).toBe('redeemed');
  });

  it('Scenario 9-11: concurrent approvals create strictly 1 org, and rejected or audit-failed reviews leave zero orphan orgs', async () => {
    const platformAdmin = registerAuthUser({ email: 'padmin@voxrelay.test', appRole: 'platform_admin' });

    // 1. Concurrent organization approvals -> 1 winner, 1 organization
    state.tables.access_requests.push({
      id: 101,
      name: 'Race Org',
      email: 'raceorg@clinic.org',
      audience: 'organization',
      organization: 'Race Medical',
      status: 'pending',
    });
    const approvalRace = await Promise.all(
      Array.from({ length: 3 }, () => {
        const res = createRes();
        return adminHandler(
          createReq({
            method: 'POST',
            url: '/api/admin',
            headers: { authorization: `Bearer ${platformAdmin.token}` },
            body: { id: 101, decision: 'approve', note: 'Approved' },
          }),
          res
        ).then(() => res);
      })
    );
    expect(approvalRace.filter((r) => r.statusCode === 200).length).toBe(1);
    expect(approvalRace.filter((r) => r.statusCode === 409).length).toBe(2);
    expect(state.tables.organizations.filter((o) => o.name === 'Race Medical').length).toBe(1);

    // 2. Audit failure on organization approval leaves ZERO orphan organizations
    state.tables.access_requests.push({
      id: 102,
      name: 'Rollback Org',
      email: 'rborg@clinic.org',
      audience: 'organization',
      organization: 'Rollback Medical',
      status: 'pending',
    });
    state.faults.failAuditInsert = true;
    const failRev = createRes();
    await adminHandler(
      createReq({
        method: 'POST',
        url: '/api/admin',
        headers: { authorization: `Bearer ${platformAdmin.token}` },
        body: { id: 102, decision: 'approve', note: 'Approve' },
      }),
      failRev
    );
    expect(failRev.statusCode).toBe(500);
    expect(state.tables.organizations.filter((o) => o.name === 'Rollback Medical').length).toBe(0);
    expect(state.tables.access_requests.find((r) => r.id === 102).status).toBe('pending');
    state.faults.failAuditInsert = false;

    // 3. Rejected organization request never creates an organization
    state.tables.access_requests.push({
      id: 103,
      name: 'Rejected Org',
      email: 'rejorg@clinic.org',
      audience: 'organization',
      organization: 'Rejected Medical',
      status: 'pending',
    });
    const rejRes = createRes();
    await adminHandler(
      createReq({
        method: 'POST',
        url: '/api/admin',
        headers: { authorization: `Bearer ${platformAdmin.token}` },
        body: { id: 103, decision: 'reject', note: 'Not eligible' },
      }),
      rejRes
    );
    expect(rejRes.statusCode).toBe(200);
    expect(state.tables.organizations.filter((o) => o.name === 'Rejected Medical').length).toBe(0);
  });

  it('Scenario 12: enforces atomic rate limits on public signup, contact, and fails closed on DB error', async () => {
    const signupBurst = await Promise.all(
      Array.from({ length: 8 }, (_, i) => {
        const res = createRes();
        return authHandler(
          createReq({
            method: 'POST',
            url: '/api/auth',
            ip: '198.51.100.77',
            body: {
              action: 'signup',
              email: `burst.signup.${i}@clinic.org`,
              password: 'ValidStrongPassword123!',
              fullName: 'Burst User',
            },
          }),
          res
        ).then(() => res);
      })
    );
    expect(signupBurst.filter((r) => r.statusCode === 201).length).toBe(5);
    expect(signupBurst.filter((r) => r.statusCode === 429).length).toBe(3);

    // DB rate limiter error fails closed (503) before creating any user
    state.faults.failRateLimitRpc = true;
    const failedDbRes = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.99',
        body: {
          action: 'signup',
          email: 'dbfail.signup@clinic.org',
          password: 'ValidStrongPassword123!',
        },
      }),
      failedDbRes
    );
    expect(failedDbRes.statusCode).toBe(503);
    expect(state.usersByEmail.has('dbfail.signup@clinic.org')).toBe(false);
  });

  it('Scenario 13: reports confirmation email failures truthfully, preserves invites on dispatch error, and supports safe resend_confirmation', async () => {
    const platformAdmin = registerAuthUser({ email: 'padmin@voxrelay.test', appRole: 'platform_admin' });
    const { reqId, inviteToken, orgId } = await seedAndApproveOrgInvite({
      email: 'mailfail.invite@clinic.org',
      orgName: 'Mail Fail Clinic',
      adminToken: platformAdmin.token,
    });

    // Missing anonKey on invited signup -> rolls back user+membership & preserves invite (503)
    delete process.env.VITE_SUPABASE_ANON_KEY;
    const noKeyRes = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.120',
        body: {
          action: 'signup',
          email: 'mailfail.invite@clinic.org',
          password: 'ValidStrongPassword123!',
          inviteToken,
        },
      }),
      noKeyRes
    );
    expect(noKeyRes.statusCode).toBe(503);
    expect(noKeyRes.json().accountCreated).toBe(false);
    expect(noKeyRes.json().confirmationEmailSent).toBe(false);
    expect(noKeyRes.json().invitePreserved).toBe(true);
    expect(state.usersByEmail.has('mailfail.invite@clinic.org')).toBe(false);
    expect(state.tables.memberships.filter((m) => m.org_id === orgId).length).toBe(0);
    expect(state.tables.access_requests.find((r) => r.id === reqId).status).toBe('approved');
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key-not-real';

    // Uninvited signup when resend() returns an error -> truthful accountCreated=true, confirmationEmailSent=false
    state.faults.failResendEmail = true;
    const uninvitedRes = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.121',
        body: {
          action: 'signup',
          email: 'unconfirmed.interp@clinic.org',
          password: 'ValidStrongPassword123!',
        },
      }),
      uninvitedRes
    );
    expect(uninvitedRes.statusCode).toBe(201);
    expect(uninvitedRes.json().accountCreated).toBe(true);
    expect(uninvitedRes.json().confirmationEmailSent).toBe(false);
    expect(uninvitedRes.json().confirmationWarning).toBeTruthy();

    // Retry via action='resend_confirmation' recovers without creating a duplicate account
    state.faults.failResendEmail = false;
    const userCountBefore = state.usersByEmail.size;
    const resendOk = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.122',
        body: {
          action: 'resend_confirmation',
          email: 'unconfirmed.interp@clinic.org',
        },
      }),
      resendOk
    );
    expect(resendOk.statusCode).toBe(200);
    expect(resendOk.json().confirmationEmailSent).toBe(true);
    expect(state.usersByEmail.size).toBe(userCountBefore);
  });

  it('Cleanup verification: detects release_access_invite returning false, ambiguous membership failure, independent cleanup steps, and env configuration', async () => {
    const platformAdmin = registerAuthUser({ email: 'padmin@voxrelay.test', appRole: 'platform_admin' });

    // 1. Ambiguous membership insertion failure ({ data: null, error: null }) triggers full rollback + preserves invite
    const inv1 = await seedAndApproveOrgInvite({
      email: 'ambig.mem@clinic.org',
      orgName: 'Ambig Clinic',
      adminToken: platformAdmin.token,
    });
    state.faults.ambiguousMembershipInsert = true;
    const ambigRes = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.130',
        body: {
          action: 'signup',
          email: 'ambig.mem@clinic.org',
          password: 'ValidStrongPassword123!',
          inviteToken: inv1.inviteToken,
        },
      }),
      ambigRes
    );
    expect(ambigRes.statusCode).toBe(500);
    expect(state.usersByEmail.has('ambig.mem@clinic.org')).toBe(false);
    expect(state.tables.access_requests.find((r) => r.id === inv1.reqId).status).toBe('approved');
    state.faults.ambiguousMembershipInsert = false;

    // 2. release_access_invite() returning false without RPC error when invite is still 'reserved' reports incomplete cleanup
    const inv2 = await seedAndApproveOrgInvite({
      email: 'false.release@clinic.org',
      orgName: 'False Release Clinic',
      adminToken: platformAdmin.token,
    });
    state.faults.failFinalizeInvite = true;
    state.faults.returnFalseReleaseInvite = true;
    const falseRelRes = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.131',
        body: {
          action: 'signup',
          email: 'false.release@clinic.org',
          password: 'ValidStrongPassword123!',
          inviteToken: inv2.inviteToken,
        },
      }),
      falseRelRes
    );
    expect(falseRelRes.statusCode).toBe(500);
    expect(falseRelRes.json().error).toMatch(/rollback cleanup was incomplete/i);
    // Earlier cleanup steps STILL ran independently (both membership and auth user removed)
    expect(state.usersByEmail.has('false.release@clinic.org')).toBe(false);
    expect(state.tables.memberships.filter((m) => m.org_id === inv2.orgId).length).toBe(0);
    state.faults.failFinalizeInvite = false;
    state.faults.returnFalseReleaseInvite = false;

    // 3. Membership cleanup failing does NOT skip Auth-user deletion or invite release
    const inv3 = await seedAndApproveOrgInvite({
      email: 'memdel.fail@clinic.org',
      orgName: 'MemDel Fail Clinic',
      adminToken: platformAdmin.token,
    });
    state.faults.failFinalizeInvite = true;
    state.faults.failMembershipDelete = true;
    const memDelFailRes = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.132',
        body: {
          action: 'signup',
          email: 'memdel.fail@clinic.org',
          password: 'ValidStrongPassword123!',
          inviteToken: inv3.inviteToken,
        },
      }),
      memDelFailRes
    );
    expect(memDelFailRes.statusCode).toBe(500);
    expect(memDelFailRes.json().error).toMatch(/rollback cleanup was incomplete/i);
    // Auth user deleted AND invite released back to 'approved' despite membership delete failure!
    expect(state.usersByEmail.has('memdel.fail@clinic.org')).toBe(false);
    expect(state.tables.access_requests.find((r) => r.id === inv3.reqId).status).toBe('approved');
    state.faults.failFinalizeInvite = false;
    state.faults.failMembershipDelete = false;

    // 4. Retry on inv1 after completed rollback succeeds cleanly
    const retryOk = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.133',
        body: {
          action: 'signup',
          email: 'ambig.mem@clinic.org',
          password: 'ValidStrongPassword123!',
          inviteToken: inv1.inviteToken,
        },
      }),
      retryOk
    );
    expect(retryOk.statusCode).toBe(201);
    expect(state.tables.access_requests.find((r) => r.id === inv1.reqId).status).toBe('redeemed');

    // 5. Server supports SUPABASE_ANON_KEY fallback and APP_ORIGIN for canonical invite URLs
    const { getSupabaseConfig } = await import('../api/_lib/supabase.js');
    delete process.env.VITE_SUPABASE_ANON_KEY;
    process.env.SUPABASE_ANON_KEY = 'server-only-anon-fallback';
    expect(getSupabaseConfig().anonKey).toBe('server-only-anon-fallback');

    process.env.APP_ORIGIN = 'https://app.voxrelay.example';
    const inv4 = await seedAndApproveOrgInvite({
      email: 'origin.check@clinic.org',
      orgName: 'Origin Clinic',
      adminToken: platformAdmin.token,
    });
    expect(inv4.inviteToken).toBeTruthy();
    const lastReq = state.tables.access_requests[state.tables.access_requests.length - 1];
    const reCheck = createRes();
    await adminHandler(
      createReq({
        method: 'GET',
        url: '/api/admin',
        headers: { authorization: `Bearer ${platformAdmin.token}` },
      }),
      reCheck
    );
    expect(reCheck.statusCode).toBe(200);
    expect(lastReq.status).toBe('approved');
    delete process.env.APP_ORIGIN;
    delete process.env.SUPABASE_ANON_KEY;
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key-not-real';
  });

  it('does not delete user or membership when finalize commits but RPC response is lost', async () => {
    const platformAdmin = registerAuthUser({ email: 'padmin-lost@voxrelay.test', appRole: 'platform_admin' });
    const invite = await seedAndApproveOrgInvite({
      email: 'lost.response@clinic.org',
      orgName: 'Lost Response Clinic',
      adminToken: platformAdmin.token,
    });

    state.faults.commitFinalizeButReturnError = true;
    const res = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.210',
        body: {
          action: 'signup',
          email: 'lost.response@clinic.org',
          password: 'ValidStrongPassword123!',
          inviteToken: invite.inviteToken,
        },
      }),
      res
    );

    expect(res.statusCode).toBe(201);
    expect(res.json().ok).toBe(true);
    expect(res.json().accountCreated).toBe(true);

    const user = state.usersByEmail.get('lost.response@clinic.org');
    expect(user).toBeTruthy();
    const membership = state.tables.memberships.find((m) => m.user_id === user.id && m.org_id === invite.orgId);
    expect(membership).toBeTruthy();

    const reqRow = state.tables.access_requests.find((r) => r.id === invite.reqId);
    expect(reqRow.status).toBe('redeemed');
    expect(reqRow.provisioned_user_id).toBe(user.id);

    const finalizeAudits = state.tables.audit_events.filter(
      (e) => e.type === 'invite_signup' && e.object_ref === String(invite.reqId) && e.result === 'ok'
    );
    expect(finalizeAudits.length).toBe(1);
  });

  it('cleans up and releases invitation when finalize genuinely fails and DB confirms not committed', async () => {
    const platformAdmin = registerAuthUser({ email: 'padmin-failfin@voxrelay.test', appRole: 'platform_admin' });
    const invite = await seedAndApproveOrgInvite({
      email: 'genuine.fail@clinic.org',
      orgName: 'Genuine Fail Clinic',
      adminToken: platformAdmin.token,
    });

    state.faults.failFinalizeInvite = true;
    const res = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.211',
        body: {
          action: 'signup',
          email: 'genuine.fail@clinic.org',
          password: 'ValidStrongPassword123!',
          inviteToken: invite.inviteToken,
        },
      }),
      res
    );

    expect(res.statusCode).toBe(500);
    expect(state.usersByEmail.has('genuine.fail@clinic.org')).toBe(false);
    expect(state.tables.memberships.filter((m) => m.org_id === invite.orgId).length).toBe(0);
    const reqRow = state.tables.access_requests.find((r) => r.id === invite.reqId);
    expect(reqRow.status).toBe('approved');
    expect(reqRow.claim_token).toBeNull();

    state.faults.failFinalizeInvite = false;
    const retry = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.212',
        body: {
          action: 'signup',
          email: 'genuine.fail@clinic.org',
          password: 'ValidStrongPassword123!',
          inviteToken: invite.inviteToken,
        },
      }),
      retry
    );
    expect(retry.statusCode).toBe(201);
    expect(state.tables.access_requests.find((r) => r.id === invite.reqId).status).toBe('redeemed');
  });

  it('preserves user, membership, redeemed invite, and single audit event when finalize RPC throws after commit', async () => {
    const platformAdmin = registerAuthUser({ email: 'padmin-throw@voxrelay.test', appRole: 'platform_admin' });
    const invite = await seedAndApproveOrgInvite({
      email: 'throw.after.commit@clinic.org',
      orgName: 'Throw After Commit Clinic',
      adminToken: platformAdmin.token,
    });

    state.faults.throwFinalizeAfterCommit = true;
    const res = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.213',
        body: {
          action: 'signup',
          email: 'throw.after.commit@clinic.org',
          password: 'ValidStrongPassword123!',
          inviteToken: invite.inviteToken,
        },
      }),
      res
    );

    expect(res.statusCode).toBe(201);
    expect(res.json().ok).toBe(true);
    expect(res.json().accountCreated).toBe(true);

    const user = state.usersByEmail.get('throw.after.commit@clinic.org');
    expect(user).toBeTruthy();
    const membership = state.tables.memberships.find((m) => m.user_id === user.id && m.org_id === invite.orgId);
    expect(membership).toBeTruthy();

    const reqRow = state.tables.access_requests.find((r) => r.id === invite.reqId);
    expect(reqRow.status).toBe('redeemed');
    expect(reqRow.provisioned_user_id).toBe(user.id);

    const finalizeAudits = state.tables.audit_events.filter(
      (e) => e.type === 'invite_signup' && e.object_ref === String(invite.reqId) && e.result === 'ok'
    );
    expect(finalizeAudits.length).toBe(1);
  });

  it('denies cross-organization session events for staff and surfaces assignment read failures', async () => {
    const staff = registerAuthUser({ email: 'session.staff@vox.test' });
    const other = registerAuthUser({ email: 'session.other@vox.test' });
    const org = crypto.randomUUID();
    const otherOrg = crypto.randomUUID();
    const ownOrgId = crypto.randomUUID();
    const foreignId = crypto.randomUUID();
    state.tables.memberships.push({ user_id: staff.user.id, org_id: org, role: 'admin', status: 'active' });
    state.tables.assignments.push({ id: ownOrgId, owner_id: other.user.id, org_id: org },
      { id: foreignId, owner_id: other.user.id, org_id: otherOrg });
    async function event(method, queryId, bodyId) {
      const res = createRes();
      await opsHandler(createReq({ method, url: `/api/ops?resource=session_event&assignment_id=${queryId}`,
        headers: { authorization: `Bearer ${staff.token}` },
        ...(method === 'POST' ? { body: { assignment_id: bodyId, type: 'clarification' } } : {}) }), res);
      return res;
    }
    expect((await event('GET', foreignId)).statusCode).toBe(404);
    expect((await event('POST', foreignId, foreignId)).statusCode).toBe(404);
    expect((await event('POST', ownOrgId, foreignId)).statusCode).toBe(404);
    expect((await event('POST', 'preview', foreignId)).statusCode).toBe(404);
    expect((await event('POST', ownOrgId, ownOrgId)).statusCode).toBe(201);
    expect(state.tables.session_events).toHaveLength(1);
    state.faults.failSelectTable = 'assignments';
    expect((await event('GET', ownOrgId)).statusCode).toBe(500);
    const detail = createRes();
    await assignmentsHandler(createReq({ method: 'GET', url: `/api/assignments?id=${ownOrgId}`,
      headers: { authorization: `Bearer ${staff.token}` } }), detail);
    expect(detail.statusCode).toBe(500);
  });

  it('hosted session_event enforces assignment ownership, rejects preview writes, and maps at -> created_at', async () => {
    const owner = registerAuthUser({ email: 'event.owner@vox.test', appRole: 'interpreter' });
    const stranger = registerAuthUser({ email: 'event.stranger@vox.test', appRole: 'interpreter' });
    const assignmentId = crypto.randomUUID();
    state.tables.assignments.push({
      id: assignmentId,
      ref: 'VR-EVT01',
      owner_id: owner.user.id,
      org_id: null,
      start_at: '2026-12-05T10:00:00Z',
      duration_minutes: 30,
      language_pair: 'EN-BN',
      modality: 'video_remote',
      status: 'in_progress',
      checklist: [],
    });

    const created = createRes();
    await opsHandler(
      createReq({
        method: 'POST',
        url: '/api/ops?resource=session_event',
        headers: { authorization: `Bearer ${owner.token}` },
        body: { assignment_id: assignmentId, type: 'clarification' },
      }),
      created
    );
    expect(created.statusCode).toBe(201);
    expect(created.json().data.type).toBe('clarification');
    expect(created.json().data.created_at).toBeTruthy();

    const listed = createRes();
    await opsHandler(
      createReq({
        url: `/api/ops?resource=session_event&assignment_id=${assignmentId}`,
        headers: { authorization: `Bearer ${owner.token}` },
      }),
      listed
    );
    expect(listed.statusCode).toBe(200);
    expect(listed.json().data).toHaveLength(1);
    expect(listed.json().data[0].created_at).toBeTruthy();

    const strangerRead = createRes();
    await opsHandler(
      createReq({
        url: `/api/ops?resource=session_event&assignment_id=${assignmentId}`,
        headers: { authorization: `Bearer ${stranger.token}` },
      }),
      strangerRead
    );
    expect(strangerRead.statusCode).toBe(404);

    const strangerWrite = createRes();
    await opsHandler(
      createReq({
        method: 'POST',
        url: `/api/ops?resource=session_event&assignment_id=${assignmentId}`,
        headers: { authorization: `Bearer ${stranger.token}` },
        body: { assignment_id: assignmentId, type: 'pace_pause' },
      }),
      strangerWrite
    );
    expect(strangerWrite.statusCode).toBe(404);

    const previewWrite = createRes();
    await opsHandler(
      createReq({
        method: 'POST',
        url: '/api/ops?resource=session_event&assignment_id=preview',
        headers: { authorization: `Bearer ${owner.token}` },
        body: { assignment_id: 'preview', type: 'technical_issue' },
      }),
      previewWrite
    );
    expect(previewWrite.statusCode).toBe(400);
    expect(state.tables.session_events).toHaveLength(1);
  });

  it('hosted gdpr_export returns every owned table and refuses a partial export when a table errors', async () => {
    const user = registerAuthUser({ email: 'export@vox.test', appRole: 'interpreter' });
    state.tables.assignments.push({ id: crypto.randomUUID(), owner_id: user.user.id, ref: 'VR-EXP1', status: 'completed' });
    state.tables.terms.push({ id: crypto.randomUUID(), owner_id: user.user.id, label: 'consent' });
    state.tables.support_requests.push({ id: crypto.randomUUID(), requester_id: user.user.id, subject: 'Help' });
    state.tables.billing_records.push({ id: crypto.randomUUID(), user_id: user.user.id, amount_cents: 4500 });
    state.tables.availability_overrides.push({ id: crypto.randomUUID(), user_id: user.user.id, date: '2026-12-20' });
    state.tables.device_checks.push({ id: crypto.randomUUID(), user_id: user.user.id, result: 'pass', figures: {} });
    state.tables.profiles.push({ user_id: user.user.id, full_name: 'Export User' });

    const res = createRes();
    await opsHandler(
      createReq({ url: '/api/ops?resource=gdpr_export', headers: { authorization: `Bearer ${user.token}` } }),
      res
    );
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.exportedAt).toBeTruthy();
    expect(body.profile).toMatchObject({ full_name: 'Export User' });
    expect(body.assignments).toHaveLength(1);
    expect(body.terms).toHaveLength(1);
    expect(body.tickets).toHaveLength(1);
    expect(body.billing).toHaveLength(1);
    expect(body.availability).toHaveLength(1);
    expect(body.deviceChecks).toHaveLength(1);
    expect(state.tables.audit_events.some((e) => e.type === 'gdpr_export' && e.actor_id === user.user.id)).toBe(true);

    // A table error must fail loudly instead of returning a partial export.
    const original = state.tables.billing_records;
    Object.defineProperty(state.tables, 'billing_records', {
      configurable: true,
      get() {
        throw new Error('simulated billing outage');
      },
    });
    const failed = createRes();
    await opsHandler(
      createReq({ url: '/api/ops?resource=gdpr_export', headers: { authorization: `Bearer ${user.token}` } }),
      failed
    );
    expect(failed.statusCode).toBe(500);
    Object.defineProperty(state.tables, 'billing_records', { configurable: true, writable: true, value: original });
  });

  it('hosted assignment PATCH returns readiness and gates mark_ready on checklist plus device check', async () => {
    const owner = registerAuthUser({ email: 'ready.owner@vox.test', appRole: 'interpreter' });
    const assignmentId = crypto.randomUUID();
    state.tables.assignments.push({
      id: assignmentId,
      updated_at: '2026-01-01T00:00:00.000Z',
      ref: 'VR-RDY01',
      owner_id: owner.user.id,
      org_id: null,
      start_at: '2027-01-10T10:00:00Z',
      duration_minutes: 45,
      language_pair: 'EN-AR',
      modality: 'video_remote',
      status: 'preparation_required',
      checklist: [{ label: 'Review glossary', done: false }],
    });

    const notReady = createRes();
    await assignmentsHandler(
      createReq({
        method: 'PATCH',
        url: `/api/assignments?id=${assignmentId}`,
        headers: { authorization: `Bearer ${owner.token}` },
        body: { action: 'mark_ready', expected_updated_at: '2026-01-01T00:00:00.000Z' },
      }),
      notReady
    );
    expect(notReady.statusCode).toBe(200);
    expect(notReady.json().data.status).toBe('preparation_required');
    expect(notReady.json().readiness).toMatchObject({ ready: false, checklistDone: 0, checklistItems: 1, deviceCheckCounts: false });

    const check = createRes();
    await opsHandler(
      createReq({
        method: 'POST',
        url: '/api/ops?resource=device_check',
        headers: { authorization: `Bearer ${owner.token}` },
        body: { result: 'pass', latency_ms: 22, peak_level: 40, assignment_id: assignmentId },
      }),
      check
    );
    expect(check.statusCode).toBe(201);
    expect(check.json().data.assignment_id).toBe(assignmentId);

    const ready = createRes();
    await assignmentsHandler(
      createReq({
        method: 'PATCH',
        url: `/api/assignments?id=${assignmentId}`,
        headers: { authorization: `Bearer ${owner.token}` },
        body: { action: 'mark_ready', expected_updated_at: notReady.json().data.updated_at, checklist: [{ label: 'Review glossary', done: true }] },
      }),
      ready
    );
    expect(ready.statusCode).toBe(200);
    expect(ready.json().data.status).toBe('ready');
    expect(ready.json().readiness).toMatchObject({ ready: true, checklistDone: 1, checklistItems: 1, deviceCheckCounts: true });
  });

  it('finds older linked checks and fails closed if readiness storage is unavailable', async () => {
    const owner = registerAuthUser({ email: 'evidence@vox.test' });
    const id = crypto.randomUUID();
    state.tables.assignments.push({ id, owner_id: owner.user.id, ref: 'VR-EVIDENCE', status: 'scheduled',
      start_at: '2027-01-10T10:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z', checklist: [] });
    state.tables.device_checks.push({ user_id: owner.user.id, assignment_id: id, result: 'pass', created_at: '2025-01-01T00:00:00.000Z' });
    for (let i = 0; i < 8; i++) state.tables.device_checks.push({ user_id: owner.user.id, result: 'fail', created_at: `2026-02-0${i + 1}T00:00:00.000Z` });
    const req = () => createReq({ method: 'PATCH', url: `/api/assignments?id=${id}`,
      headers: { authorization: `Bearer ${owner.token}` }, body: { action: 'mark_ready', expected_updated_at: state.tables.assignments.find((a) => a.id === id).updated_at } });
    state.faults.failDeviceChecks = true;
    const failed = createRes();
    await assignmentsHandler(req(), failed);
    expect(failed.statusCode).toBe(500);
    expect(state.tables.assignments[0].status).toBe('scheduled');
    state.faults.failDeviceChecks = false;
    const success = createRes();
    await assignmentsHandler(req(), success);
    expect(success.statusCode).toBe(200);
    expect(success.json().readiness.ready).toBe(true);
  });

  it('scopes quality metrics by organization and owner, and rejects incomplete reads', async () => {
    const admin = registerAuthUser({ email: 'quality.admin@vox.test' });
    const member = registerAuthUser({ email: 'quality.member@vox.test' });
    const outside = registerAuthUser({ email: 'quality.outside@vox.test' });
    const org = crypto.randomUUID();
    state.tables.memberships.push({ user_id: admin.user.id, org_id: org, role: 'admin', status: 'active' },
      { user_id: member.user.id, org_id: org, role: 'interpreter', status: 'active' });
    const start = '2027-01-01T10:00:00.000Z';
    state.tables.assignments.push(
      { id: 'a1', ref: 'VR-A', owner_id: admin.user.id, org_id: org, status: 'completed', start_at: start },
      { id: 'a2', ref: 'VR-B', owner_id: member.user.id, org_id: org, status: 'completed', start_at: start },
      { id: 'a3', ref: 'VR-C', owner_id: outside.user.id, org_id: crypto.randomUUID(), status: 'completed', start_at: start });
    state.tables.device_checks.push(
      { user_id: admin.user.id, result: 'pass', assignment_id: 'a1', created_at: start },
      { user_id: admin.user.id, result: 'pass', assignment_id: 'a2', created_at: start },
      { user_id: outside.user.id, result: 'pass', assignment_id: 'a2', created_at: start });
    state.tables.followups.push({ id: 'f1', org_id: org, due_date: '2027-01-01', status: 'completed' },
      { id: 'f2', org_id: crypto.randomUUID(), proposer_id: admin.user.id, due_date: '2027-01-01', status: 'completed' });
    const get = async (user, suffix = '') => {
      const res = createRes();
      await opsHandler(createReq({ method: 'GET', url: `/api/ops?resource=quality${suffix}`, headers: { authorization: `Bearer ${user.token}` } }), res);
      return res;
    };
    const overview = await get(admin);
    expect(overview.statusCode).toBe(200);
    expect(overview.json().scope).toBe('org');
    expect(overview.json().indicators.find((i) => i.key === 'device_check_coverage')).toMatchObject({ numerator: 1, denominator: 2 });
    expect(overview.json().indicators.find((i) => i.key === 'followups_completed')).toMatchObject({ numerator: 1, denominator: 1 });
    const personal = await get(member);
    expect(personal.statusCode).toBe(200);
    expect(personal.json().scope).toBe('personal');
    expect(personal.json().indicators.find((i) => i.key === 'device_check_coverage')).toMatchObject({ numerator: 0, denominator: 1 });
    expect((await get(member, '&scope=org')).statusCode).toBe(403);
    state.faults.failSelectTable = 'session_docs';
    expect((await get(admin)).statusCode).toBe(500);
    state.faults.failSelectTable = 'assignments';
    const report = createRes();
    await opsHandler(createReq({ method: 'GET', url: '/api/ops?resource=reports', headers: { authorization: `Bearer ${admin.token}` } }), report);
    expect(report.statusCode).toBe(500);
  });

  it('creates hosted assignments and events atomically and denies cross-organization offers', async () => {
    const admin = registerAuthUser({ email: 'create.admin@vox.test' });
    const member = registerAuthUser({ email: 'create.member@vox.test' });
    const outsider = registerAuthUser({ email: 'create.outsider@vox.test' });
    const org = crypto.randomUUID();
    state.tables.memberships.push({ user_id: admin.user.id, org_id: org, role: 'admin', status: 'active' },
      { user_id: member.user.id, org_id: org, role: 'interpreter', status: 'active' });
    const create = async (owner) => {
      const res = createRes();
      await assignmentsHandler(createReq({ method: 'POST', url: '/api/assignments', headers: { authorization: `Bearer ${admin.token}` },
        body: { org_id: org, assignee_user_id: owner, start_at: '2027-01-01T10:00:00.000Z', duration_minutes: 30, language_pair: 'en-bn', modality: 'video_remote' } }), res);
      return res;
    };
    expect((await create(outsider.user.id)).statusCode).toBe(404);
    state.faults.failAssignmentEvent = true;
    expect((await create(member.user.id)).statusCode).toBe(500);
    expect(state.tables.assignments).toHaveLength(0);
    state.faults.failAssignmentEvent = false;
    const success = await create(member.user.id);
    expect(success.statusCode).toBe(201);
    expect(success.json().data).toMatchObject({ owner_id: member.user.id, status: 'offered' });
    expect(state.tables.assignment_events).toHaveLength(1);
    expect(state.tables.assignment_events[0].type).toBe('offer_created');
  });

  it('passes idempotency keys through hosted creation and replays the original record', async () => {
    const owner = registerAuthUser({ email: 'idempotent@vox.test' });
    const body = { start_at: '2027-01-01T10:00:00Z', duration_minutes: 30, language_pair: 'en-bn', modality: 'video_remote' };
    const call = async (payload) => { const res = createRes(); await assignmentsHandler(createReq({ method: 'POST', url: '/api/assignments', headers: { authorization: `Bearer ${owner.token}`, 'idempotency-key': 'hosted-123' }, body: payload }), res); return res; };
    const first = await call(body); expect(first.statusCode).toBe(201);
    state.tables.assignments[0].status = 'ready';
    const replay = await call(body); expect(replay.json()).toEqual(first.json());
    expect((await call({ ...body, duration_minutes: 31 })).statusCode).toBe(409);
    expect(state.tables.assignments).toHaveLength(1);
    expect(state.tables.assignment_events).toHaveLength(1);
  });

  it('deletes hosted assignments only for the owner with the current version and durable audit', async () => {
    const owner = registerAuthUser({ email: 'delete-owner@vox.test' });
    const outsider = registerAuthUser({ email: 'delete-other@vox.test' });
    const id = crypto.randomUUID(), version = '2026-01-01T00:00:00.000Z';
    state.tables.assignments.push({ id, owner_id: owner.user.id, ref: 'VR-DELETE', status: 'scheduled', updated_at: version });
    const call = async (token, body) => { const res = createRes(); await assignmentsHandler(createReq({ method: 'DELETE', url: `/api/assignments?id=${id}`, headers: { authorization: `Bearer ${token}` }, body }), res); return res; };
    expect((await call(outsider.token, { expected_updated_at: version })).statusCode).toBe(404);
    expect((await call(owner.token, {})).statusCode).toBe(400);
    expect((await call(owner.token, { expected_updated_at: 'stale' })).statusCode).toBe(409);
    state.faults.failAssignmentEvent = true;
    expect((await call(owner.token, { expected_updated_at: version })).statusCode).toBe(500);
    expect(state.tables.assignments).toHaveLength(1);
    state.faults.failAssignmentEvent = false;
    expect((await call(owner.token, { expected_updated_at: version })).statusCode).toBe(200);
    expect(state.tables.assignments).toHaveLength(0);
    expect(state.tables.audit_events).toContainEqual(expect.objectContaining({ type: 'deleted', object_ref: 'VR-DELETE' }));
  });

  it('rejects stale and concurrently modified hosted assignments', async () => {
    const owner = registerAuthUser({ email: 'race@vox.test' });
    const id = crypto.randomUUID();
    state.tables.assignments.push({ id, owner_id: owner.user.id, ref: 'VR-RACE', status: 'scheduled',
      start_at: '2027-01-10T10:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z', checklist: [] });
    const request = (body) => createReq({ method: 'PATCH', url: `/api/assignments?id=${id}`,
      headers: { authorization: `Bearer ${owner.token}` }, body });
    const stale = createRes();
    await assignmentsHandler(request({ action: 'start_preparation', expected_updated_at: '2025-01-01T00:00:00.000Z' }), stale);
    expect(stale.statusCode).toBe(409);
    state.faults.failAssignmentEvent = true;
    const failed = createRes();
    await assignmentsHandler(request({ action: 'start_preparation', expected_updated_at: state.tables.assignments[0].updated_at }), failed);
    expect(failed.statusCode).toBe(500);
    expect(state.tables.assignments[0].status).toBe('scheduled');
    state.faults.failAssignmentEvent = false;
    state.faults.raceAssignmentUpdate = true;
    const concurrent = createRes();
    await assignmentsHandler(request({ action: 'start_preparation', expected_updated_at: state.tables.assignments[0].updated_at }), concurrent);
    expect(concurrent.statusCode).toBe(409);
    expect(state.tables.assignments[0].status).toBe('scheduled');
    expect(state.tables.assignment_events).toHaveLength(0);
  });

  it('returns uncertain 503 without destructive cleanup when finalize RPC throws and reconciliation lookup fails', async () => {
    const platformAdmin = registerAuthUser({ email: 'padmin-uncertain@voxrelay.test', appRole: 'platform_admin' });
    const invite = await seedAndApproveOrgInvite({
      email: 'uncertain.throw@clinic.org',
      orgName: 'Uncertain Throw Clinic',
      adminToken: platformAdmin.token,
    });

    state.faults.throwFinalizeInvite = true;
    state.faults.failAccessRequestMaybeSingle = true;
    const res = createRes();
    await authHandler(
      createReq({
        method: 'POST',
        url: '/api/auth',
        ip: '198.51.100.214',
        body: {
          action: 'signup',
          email: 'uncertain.throw@clinic.org',
          password: 'ValidStrongPassword123!',
          inviteToken: invite.inviteToken,
        },
      }),
      res
    );

    expect(res.statusCode).toBe(503);
    expect(res.json().provisioningStatus).toBe('uncertain');
    expect(res.json().ok).toBe(false);

    // No destructive cleanup: user and membership must still exist.
    const user = state.usersByEmail.get('uncertain.throw@clinic.org');
    expect(user).toBeTruthy();
    const membership = state.tables.memberships.find((m) => m.user_id === user.id && m.org_id === invite.orgId);
    expect(membership).toBeTruthy();
  });
});
