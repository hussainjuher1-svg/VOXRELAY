import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { HttpError } from './authz.js';
import { withTimeout } from './core.js';

const MAX_CACHED_CLIENTS = 8;
const clientCache = new Map();
let lockProbeCache = null;

function digestKey(key) {
  return crypto.createHash('sha256').update(String(key)).digest('hex').slice(0, 16);
}

function getOrCreateClient(kind, url, key, schema) {
  const cacheKey = `${kind}\0${url}\0${digestKey(key)}\0${schema || ''}`;
  const existing = clientCache.get(cacheKey);
  if (existing) return existing;
  if (clientCache.size >= MAX_CACHED_CLIENTS) {
    const oldestKey = clientCache.keys().next().value;
    if (oldestKey !== undefined) clientCache.delete(oldestKey);
  }
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  if (schema) options.db = { schema };
  const client = createClient(url, key, options);
  clientCache.set(cacheKey, client);
  return client;
}

export function resetSupabaseClients() {
  clientCache.clear();
  lockProbeCache = null;
}

export function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
  return { url, serviceKey, anonKey };
}

export function hasServiceConfig() {
  const { url, serviceKey } = getSupabaseConfig();
  return Boolean(url && serviceKey);
}

export function getServiceClient() {
  const { url, serviceKey } = getSupabaseConfig();
  if (!url || !serviceKey) return null;
  return getOrCreateClient('service', url, serviceKey, 'voxrelay');
}

export function getAnonClient({ schema } = {}) {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) return null;
  return getOrCreateClient('anon', url, anonKey, schema);
}

export async function authenticateRequest(req, res, verifiedActor) {
  const { resolveActor } = await import('./auth-session.js');
  const actor = verifiedActor === undefined ? await resolveActor(req, res) : verifiedActor;
  if (!actor || actor.mode !== 'supabase') throw new HttpError(401, 'Sign in required.');
  if (!actor.supabase) throw new HttpError(503, 'Supabase service-role environment variables are not configured.');
  if (!actor.user.email_confirmed_at) throw new HttpError(403, 'Verify your email address before accessing the workspace.');
  return {
    supabase: actor.supabase, userId: actor.user.id, email: actor.user.email,
    appRole: actor.appRole, membership: actor.membership,
  };
}

export async function checkPublicAccessLock({ maxAgeMs = 0 } = {}) {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) return { configured: false, locked: null };

  const cacheKey = `${url}\0${digestKey(anonKey)}`;
  if (
    maxAgeMs > 0 &&
    lockProbeCache &&
    lockProbeCache.key === cacheKey &&
    Date.now() - lockProbeCache.at < maxAgeMs
  ) {
    return lockProbeCache.result;
  }

  const anon = getAnonClient({ schema: 'voxrelay' });
  try {
    const { error } = await withTimeout(
      anon.from('assignments').select('id').limit(1),
      4_000,
      'probe_timeout'
    );
    // Only explicit PostgreSQL permission denial establishes this probe result.
    // Schema exclusion, network and credential failures are not proof of lockdown.
    const result = {
      configured: true,
      locked: error ? (error.code === '42501' ? true : null) : false,
      reason: error ? (error.code === '42501' ? 'permission_denied' : 'probe_unavailable') : 'query_allowed',
    };
    if (maxAgeMs > 0 && result.locked !== null) {
      lockProbeCache = { key: cacheKey, at: Date.now(), result };
    }
    return result;
  } catch {
    return { configured: true, locked: null, reason: 'probe_timeout' };
  }
}
