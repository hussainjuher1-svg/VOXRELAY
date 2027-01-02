import crypto from 'node:crypto';
import { currentSupabaseSession, expireSupabaseCookies, revokeSupabaseSessions } from './_lib/supabase-sessions.js';
import { z } from 'zod';
import { clearSessionCookie, clearWorkspaceCookie, createLocalSession, createSupabaseCookieClient, effectiveAppRole, enforceSameOrigin, getRememberMeFromRequest, getWorkspaceFromRequest, resolveActor, setSessionCookie, setWorkspaceCookie } from './_lib/auth-session.js';
import { HttpError } from './_lib/authz.js';
import { enforceLocalRateLimit, enforceRateLimit, getCanonicalOrigin, getClientIp, hashKey, logApiError, readJsonBody, safeSecretEqual, sendJson } from './_lib/core.js';
import { enqueueOutboxEmail, getLocalDb, hashPassword, hashSecret, verifyPassword, writeLocalAudit } from './_lib/local-db.js';
import { getAnonClient, getServiceClient, getSupabaseConfig } from './_lib/supabase.js';
import { emailAddressSchema } from './_lib/validate.js';

const BREACHED_PASSWORDS = new Set([
  'password1234',
  'password12345',
  '123456789012',
  'qwertyuiopas',
  'letmein12345',
  'admin1234567',
  'welcome12345',
  'voxrelay1234',
]);

const authActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('signup'),
    email: emailAddressSchema,
    password: z.string().min(12, 'Use at least 12 characters for your password.').max(128),
    fullName: z.string().trim().max(120).optional().default(''),
    inviteToken: z.string().max(160).optional(),
    orgInviteToken: z.string().trim().min(1).max(160).optional(),
    rememberMe: z.boolean().optional().default(false),
  }),
  z.object({
    action: z.literal('accept_org_invite'),
    orgInviteToken: z.string().trim().min(1).max(160),
  }),
  z.object({
    action: z.literal('signin'),
    email: emailAddressSchema,
    password: z.string().min(1).max(128),
    rememberMe: z.boolean().optional().default(false),
    workspace: z.enum(['interpreter', 'organization']).optional(),
  }),
  z.object({
    action: z.literal('set_workspace'),
    workspace: z.enum(['interpreter', 'organization']),
  }),
  z.object({
    action: z.literal('resend_confirmation'),
    email: emailAddressSchema,
  }),
  z.object({
    action: z.literal('forgot_password'),
    email: emailAddressSchema,
  }),
  z.object({
    action: z.literal('signout'),
  }),
  z.object({
    action: z.literal('revoke_session'),
    sessionId: z.string().min(1).max(120),
  }),
  z.object({
    action: z.literal('revoke_all'),
  }),
]);

async function cleanupProvisioning({ service, userId, reserved }) {
  const cleanupErrors = [];

  // Safety guard: never delete a user/membership if the invite was already finalized for this user.
  if (reserved?.id && userId) {
    try {
      const { data: reqState, error: checkErr } = await service
        .from('access_requests')
        .select('status, provisioned_user_id')
        .eq('id', reserved.id)
        .maybeSingle();
      if (checkErr) {
        cleanupErrors.push(`pre-cleanup state check failed: ${checkErr.message}`);
        console.error('[VOXRELAY] Provisioning cleanup aborted; could not confirm invite state.', cleanupErrors.join('; '));
        throw new HttpError(503, 'Account provisioning failed and automatic rollback was skipped because invite state could not be confirmed.');
      }
      if (reqState?.status === 'redeemed' && reqState?.provisioned_user_id === userId) {
        console.error('[VOXRELAY] Provisioning cleanup aborted; invite already finalized for this user.', {
          requestId: reserved.id,
          userId,
        });
        throw new HttpError(503, 'Account provisioning is already finalized; automatic rollback was skipped.');
      }
    } catch (err) {
      if (err instanceof HttpError) throw err;
      cleanupErrors.push(`pre-cleanup state check exception: ${err instanceof Error ? err.message : String(err)}`);
      console.error('[VOXRELAY] Provisioning cleanup aborted; could not confirm invite state.', cleanupErrors.join('; '));
      throw new HttpError(503, 'Account provisioning failed and automatic rollback was skipped because invite state could not be confirmed.');
    }
  }

  // Step 1: Delete ALL membership rows for the created user_id (does not require orgId)
  if (userId) {
    try {
      const { error: delMemErr } = await service
        .from('memberships')
        .delete()
        .eq('user_id', userId);
      if (delMemErr) cleanupErrors.push(`membership cleanup: ${delMemErr.message}`);
    } catch (err) {
      cleanupErrors.push(`membership cleanup exception: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // Step 2: Independently delete the Auth user even if membership cleanup failed
  if (userId) {
    try {
      const { error: delUserErr } = await service.auth.admin.deleteUser(userId);
      if (delUserErr) cleanupErrors.push(`user cleanup: ${delUserErr.message}`);
    } catch (err) {
      cleanupErrors.push(`user cleanup exception: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // Step 3: Independently release the invitation lease and verify both error and returned boolean data
  if (reserved?.id && reserved?.claim_token) {
    try {
      const { data: released, error: relErr } = await service.rpc('release_access_invite', {
        p_request_id: reserved.id,
        p_claim_token: reserved.claim_token,
      });
      if (relErr) {
        cleanupErrors.push(`invite release: ${relErr.message}`);
      } else if (released !== true) {
        const { data: reqState, error: checkErr } = await service
          .from('access_requests')
          .select('status, claim_token, provisioned_user_id')
          .eq('id', reserved.id)
          .maybeSingle();
        const isSafeApproved = reqState?.status === 'approved' && !reqState?.claim_token;
        const isRedeemedByOther = reqState?.status === 'redeemed' && reqState?.provisioned_user_id && reqState?.provisioned_user_id !== userId;
        const isRejected = reqState?.status === 'rejected';
        if (checkErr || (!isSafeApproved && !isRedeemedByOther && !isRejected)) {
          cleanupErrors.push(
            checkErr
              ? `invite release returned ${String(released)} and status check failed: ${checkErr.message}`
              : `invite release returned ${String(released)} (current status: ${reqState?.status || 'unknown'})`
          );
        }
      }
    } catch (err) {
      cleanupErrors.push(`invite release exception: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (cleanupErrors.length > 0) {
    console.error('[VOXRELAY] Provisioning cleanup failed:', cleanupErrors.join('; '));
    throw new HttpError(500, 'Account provisioning failed and automatic rollback cleanup was incomplete.');
  }
}

async function dispatchConfirmationEmail(email, req) {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) {
    return {
      sent: false,
      reason: 'Confirmation email delivery is unavailable because Supabase public client credentials are missing.',
    };
  }
  const anon = getAnonClient();
  const origin = getCanonicalOrigin(req, { allowRequestHostInDev: true });
  const options = origin ? { emailRedirectTo: `${origin}/login` } : undefined;
  try {
    const { error } = await anon.auth.resend(options ? { type: 'signup', email, options } : { type: 'signup', email });
    if (error) {
      return { sent: false, reason: 'Confirmation email could not be dispatched right now.' };
    }
    return { sent: true, reason: null };
  } catch {
    return { sent: false, reason: 'Confirmation email dispatch failed.' };
  }
}

function withTimeout(promise, ms = 10_000) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('auth_timeout')), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

async function resolveMembershipRole(service, userId) {
  if (!service || !userId) return null;
  try {
    const result = await withTimeout(
      service
        .from('memberships')
        .select('org_id, role, status')
        .eq('user_id', userId)
        .eq('status', 'active')
        .order('created_at', { ascending: true })
        .limit(1)
    );
    if (result.error) return null;
    return Array.isArray(result.data) ? (result.data[0] || null) : (result.data || null);
  } catch {
    return null;
  }
}

// Server-side hosted sign-in. Verifies credentials against Supabase Auth using
// the cookie-backed SSR client so the resulting session is persisted as the
// same sb-*-auth-token cookies that resolveActor() already understands. This
// works in serverless mode and in local development (where a SQLite database
// exists but the account lives in the hosted Supabase project).
async function handleSupabaseSignin(data, req, res) {
  const { url, anonKey } = getSupabaseConfig();
  const service = getServiceClient();
  const db = getLocalDb();
  const ip = getClientIp(req);
  const email = data.email.toLowerCase();

  if (!url || !anonKey) {
    const missing = [
      !url && 'SUPABASE_URL (or VITE_SUPABASE_URL)',
      !anonKey && 'SUPABASE_ANON_KEY (or VITE_SUPABASE_ANON_KEY)',
    ]
      .filter(Boolean)
      .join(', ');
    console.error(
      `[VOXRELAY] Hosted sign-in not configured — missing ${missing}. ` +
        'Set them in .env.local for local dev (see .env.example), or use a local account.'
    );
    const isProd = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
    return sendJson(res, 503, {
      error: isProd
        ? 'Sign-in service is unavailable. Please try again later.'
        : `Sign-in service is unavailable. Please try again later. (Server config missing: ${missing})`,
    });
  }

  // Local-mode sign-ins are rate limited by the SQLite branch before lookup.
  // Serverless sign-ins need the database-backed limiter here (fail closed in prod).
  if (!db) {
    if (service) {
      await enforceRateLimit(service, `signin:ip:${ip}`, { maxRequests: 30, windowMs: 900_000 });
      await enforceRateLimit(service, `signin:email:${hashKey(email)}`, { maxRequests: 15, windowMs: 900_000 });
    } else if (process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') {
      console.error('[VOXRELAY] Hosted sign-in unavailable: SUPABASE_SERVICE_ROLE_KEY missing for rate limiting.');
      return sendJson(res, 503, { error: 'Sign-in service is unavailable. Please try again later.' });
    }
  }

  const client = createSupabaseCookieClient(req, res, { rememberMe: Boolean(data.rememberMe) });
  if (!client) {
    console.error('[VOXRELAY] Hosted sign-in unavailable: Supabase cookie client could not be created (check SUPABASE_URL / SUPABASE_ANON_KEY).');
    return sendJson(res, 503, { error: 'Sign-in service is unavailable. Please try again later.' });
  }

  let result;
  try {
    result = await withTimeout(client.auth.signInWithPassword({ email, password: data.password }));
  } catch (err) {
    // Never swallow the cause: on a misconfigured/unreachable Supabase
    // project this is the only place the real failure (network, invalid
    // URL, timeout) surfaces — the client only sees the generic 503.
    logApiError('auth', req, err instanceof Error ? err : new Error(String(err)));
    return sendJson(res, 503, { error: 'Sign-in service is unavailable. Please try again later.' });
  }

  const { data: authData, error } = result || {};
  if (error) {
    const status = Number(error.status || 0);
    const code = String(error.code || '');
    const message = String(error.message || '');
    if (code === 'email_not_confirmed' || /email.*not.*confirm/i.test(message)) {
      return sendJson(res, 403, {
        error: 'Please confirm your email before signing in. Check your inbox and spam folder.',
        requiresConfirmation: true,
      });
    }
    if (status === 429) {
      return sendJson(res, 429, { error: 'Too many sign-in attempts. Please wait a moment and try again.' });
    }
    if (status === 0 || status >= 500) {
      console.error(
        `[VOXRELAY] Hosted sign-in upstream failure (status=${status || 'network'}, code=${code || 'n/a'}): ${message}`
      );
      return sendJson(res, 503, { error: 'Sign-in service is unavailable. Please try again later.' });
    }
    return sendJson(res, 401, { error: 'Invalid email or password.' });
  }

  const supaUser = authData?.user;
  const session = authData?.session;
  if (!supaUser?.id || !session) {
    return sendJson(res, 401, { error: 'Invalid email or password.' });
  }

  const membership = await resolveMembershipRole(service, supaUser.id);
  if (service && membership?.org_id && supaUser.email) {
    try {
      await service
        .from('memberships')
        .update({ contact_email: supaUser.email.toLowerCase() })
        .eq('org_id', membership.org_id)
        .eq('user_id', supaUser.id)
        .eq('contact_email', '');
    } catch {
      // Best-effort cache backfill; never block sign-in.
    }
  }
  const baseRole = supaUser.app_metadata?.role || 'interpreter';
  const role = effectiveAppRole(baseRole, membership);

  if (db && supaUser.id) {
    try {
      writeLocalAudit(db, { actorId: supaUser.id, area: 'auth', type: 'signin', result: 'ok' });
    } catch {
      // Local audit is best-effort for hosted sign-ins.
    }
  }

  const workspace = data.workspace || (role !== 'interpreter' ? 'organization' : 'interpreter');
  setWorkspaceCookie(req, res, workspace, Boolean(data.rememberMe));

  return sendJson(res, 200, {
    ok: true,
    mode: 'supabase',
    workspace,
    user: {
      id: supaUser.id,
      email: supaUser.email || email,
      full_name: supaUser.user_metadata?.full_name || '',
      role,
      workspace,
      org_id: membership?.org_id || null,
      org_role: membership?.role || null,
      membership,
    },
    membership: membership || null,
  });
}

async function handleSupabaseResend(data, req, res) {
  const service = getServiceClient();
  if (!service) {
    return sendJson(res, 503, { error: 'Authentication service is not configured.' });
  }
  const email = data.email.toLowerCase();
  const ip = getClientIp(req);

  await enforceRateLimit(service, `resend:ip:${ip}`, { maxRequests: 5, windowMs: 3600_000 });
  await enforceRateLimit(service, `resend:email:${hashKey(email)}`, { maxRequests: 3, windowMs: 3600_000 });

  const delivery = await dispatchConfirmationEmail(email, req);
  if (!delivery.sent) {
    return sendJson(res, 502, {
      ok: false,
      confirmationEmailSent: false,
      error: delivery.reason,
    });
  }
  return sendJson(res, 200, {
    ok: true,
    confirmationEmailSent: true,
    message: 'If an unconfirmed account exists, a confirmation email has been sent.',
  });
}

async function handleSupabaseForgotPassword(data, req, res) {
  const service = getServiceClient();
  const { url, anonKey } = getSupabaseConfig();
  if (!service || !url || !anonKey) {
    return sendJson(res, 503, { error: 'Authentication service is not configured.' });
  }
  const email = data.email.toLowerCase();
  const ip = getClientIp(req);

  await enforceRateLimit(service, `forgot:ip:${ip}`, { maxRequests: 5, windowMs: 3600_000 });
  await enforceRateLimit(service, `forgot:email:${hashKey(email)}`, { maxRequests: 3, windowMs: 3600_000 });

  const redirectOrigin = getCanonicalOrigin(req, { allowRequestHostInDev: true });
  const redirectTo = redirectOrigin ? `${redirectOrigin}/reset-password` : undefined;

  const anon = getAnonClient();
  try {
    const { error } = await anon.auth.resetPasswordForEmail(email, redirectTo ? { redirectTo } : undefined);
    if (error) {
      logApiError('auth:forgot_password', req, error);
    }
  } catch (err) {
    logApiError('auth:forgot_password', req, err);
  }
  return sendJson(res, 200, {
    ok: true,
    message: 'If an account matches that email, a password reset link has been sent.',
  });
}

async function handleSupabaseSignup(data, req, res) {
  const service = getServiceClient();
  if (!service) {
    return sendJson(res, 503, { error: 'Authentication service is not configured.' });
  }
  if (BREACHED_PASSWORDS.has(data.password.toLowerCase())) {
    return sendJson(res, 400, { error: 'This password appears in known breaches. Choose a stronger passphrase.' });
  }

  const email = data.email.toLowerCase();
  const ip = getClientIp(req);

  // Enforce atomic rate limits BEFORE any invite reservation or Auth Admin call
  if (data.inviteToken && data.orgInviteToken) {
    return sendJson(res, 400, { error: 'Provide only one invitation token.' });
  }
  const hasAnyInvite = Boolean(data.inviteToken || data.orgInviteToken);
  const ipBucket = hasAnyInvite ? `signup:invite:ip:${ip}` : `signup:public:ip:${ip}`;
  const ipLimit = hasAnyInvite ? 10 : 5;
  await enforceRateLimit(service, ipBucket, { maxRequests: ipLimit, windowMs: 3600_000 });
  await enforceRateLimit(service, `signup:email:${hashKey(email)}`, { maxRequests: 5, windowMs: 3600_000 });

  let reserved = null;
  let reservedOrgInvite = null;

  // RT-05 / P0 #6: Fail-closed, case-insensitive check blocking public signup from squatting on active access_requests or org invitations
  if (!hasAnyInvite) {
    const escapedEmail = email.replace(/[\\%_]/g, '\\$&');
    const [reqCheck, orgInvCheck] = await Promise.all([
      service
        .from('access_requests')
        .select('id')
        .ilike('email', escapedEmail)
        .in('status', ['approved', 'reserved'])
        .limit(1),
      service
        .from('invitations')
        .select('id')
        .ilike('email', escapedEmail)
        .in('status', ['pending', 'reserved'])
        .gt('expires_at', new Date().toISOString())
        .limit(1),
    ]);
    const inviteLookupErr = reqCheck.error || orgInvCheck.error;
    if (inviteLookupErr) throw new Error(inviteLookupErr.message);
    if ((reqCheck.data?.length || 0) > 0 || (orgInvCheck.data?.length || 0) > 0) {
      return sendJson(res, 409, { error: 'Unable to complete signup with this email address.' });
    }
  }

  if (data.orgInviteToken) {
    const { data: orgRes, error: orgResErr } = await service.rpc('reserve_org_invite', {
      p_token_hash: hashSecret(data.orgInviteToken),
      p_email: email,
      p_lease_seconds: 120,
    });
    if (orgResErr) throw new Error(orgResErr.message);
    if (!orgRes?.ok) {
      if (orgRes?.code === 'email_mismatch') return sendJson(res, 403, { error: 'This invitation was issued for a different email address.' });
      if (orgRes?.code === 'expired') return sendJson(res, 400, { error: 'Invite link has expired.' });
      if (orgRes?.code === 'in_progress') return sendJson(res, 409, { error: 'This invitation is currently being processed. Please retry shortly.' });
      return sendJson(res, 400, { error: 'Invite link is invalid, expired, or already used.' });
    }
    reservedOrgInvite = orgRes;
  }

  if (data.inviteToken) {
    const { data: reserveRes, error: reserveErr } = await service.rpc('reserve_access_invite', {
      p_token_hash: hashSecret(data.inviteToken),
      p_email: email,
      p_lease_seconds: 120,
    });
    if (reserveErr) {
      throw new Error(reserveErr.message);
    }
    if (!reserveRes?.ok) {
      if (reserveRes?.code === 'email_mismatch') {
        return sendJson(res, 403, { error: 'This invitation was issued for a different email address.' });
      }
      if (reserveRes?.code === 'expired') {
        return sendJson(res, 400, { error: 'Invite link has expired.' });
      }
      if (reserveRes?.code === 'in_progress') {
        return sendJson(res, 409, { error: 'This invitation is currently being processed. Please retry shortly.' });
      }
      return sendJson(res, 400, { error: 'Invite link is invalid, expired, or already used.' });
    }
    reserved = reserveRes;
  }

  let createdUserId = null;
  let insertedOrgId = null;

  try {
    const { data: created, error: createErr } = await service.auth.admin.createUser({
      email,
      password: data.password,
      email_confirm: false,
      user_metadata: { full_name: data.fullName || '' },
      app_metadata: { role: 'interpreter' },
    });

    if (createErr || !created?.user) {
      const msg = createErr?.message || '';
      if (reserved) {
        await cleanupProvisioning({ service, userId: null, reserved });
      }
      if (reservedOrgInvite) {
        try {
          await service.rpc('release_org_invite', {
            p_invitation_id: reservedOrgInvite.id,
            p_claim_token: reservedOrgInvite.claim_token,
          });
        } catch {
          // lease expires automatically
        }
      }
      if (/already.*registered|already.*exists|duplicate/i.test(msg)) {
        return sendJson(res, 409, { error: 'Unable to complete signup with this email address.' });
      }
      throw new Error(msg || 'Unable to provision account.');
    }

    createdUserId = created.user.id;
    let assignedOrgRole = 'interpreter';

    if (reservedOrgInvite) {
      const delivery = await dispatchConfirmationEmail(email, req);
      if (!delivery.sent) {
        try { await service.auth.admin.deleteUser(createdUserId); } catch { /* best-effort */ }
        try {
          await service.rpc('release_org_invite', {
            p_invitation_id: reservedOrgInvite.id,
            p_claim_token: reservedOrgInvite.claim_token,
          });
        } catch { /* lease expires */ }
        return sendJson(res, 503, {
          ok: false,
          accountCreated: false,
          confirmationEmailSent: false,
          invitePreserved: true,
          error: `${delivery.reason} Your invitation remains active — please retry once email delivery is available.`,
        });
      }
      const { data: finOrg, error: finOrgErr } = await service.rpc('finalize_org_invite', {
        p_invitation_id: reservedOrgInvite.id,
        p_claim_token: reservedOrgInvite.claim_token,
        p_user_id: createdUserId,
        p_contact_email: email,
      });
      if (finOrgErr || !finOrg?.ok) {
        try { await service.auth.admin.deleteUser(createdUserId); } catch { /* best-effort */ }
        try {
          await service.rpc('release_org_invite', {
            p_invitation_id: reservedOrgInvite.id,
            p_claim_token: reservedOrgInvite.claim_token,
          });
        } catch { /* lease expires */ }
        throw new Error(finOrgErr?.message || finOrg?.code || 'Unable to finalize organization invitation.');
      }
      return sendJson(res, 201, {
        ok: true,
        mode: 'supabase',
        requiresConfirmation: true,
        confirmationEmailSent: true,
        message: 'Check your email to confirm your account before signing in.',
        user: {
          id: createdUserId,
          email,
          full_name: data.fullName || '',
          role: finOrg.role,
          org_id: finOrg.org_id,
          org_role: finOrg.role,
        },
      });
    }

    if (reserved?.org_id) {
      const { data: orgRow, error: orgLookupErr } = await service
        .from('organizations')
        .select('id')
        .eq('id', reserved.org_id)
        .maybeSingle();

      if (orgLookupErr || !orgRow?.id) {
        await cleanupProvisioning({ service, userId: createdUserId, reserved });
        throw new Error(orgLookupErr?.message || 'Provisioned organization record is invalid.');
      }

      assignedOrgRole = reserved.approved_role === 'admin' ? 'admin' : 'interpreter';
      const { data: memRow, error: memErr } = await service
        .from('memberships')
        .insert({
          org_id: orgRow.id,
          user_id: createdUserId,
          role: assignedOrgRole,
          status: 'active',
          contact_email: email,
        })
        .select('id')
        .single();
      if (memErr || !memRow?.id) {
        await cleanupProvisioning({ service, userId: createdUserId, reserved });
        throw new Error(memErr?.message || 'Unable to verify created organization membership.');
      }
      insertedOrgId = orgRow.id;
    }

    if (reserved) {
      const delivery = await dispatchConfirmationEmail(email, req);
      if (!delivery.sent) {
        await cleanupProvisioning({
          service,
          userId: createdUserId,
          reserved,
        });
        return sendJson(res, 503, {
          ok: false,
          accountCreated: false,
          confirmationEmailSent: false,
          invitePreserved: true,
          error: `${delivery.reason} Your invitation remains active — please retry once email delivery is available.`,
        });
      }

      const finalizeArgs = {
        p_request_id: reserved.id,
        p_claim_token: reserved.claim_token,
        p_user_id: createdUserId,
      };
      let finRes = null;
      let finErr = null;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          ({ data: finRes, error: finErr } = await service.rpc('finalize_access_invite', finalizeArgs));
        } catch (err) {
          finRes = null;
          finErr = err instanceof Error ? err : new Error(String(err));
        }
        if (!finErr && finRes?.ok) break;
      }

      if (finErr || !finRes?.ok) {
        // Reconcile uncertain outcome: check DB state before any destructive cleanup.
        let reqState = null;
        let reqStateErr = null;
        try {
          const lookup = await service
            .from('access_requests')
            .select('status, provisioned_user_id, claim_token')
            .eq('id', reserved.id)
            .maybeSingle();
          reqState = lookup.data;
          reqStateErr = lookup.error;
        } catch (err) {
          reqStateErr = err;
        }

        if (!reqStateErr && reqState?.status === 'redeemed' && reqState?.provisioned_user_id === createdUserId) {
          // Commit succeeded but the RPC response was lost/ambiguous; treat as success.
          console.warn('[VOXRELAY] Finalize RPC response was ambiguous but DB confirms redemption for this user.', {
            requestId: reserved.id,
            userId: createdUserId,
          });
        } else if (
          !reqStateErr
          && reqState?.status === 'reserved'
          && safeSecretEqual(reqState?.claim_token, reserved.claim_token)
        ) {
          // DB confirms finalization did not commit and reservation is still owned by this operation.
          await cleanupProvisioning({
            service,
            userId: createdUserId,
            reserved,
          });
          throw new Error(finErr?.message || finRes?.code || 'Unable to finalize invitation redemption.');
        } else {
          // State cannot be established or is ambiguous. Do not blindly delete a potentially committed account.
          console.error('[VOXRELAY] Finalize outcome uncertain; manual reconciliation required.', {
            requestId: reserved.id,
            userId: createdUserId,
            finalizeError: finErr?.message || null,
            finalizeResult: finRes || null,
            stateError: reqStateErr?.message || String(reqStateErr || '') || null,
            state: reqState || null,
          });
          return sendJson(res, 503, {
            ok: false,
            accountCreated: true,
            confirmationEmailSent: true,
            provisioningStatus: 'uncertain',
            error:
              'Account provisioning outcome is uncertain after a transient failure. Your account may already be active; please sign in or contact support before retrying. No automatic rollback was performed.',
          });
        }
      }

      return sendJson(res, 201, {
        ok: true,
        accountCreated: true,
        confirmationEmailSent: true,
        requiresConfirmation: true,
        user: {
          id: createdUserId,
          email,
          full_name: data.fullName || '',
          role: 'interpreter',
          org_id: insertedOrgId,
          org_role: insertedOrgId ? assignedOrgRole : null,
        },
      });
    }

    // Uninvited ordinary interpreter signup
    const { error: auditErr } = await service.from('audit_events').insert({
      actor_id: createdUserId,
      org_id: null,
      area: 'auth',
      type: 'signup',
      object_ref: null,
      result: 'ok',
    });
    if (auditErr) {
      await cleanupProvisioning({ service, userId: createdUserId, reserved: null });
      throw new Error(auditErr.message);
    }

    const delivery = await dispatchConfirmationEmail(email, req);
    return sendJson(res, 201, {
      ok: true,
      accountCreated: true,
      confirmationEmailSent: delivery.sent,
      requiresConfirmation: true,
      confirmationWarning: delivery.sent ? null : delivery.reason,
      user: {
        id: createdUserId,
        email,
        full_name: data.fullName || '',
        role: 'interpreter',
        org_id: null,
        org_role: null,
      },
    });
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw err;
  }
}

export default async function handler(req, res) {
  try {
  if (req.method !== 'GET') enforceSameOrigin(req);
  if (req.method === 'GET') {
    const actor = await resolveActor(req, res);
    const rememberMe = getRememberMeFromRequest(req);
    const { url, anonKey } = getSupabaseConfig();
    const providers = { supabase: Boolean(url && anonKey), local: Boolean(getLocalDb()) };
    if (!actor) return sendJson(res, 200, { authenticated: false, user: null, sessions: [], rememberMe, providers });

    let sessions = [];
    if (actor.mode === 'local' && actor.db) {
      sessions = actor.db
        .prepare('SELECT id, user_agent, expires_at, created_at FROM local_sessions WHERE user_id = ? ORDER BY created_at DESC')
        .all(actor.user.id)
        .map((s) => ({ ...s, isCurrent: s.id === actor.sessionId }));
    }
    if (actor.mode === 'supabase') {
      const current = await currentSupabaseSession(req, res, actor);
      if (current) sessions = [{ id: current.id, user_agent: current.user_agent, expires_at: current.expires_at, created_at: current.created_at, isCurrent: true }];
    }
    const workspace = getWorkspaceFromRequest(req);
    const effectiveWorkspace =
      workspace || (actor.mode === 'local' && actor.user.role === 'org_admin' ? 'organization' : null);
    return sendJson(res, 200, {
      authenticated: true,
      mode: actor.mode,
      user: { ...actor.user, ...(effectiveWorkspace ? { workspace: effectiveWorkspace } : {}) },
      membership: actor.membership || null,
      workspace: effectiveWorkspace,
      sessions,
      rememberMe,
      providers: { supabase: Boolean(getSupabaseConfig().url && getSupabaseConfig().anonKey), local: Boolean(getLocalDb()) },
    });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  const body = await readJsonBody(req);
    const parsed = authActionSchema.safeParse(body);
    if (!parsed.success) {
      return sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid auth request' });
    }

    const data = parsed.data;
    const db = getLocalDb();

    const ua = req.headers['user-agent'] || 'Browser';
    const ip = getClientIp(req);

    if (data.action === 'accept_org_invite') {
      const actor = await resolveActor(req, res);
      if (!actor) return sendJson(res, 401, { error: 'Sign in required.' });
      if (actor.mode === 'local') {
        const localDb = actor.db;
        enforceLocalRateLimit(localDb, `org_invite:${actor.user.id}`, { maxRequests: 10, windowMs: 900_000 });
        const tokenHash = hashSecret(data.orgInviteToken);
        const now = new Date().toISOString();
        localDb.exec('BEGIN IMMEDIATE');
        try {
          const inv = localDb.prepare('SELECT * FROM invitations WHERE token_hash = ?').get(tokenHash);
          if (!inv || inv.status !== 'pending') { localDb.exec('ROLLBACK'); return sendJson(res, 400, { error: 'Invite link is invalid, expired, or already used.' }); }
          if (new Date(inv.expires_at).getTime() <= Date.now()) {
            localDb.prepare("UPDATE invitations SET status = 'expired' WHERE id = ?").run(inv.id);
            localDb.exec('COMMIT');
            return sendJson(res, 400, { error: 'Invite link has expired.' });
          }
          if (String(inv.email || '').trim().toLowerCase() !== String(actor.user.email || '').trim().toLowerCase()) {
            localDb.exec('ROLLBACK');
            return sendJson(res, 403, { error: 'This invitation was issued for a different email address.' });
          }
          const existingMem = localDb.prepare("SELECT org_id FROM memberships WHERE user_id = ? AND status = 'active'").get(actor.user.id);
          if (existingMem) {
            localDb.exec('ROLLBACK');
            return sendJson(res, 409, { error: 'Your account already belongs to an active organization.' });
          }
          localDb.prepare("INSERT INTO memberships (id, org_id, user_id, role, status, contact_email, created_at) VALUES (?, ?, ?, ?, 'active', ?, ?)").run(crypto.randomUUID(), inv.org_id, actor.user.id, inv.role, actor.user.email.toLowerCase(), now);
          if (inv.roster_id) {
            localDb.prepare("UPDATE org_roster_members SET user_id = ?, status = 'active', updated_at = ? WHERE id = ? AND org_id = ?").run(actor.user.id, now, inv.roster_id, inv.org_id);
          } else {
            localDb.prepare("UPDATE org_roster_members SET user_id = ?, status = 'active', updated_at = ? WHERE org_id = ? AND lower(trim(email)) = ? AND status <> 'archived' AND user_id IS NULL").run(actor.user.id, now, inv.org_id, inv.email.toLowerCase());
          }
          localDb.prepare("UPDATE invitations SET status = 'accepted', token_hash = NULL, accepted_by = ?, accepted_at = ? WHERE id = ?").run(actor.user.id, now, inv.id);
          writeLocalAudit(localDb, { actorId: actor.user.id, orgId: inv.org_id, area: 'team', type: 'org_invite_accepted', objectRef: inv.id, result: 'ok', metadata: { role: inv.role } });
          localDb.exec('COMMIT');
          return sendJson(res, 200, { ok: true, org_id: inv.org_id, role: inv.role });
        } catch (err) {
          try { localDb.exec('ROLLBACK'); } catch { /* ignore */ }
          throw err;
        }
      }
      if (!actor.user.email_confirmed_at) {
        return sendJson(res, 403, { error: 'Verify your email address before accepting an invitation.' });
      }
      await enforceRateLimit(actor.supabase, `org_invite:${actor.user.id}`, { maxRequests: 10, windowMs: 900_000 });
      const { data: accRes, error: accErr } = await actor.supabase.rpc('accept_org_invite_for_user', {
        p_token_hash: hashSecret(data.orgInviteToken),
        p_user_id: actor.user.id,
        p_email: actor.user.email,
      });
      if (accErr) throw new Error(accErr.message);
      if (!accRes?.ok) {
        if (accRes?.code === 'email_mismatch') return sendJson(res, 403, { error: 'This invitation was issued for a different email address.' });
        if (accRes?.code === 'already_in_other_org') return sendJson(res, 409, { error: 'Your account already belongs to an active organization.' });
        if (accRes?.code === 'expired') return sendJson(res, 400, { error: 'Invite link has expired.' });
        if (accRes?.code === 'in_progress') return sendJson(res, 409, { error: 'This invitation is currently being processed. Please retry shortly.' });
        return sendJson(res, 400, { error: 'Invite link is invalid, expired, or already used.' });
      }
      return sendJson(res, 200, { ok: true, org_id: accRes.org_id, role: accRes.role });
    }

    if (data.action === 'signout') {
      // Sign-out is idempotent. resolveActor throws 503 when the identity
      // provider itself is unreachable (leaving cookies intact so the caller
      // can retry), but an expired/revoked/unknown credential resolves to null.
      // In that case there is nothing left to revoke: clearing every local
      // cookie and answering 200 lets a stale cookie escape the signed-in shell
      // instead of trapping the user behind a 401.
      const actor = await resolveActor(req, res, { skipMembership: true });
      if (actor?.mode === 'local' && actor.sessionId) {
        db.prepare('DELETE FROM local_sessions WHERE id = ?').run(actor.sessionId);
        writeLocalAudit(db, { actorId: actor.user.id, area: 'auth', type: 'signout', result: 'ok' });
      }
      if (actor?.mode === 'supabase') await revokeSupabaseSessions(req, res, actor, 'signout');
      expireSupabaseCookies(req, res);
      clearSessionCookie(req, res);
      clearWorkspaceCookie(req, res);
      return sendJson(res, 200, { ok: true });
    }

    if (data.action === 'revoke_session') {
      const actor = await resolveActor(req, res, { skipMembership: true });
      if (!actor) return sendJson(res, 401, { error: 'Authentication required.' });
      if (actor.mode === 'supabase') {
        if (actor.supabase) {
          await enforceRateLimit(actor.supabase, `revoke:${actor.user.id}`, { maxRequests: 20, windowMs: 900_000 });
        }
        await revokeSupabaseSessions(req, res, actor, 'revoke_session', data.sessionId);
        clearSessionCookie(req, res);
      }
      if (actor.mode === 'local') {
        enforceLocalRateLimit(db, `revoke:${actor.user.id}`, { maxRequests: 20, windowMs: 900_000 });
        db.prepare('DELETE FROM local_sessions WHERE id = ? AND user_id = ?').run(data.sessionId, actor.user.id);
        writeLocalAudit(db, { actorId: actor.user.id, area: 'auth', type: 'revoke_session', result: 'ok' });
        if (actor.sessionId === data.sessionId) {
          clearSessionCookie(req, res);
        }
      }
      return sendJson(res, 200, { ok: true });
    }

    if (data.action === 'revoke_all') {
      const actor = await resolveActor(req, res, { skipMembership: true });
      if (!actor) return sendJson(res, 401, { error: 'Authentication required.' });
      if (actor.mode === 'local') {
        enforceLocalRateLimit(db, `revoke:${actor.user.id}`, { maxRequests: 20, windowMs: 900_000 });
        db.prepare('DELETE FROM local_sessions WHERE user_id = ?').run(actor.user.id);
        writeLocalAudit(db, { actorId: actor.user.id, area: 'auth', type: 'revoke_all_sessions', result: 'ok' });
      }
      if (actor.mode === 'supabase') {
        if (actor.supabase) {
          await enforceRateLimit(actor.supabase, `revoke:${actor.user.id}`, { maxRequests: 20, windowMs: 900_000 });
        }
        await revokeSupabaseSessions(req, res, actor, 'revoke_all');
      }
      expireSupabaseCookies(req, res);
      clearSessionCookie(req, res);
      clearWorkspaceCookie(req, res);
      return sendJson(res, 200, { ok: true });
    }

    if (data.action === 'set_workspace') {
      const actor = await resolveActor(req, res, { skipMembership: true });
      if (!actor) return sendJson(res, 401, { error: 'Authentication required.' });
      setWorkspaceCookie(req, res, data.workspace, getRememberMeFromRequest(req));
      return sendJson(res, 200, { ok: true, workspace: data.workspace });
    }

    if (!db) {
      if (data.action === 'signup') {
        return await handleSupabaseSignup(data, req, res);
      }
      if (data.action === 'resend_confirmation') {
        return await handleSupabaseResend(data, req, res);
      }
      if (data.action === 'signin') {
        return await handleSupabaseSignin(data, req, res);
      }
      if (data.action === 'forgot_password') {
        return await handleSupabaseForgotPassword(data, req, res);
      }
      return sendJson(res, 503, {
        error: 'Authentication service is unavailable.',
      });
    }

    if (data.action === 'resend_confirmation') {
      return sendJson(res, 200, {
        ok: true,
        confirmationEmailSent: false,
        message: 'Local workspace accounts do not require email confirmation.',
      });
    }

    if (data.action === 'forgot_password') {
      const email = data.email.toLowerCase();
      enforceLocalRateLimit(db, `forgot:ip:${ip}`, { maxRequests: 5, windowMs: 3600_000 });
      enforceLocalRateLimit(db, `forgot:email:${hashKey(email)}`, { maxRequests: 3, windowMs: 3600_000 });
      return sendJson(res, 200, {
        ok: true,
        message: 'If an account matches that email, a password reset link has been sent.',
      });
    }

    if (data.action === 'signup') {
      if (data.inviteToken && data.orgInviteToken) {
        return sendJson(res, 400, { error: 'Provide only one invitation token.' });
      }
      if (BREACHED_PASSWORDS.has(data.password.toLowerCase())) {
        return sendJson(res, 400, { error: 'This password appears in known breaches. Choose a stronger passphrase.' });
      }
      const email = data.email.toLowerCase();
      enforceLocalRateLimit(db, (data.inviteToken || data.orgInviteToken) ? `signup:invite:ip:${ip}` : `signup:public:ip:${ip}`, {
        maxRequests: (data.inviteToken || data.orgInviteToken) ? 10 : 5,
        windowMs: 3600_000,
      });
      enforceLocalRateLimit(db, `signup:email:${hashKey(email)}`, { maxRequests: 5, windowMs: 3600_000 });
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      let assignedRole = 'interpreter';
      let assignedOrgId = null;
      let assignedMembershipRole = null;
      let matchedOrgInvite = null;

      db.exec('BEGIN IMMEDIATE');
      try {
        const existing = db.prepare('SELECT id FROM local_users WHERE email = ?').get(email);
        if (existing) {
          db.exec('ROLLBACK');
          return sendJson(res, 409, { error: 'An account with that email already exists.' });
        }

        if (data.orgInviteToken) {
          const tokenHash = hashSecret(data.orgInviteToken);
          const inv = db.prepare('SELECT * FROM invitations WHERE token_hash = ?').get(tokenHash);
          if (!inv || inv.status !== 'pending') {
            db.exec('ROLLBACK');
            return sendJson(res, 400, { error: 'Invite link is invalid, expired, or already used.' });
          }
          if (new Date(inv.expires_at).getTime() <= Date.now()) {
            db.prepare("UPDATE invitations SET status = 'expired' WHERE id = ?").run(inv.id);
            db.exec('COMMIT');
            return sendJson(res, 400, { error: 'Invite link has expired.' });
          }
          if (String(inv.email || '').trim().toLowerCase() !== email) {
            db.exec('ROLLBACK');
            return sendJson(res, 403, { error: 'This invitation was issued for a different email address.' });
          }
          matchedOrgInvite = inv;
          assignedOrgId = inv.org_id;
          assignedMembershipRole = inv.role;
          assignedRole = inv.role === 'admin' ? 'org_admin' : 'interpreter';
        } else if (data.inviteToken) {
          const tokenHash = hashSecret(data.inviteToken);
          const invite = db
            .prepare(
              'SELECT id, work_email, role, status, invite_expires_at, org_id FROM access_requests WHERE invite_token_hash = ?'
            )
            .get(tokenHash);
          if (!invite || invite.status !== 'approved') {
            db.exec('ROLLBACK');
            return sendJson(res, 400, { error: 'Invite link is invalid, expired, or already used.' });
          }
          if (invite.invite_expires_at && new Date(invite.invite_expires_at).getTime() <= Date.now()) {
            db.exec('ROLLBACK');
            return sendJson(res, 400, { error: 'Invite link has expired.' });
          }
          if (String(invite.work_email || '').trim().toLowerCase() !== email) {
            db.exec('ROLLBACK');
            return sendJson(res, 403, { error: 'This invitation was issued for a different email address.' });
          }

          const claim = db
            .prepare(
              "UPDATE access_requests SET status = 'redeemed', invite_token_hash = NULL WHERE id = ? AND status = 'approved' AND invite_token_hash = ?"
            )
            .run(invite.id, tokenHash);
          if (claim.changes !== 1) {
            db.exec('ROLLBACK');
            return sendJson(res, 400, { error: 'Invite link has already been redeemed.' });
          }

          if (invite.org_id) {
            assignedRole = invite.role === 'organization' ? 'org_admin' : 'interpreter';
            assignedOrgId = invite.org_id;
          } else {
            assignedRole = 'interpreter';
          }
        } else {
          const activeInvite = db
            .prepare(
              "SELECT id FROM access_requests WHERE lower(work_email) = ? AND status IN ('approved', 'reserved') LIMIT 1"
            )
            .get(email);
          const activeOrgInvite = db
            .prepare(
              "SELECT id FROM invitations WHERE lower(trim(email)) = ? AND status IN ('pending', 'reserved') AND expires_at > ? LIMIT 1"
            )
            .get(email, now);
          if (activeInvite || activeOrgInvite) {
            db.exec('ROLLBACK');
            return sendJson(res, 409, { error: 'Unable to complete signup with this email address.' });
          }
        }

        db.prepare(
          `INSERT INTO local_users (id, email, full_name, role, org_id, password_hash, locale, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'en', ?)`
        ).run(id, email, data.fullName || '', assignedRole, assignedOrgId, hashPassword(data.password), now);

        if (assignedOrgId) {
          const memRole = assignedMembershipRole || (assignedRole === 'org_admin' ? 'admin' : 'interpreter');
          db.prepare("INSERT INTO memberships (id,org_id,user_id,role,status,contact_email,created_at) VALUES (?,?,?,?, 'active',?,?)").run(crypto.randomUUID(), assignedOrgId, id, memRole, email, now);
          if (matchedOrgInvite) {
            if (matchedOrgInvite.roster_id) {
              db.prepare("UPDATE org_roster_members SET user_id = ?, status = 'active', updated_at = ? WHERE id = ? AND org_id = ?").run(id, now, matchedOrgInvite.roster_id, assignedOrgId);
            } else {
              db.prepare("UPDATE org_roster_members SET user_id = ?, status = 'active', updated_at = ? WHERE org_id = ? AND lower(trim(email)) = ? AND status <> 'archived' AND user_id IS NULL").run(id, now, assignedOrgId, email);
            }
            db.prepare("UPDATE invitations SET status = 'accepted', token_hash = NULL, accepted_by = ?, accepted_at = ? WHERE id = ?").run(id, now, matchedOrgInvite.id);
          }
        }

        writeLocalAudit(db, {
          actorId: id,
          area: 'auth',
          type: data.inviteToken ? 'invite_signup' : 'signup',
          result: 'ok',
        });

        db.exec('COMMIT');
      } catch (err) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // already rolled back
        }
        throw err;
      }

      const session = createLocalSession(db, id, ua, { rememberMe: Boolean(data.rememberMe) });
      setSessionCookie(req, res, session.rawToken, { rememberMe: Boolean(data.rememberMe) });
      const signupWorkspace = assignedRole === 'org_admin' ? 'organization' : 'interpreter';
      setWorkspaceCookie(req, res, signupWorkspace, Boolean(data.rememberMe));

      enqueueOutboxEmail(db, {
        toEmail: email,
        locale: 'en',
        kind: 'welcome',
        subject: 'Welcome to VOXRELAY',
        textBody: `Your VOXRELAY workspace account (${assignedRole}) is active.`,
        htmlBody: `<p>Your VOXRELAY workspace account (<strong>${assignedRole}</strong>) is active.</p>`,
      });

      return sendJson(res, 201, {
        ok: true,
        user: { id, email, full_name: data.fullName || '', role: assignedRole, org_id: assignedOrgId, workspace: signupWorkspace },
      });
    }

    if (data.action === 'signin') {
      const email = data.email.toLowerCase();
      enforceLocalRateLimit(db, `signin:ip:${ip}`, { maxRequests: 30, windowMs: 900_000 });
      enforceLocalRateLimit(db, `signin:email:${hashKey(email)}`, { maxRequests: 15, windowMs: 900_000 });
      const user = db.prepare('SELECT * FROM local_users WHERE email = ?').get(email);
      if (!user) {
        // Not a local SQLite account. If a hosted Supabase project is
        // configured, verify the credentials there and persist its cookies.
        const { url, anonKey } = getSupabaseConfig();
        if (url && anonKey) {
          return await handleSupabaseSignin(data, req, res);
        }
        return sendJson(res, 401, {
          error: 'Invalid email or password.',
          hint: 'local_only_no_supabase',
        });
      }
      if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
        return sendJson(res, 429, { error: 'Account temporarily locked due to repeated failed attempts. Try again shortly.' });
      }
      if (!verifyPassword(data.password, user.password_hash)) {
        const attempts = (user.failed_attempts || 0) + 1;
        const lockedUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60_000).toISOString() : null;
        db.prepare('UPDATE local_users SET failed_attempts = ?, locked_until = ? WHERE id = ?').run(attempts, lockedUntil, user.id);
        writeLocalAudit(db, {
          actorId: user.id,
          area: 'auth',
          type: lockedUntil ? 'account_locked' : 'signin_failed',
          result: 'denied',
        });
        return sendJson(res, 401, {
          error: 'Invalid email or password.',
          hint: 'local_only_no_supabase',
        });
      }

      db.prepare('UPDATE local_users SET failed_attempts = 0, locked_until = NULL WHERE id = ?').run(user.id);
      const session = createLocalSession(db, user.id, ua, { rememberMe: Boolean(data.rememberMe) });
      setSessionCookie(req, res, session.rawToken, { rememberMe: Boolean(data.rememberMe) });
      const workspace = data.workspace || (user.role === 'org_admin' ? 'organization' : 'interpreter');
      setWorkspaceCookie(req, res, workspace, Boolean(data.rememberMe));
      writeLocalAudit(db, { actorId: user.id, area: 'auth', type: 'signin', result: 'ok' });

      return sendJson(res, 200, {
        ok: true,
        workspace,
        user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role, org_id: user.org_id || null, workspace },
      });
    }
  } catch (err) {
    if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
    logApiError('auth', req, err);
    return sendJson(res, 500, { error: 'Authentication error.' });
  }
}
