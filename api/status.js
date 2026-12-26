import { getAiAdapter } from './_lib/ai-adapter.js';
import { logApiError, sendJson } from './_lib/core.js';
import { getLocalDb } from './_lib/local-db.js';
import { checkPublicAccessLock, getServiceClient } from './_lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }
  try {
    const service = Boolean(getServiceClient());
    const localDb = Boolean(getLocalDb());
    const publicLock = await checkPublicAccessLock();

    return sendJson(res, 200, {
      ok: true,
      apiConfigured: service || localDb,
      storageMode: service ? 'supabase' : localDb ? 'sqlite-local' : 'unconfigured',
      publicKeyConfigured: publicLock.configured,
      directDatabaseAccess: publicLock.locked === null ? (localDb ? 'locked' : 'unknown') : publicLock.locked ? 'locked' : 'open',
      aiProviderEnabled: getAiAdapter().enabled,
      assistantGroundedKb: true,
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    logApiError('status', req, err);
    return sendJson(res, 500, { ok: false, error: 'Status check failed.' });
  }
}
