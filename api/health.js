import { sendJson } from './_lib/core.js';
import { getLocalDb } from './_lib/local-db.js';
import { getServiceClient } from './_lib/supabase.js';

function getProductionConfigIssues() {
  const issues = [];
  const appOrigin = String(process.env.APP_ORIGIN || '').trim();
  if (appOrigin) {
    if (!appOrigin.startsWith('https://') || /localhost|127\.0\.0\.1/i.test(appOrigin)) {
      issues.push('APP_ORIGIN must be an https:// production origin.');
    }
  }
  const emailFrom = String(process.env.EMAIL_FROM || '').trim();
  if (emailFrom && /\.example$/i.test(emailFrom)) {
    issues.push('EMAIL_FROM uses a placeholder .example domain.');
  }
  const sessionSecret = String(process.env.SESSION_SECRET || '').trim();
  if (!sessionSecret || sessionSecret.includes('replace-with-')) {
    issues.push('SESSION_SECRET must be set to a strong production secret.');
  }
  return issues;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  const isProd = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  const supabase = getServiceClient();

  if (supabase) {
    try {
      const { error } = await supabase.from('profiles').select('user_id').limit(1);
      if (!error) {
        const configIssues = isProd ? getProductionConfigIssues() : [];
        if (configIssues.length > 0) {
          console.error('[VOXRELAY] /api/health production config validation failed:', configIssues);
          return sendJson(res, 503, {
            ok: false,
            service: 'voxrelay-api',
            db: 'supabase',
            error: 'Production configuration validation failed.',
          });
        }
        return sendJson(res, 200, { ok: true, service: 'voxrelay-api', db: 'supabase' });
      }
      if (isProd) {
        return sendJson(res, 503, {
          ok: false,
          service: 'voxrelay-api',
          db: 'supabase',
          error: 'Primary database readiness check failed.',
        });
      }
    } catch {
      if (isProd) {
        return sendJson(res, 503, {
          ok: false,
          service: 'voxrelay-api',
          db: 'supabase',
          error: 'Primary database readiness check failed.',
        });
      }
    }
  } else if (isProd) {
    return sendJson(res, 503, {
      ok: false,
      service: 'voxrelay-api',
      error: 'Database environment variables are not configured.',
    });
  }

  const db = getLocalDb();
  if (db) {
    db.prepare('SELECT 1').get();
    return sendJson(res, 200, { ok: true, service: 'voxrelay-api', db: 'sqlite-local' });
  }

  return sendJson(res, 503, {
    ok: false,
    service: 'voxrelay-api',
    error: 'Database environment variables are not configured.',
  });
}
