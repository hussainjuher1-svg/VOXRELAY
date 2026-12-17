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
