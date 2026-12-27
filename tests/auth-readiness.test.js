import { afterEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ error: null, createCalls: 0 }));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => {
    state.createCalls += 1;
    return {
      instanceId: state.createCalls,
      from: () => ({ select: () => ({ limit: async () => ({ error: state.error }) }) }),
    };
  },
}));
import {
  authenticateRequest,
  checkPublicAccessLock,
  getAnonClient,
  getServiceClient,
  hasServiceConfig,
  resetSupabaseClients,
} from '../api/_lib/supabase.js';
afterEach(() => {
  vi.unstubAllEnvs();
  resetSupabaseClients();
  state.createCalls = 0;
  state.error = null;
});
it.each([['42501',true],['PGRST106',null],['NETWORK_ERROR',null],[null,false]])('classifies %s without faking a successful lock check',async (code,locked) => {
  vi.stubEnv('SUPABASE_URL','http://127.0.0.1:1'); vi.stubEnv('SUPABASE_ANON_KEY','synthetic');
  state.error = code ? { code } : null;
  expect((await checkPublicAccessLock()).locked).toBe(locked);
});
it('requires confirmation identically for a verified cookie or Bearer actor', async () => {
  await expect(authenticateRequest({headers:{}}, {}, {mode:'supabase',supabase:{},user:{id:'synthetic',email_confirmed_at:null}})).rejects.toMatchObject({status:403});
});
it('reuses stateless Supabase clients per config and skips client creation for hasServiceConfig', () => {
  vi.stubEnv('SUPABASE_URL', 'http://127.0.0.1:1');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'synthetic-service');
  vi.stubEnv('SUPABASE_ANON_KEY', 'synthetic-anon');

  expect(hasServiceConfig()).toBe(true);
  expect(state.createCalls).toBe(0);

  const svc1 = getServiceClient();
  const svc2 = getServiceClient();
  expect(svc1).toBe(svc2);
  expect(state.createCalls).toBe(1);

  const anonAuth = getAnonClient();
  const anonDb = getAnonClient({ schema: 'voxrelay' });
  expect(anonAuth).not.toBe(anonDb);
  expect(getAnonClient()).toBe(anonAuth);
  expect(state.createCalls).toBe(3);

  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'rotated-service');
  expect(getServiceClient()).not.toBe(svc1);
  expect(state.createCalls).toBe(4);
});
it('caches conclusive public access lock probes only when maxAgeMs is set', async () => {
  vi.stubEnv('SUPABASE_URL', 'http://127.0.0.1:1');
  vi.stubEnv('SUPABASE_ANON_KEY', 'synthetic-anon');
  state.error = { code: '42501' };

  const first = await checkPublicAccessLock({ maxAgeMs: 30_000 });
  state.error = null;
  const cached = await checkPublicAccessLock({ maxAgeMs: 30_000 });
  expect(first.locked).toBe(true);
  expect(cached.locked).toBe(true);

  const fresh = await checkPublicAccessLock();
  expect(fresh.locked).toBe(false);
});
