// @vitest-environment node
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { afterEach, expect, it, vi } from 'vitest';
const html = readFileSync('public/interpreter-workspace.html', 'utf8');
const script = readFileSync('public/interpreter-workspace.js', 'utf8');
let dom: JSDOM;
function open(fetchMock: ReturnType<typeof vi.fn>, hash = '#sessions') {
  dom = new JSDOM(html, { url: `https://voxrelay.test/interpreter-workspace.html${hash}`, runScripts: 'outside-only' });
  dom.window.scrollTo = vi.fn(); dom.window.matchMedia = vi.fn().mockReturnValue({ matches: true });
  Object.defineProperty(dom.window, 'fetch', { value: fetchMock }); dom.window.eval(script);
  return dom.window.document;
}
async function eventually(check: () => boolean) {
  for (let i = 0; i < 100; i++) { if (check()) return; await new Promise((resolve) => setTimeout(resolve, 5)); }
  throw new Error('Expected UI update did not occur');
}
afterEach(() => dom?.window.close());
it('creates and reloads an assignment without rendering server strings as markup', async () => {
  const rows: Array<Record<string, unknown>> = [];
  const mock = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      rows.push({ ...JSON.parse(String(init.body)), id: 'a-1', ref: '<img src=x onerror=alert(1)>', status: 'scheduled' });
      return { ok: true, json: async () => ({ data: rows[0] }) };
    }
    return { ok: true, json: async () => ({ data: rows }) };
  });
  let page = open(mock);
  await eventually(() => page.querySelector('#alist')?.textContent?.includes('No sessions') === true);
  (page.querySelector('[data-d="log"]') as HTMLElement).click();
  (page.querySelector('#lf-lang') as HTMLInputElement).value = 'English-Bengali';
  (page.querySelector('#lf-start') as HTMLInputElement).value = '2027-01-01T10:00';
  page.querySelector('#log-form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await eventually(() => page.querySelector('#log-status')?.textContent === 'Assignment saved.');
  await eventually(() => !!page.querySelector('#alist .pick'));
  expect(page.querySelector('#alist')?.textContent).toContain('<img src=x onerror=alert(1)>');
  expect(page.querySelector('#alist img')).toBeNull();
  dom.window.close(); page = open(mock);
  await eventually(() => !!page.querySelector('#alist .pick'));
  expect(page.querySelector('#adet')?.textContent).toContain('English-Bengali');
});
it('reports a failed assignment load instead of showing an empty list', async () => {
  const page = open(vi.fn(async () => ({ ok: false, json: async () => ({}) })));
  await eventually(() => page.querySelector('#alist')?.textContent?.includes('Could not load') === true);
  expect(page.querySelector('#alist')?.getAttribute('role')).not.toBe('status');
  expect(page.querySelector('#alist')?.textContent).not.toContain('No sessions match');
});
it('persists checklist edits and sends versioned transitions from the real session layout', async () => {
  const row = { id: 'a1', ref: 'VR-ONE', status: 'scheduled', updated_at: 'version-1', start_at: '2027-01-01T10:00:00Z',
    duration_minutes: 30, language_pair: 'en-bn', modality: 'video_remote', checklist: [] as Array<{ label: string; done: boolean }> };
  const patches: Array<Record<string, unknown>> = [];
  const mock = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'PATCH') {
      const body = JSON.parse(String(init.body)); patches.push(body);
      if (body.checklist) row.checklist = body.checklist;
      if (body.action === 'mark_ready') row.status = 'preparation_required';
      row.updated_at = `version-${patches.length + 1}`;
      return { ok: true, json: async () => ({ data: row }) };
    }
    return { ok: true, json: async () => ({ data: [row] }) };
  });
  let page = open(mock);
  await eventually(() => !!page.querySelector('#checklist-form'));
  (page.querySelector('#checklist-item') as HTMLInputElement).value = 'Review glossary';
  page.querySelector('#checklist-form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await eventually(() => patches.length === 1 && !!page.querySelector('[data-check]'));
  expect(patches[0]).toMatchObject({ action: 'update_preparation', expected_updated_at: 'version-1', checklist: [{ label: 'Review glossary', done: false }] });
  (page.querySelector('[data-check]') as HTMLInputElement).click();
  await eventually(() => patches.length === 2 && page.querySelector('#session-feedback')?.textContent === 'Assignment updated.' && (page.querySelector('[data-check]') as HTMLInputElement)?.checked && !(page.querySelector('[data-action="mark_ready"]') as HTMLButtonElement)?.disabled);
  expect(patches[1]).toMatchObject({ expected_updated_at: 'version-2', checklist: [{ label: 'Review glossary', done: true }] });
  (page.querySelector('[data-action="mark_ready"]') as HTMLElement).click();
  await eventually(() => patches.length === 3 && page.querySelector('#session-feedback')?.textContent?.includes('Not ready yet') === true);
  dom.window.close(); page = open(mock);
  await eventually(() => !!page.querySelector('[data-check]'));
  expect((page.querySelector('[data-check]') as HTMLInputElement).checked).toBe(true);
  (page.querySelector('[data-remove]') as HTMLElement).click();
  await eventually(() => patches.length === 4 && page.querySelector('#adet')?.textContent?.includes('No checklist items yet') === true);
  expect(patches[3]).toMatchObject({ action: 'update_preparation', checklist: [] });
});
it('reuses a creation key after an uncertain response and exposes a conflict', async () => {
  const keys: string[] = [];
  const mock = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      keys.push((init.headers as Record<string, string>)['Idempotency-Key']);
      if (keys.length === 1) throw new Error('Network error');
      if (keys.length === 2) return { ok: false, status: 409, json: async () => ({ error: 'Idempotency key already used with different input.' }) };
      return { ok: true, json: async () => ({ data: {} }) };
    }
    return { ok: true, json: async () => ({ data: [] }) };
  });
  const page = open(mock); await eventually(() => page.querySelector('#alist')?.textContent?.includes('No sessions') === true);
  (page.querySelector('[data-d="log"]') as HTMLElement).click();
  (page.querySelector('#lf-lang') as HTMLInputElement).value = 'en-bn';
  (page.querySelector('#lf-start') as HTMLInputElement).value = '2027-01-01T10:00';
  const submit = () => page.querySelector('#log-form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  submit(); await eventually(() => page.querySelector('#log-status')?.textContent === 'Network error');
  submit(); await eventually(() => page.querySelector('#log-status')?.textContent?.includes('Idempotency key') === true);
  expect(keys).toHaveLength(2); expect(keys[0]).toBeTruthy(); expect(keys[1]).toBe(keys[0]);
  submit(); await eventually(() => page.querySelector('#log-status')?.textContent === 'Assignment saved.');
  expect(keys[2]).toBe(keys[0]);
});

it('reuses a pending creation key across iframe reload using sessionStorage', async () => {
  const keys: string[] = [];
  const mock = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      keys.push((init.headers as Record<string, string>)['Idempotency-Key']);
      if (keys.length === 1) throw new Error('Network error');
      return { ok: true, json: async () => ({ data: {} }) };
    }
    return { ok: true, json: async () => ({ data: [] }) };
  });
  let page = open(mock);
  await eventually(() => page.querySelector('#alist')?.textContent?.includes('No sessions') === true);
  (page.querySelector('[data-d="log"]') as HTMLElement).click();
  (page.querySelector('#lf-lang') as HTMLInputElement).value = 'en-bn';
  (page.querySelector('#lf-start') as HTMLInputElement).value = '2027-01-01T10:00';
  page.querySelector('#log-form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await eventually(() => page.querySelector('#log-status')?.textContent === 'Network error');
  const savedCreateKey = dom.window.sessionStorage.getItem('voxrelay:assignment-create-key');
  expect(savedCreateKey).toBeTruthy();
  dom.window.close();

  page = open(mock);
  dom.window.sessionStorage.setItem('voxrelay:assignment-create-key', savedCreateKey!);
  await eventually(() => page.querySelector('#alist')?.textContent?.includes('No sessions') === true);
  (page.querySelector('[data-d="log"]') as HTMLElement).click();
  (page.querySelector('#lf-lang') as HTMLInputElement).value = 'en-bn';
  (page.querySelector('#lf-start') as HTMLInputElement).value = '2027-01-01T10:00';
  page.querySelector('#log-form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await eventually(() => page.querySelector('#log-status')?.textContent === 'Assignment saved.');
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
  expect(dom.window.sessionStorage.getItem('voxrelay:assignment-create-key')).toBeNull();
});
