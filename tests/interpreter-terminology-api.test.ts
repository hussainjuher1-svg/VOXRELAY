// @vitest-environment node
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { afterEach, expect, it, vi } from 'vitest';
import { termCreateSchema } from '../api/_lib/validate.js';

const html = readFileSync('public/interpreter-workspace.html', 'utf8');
const script = readFileSync('public/interpreter-workspace.js', 'utf8');
let dom: JSDOM;
function open(fetchMock: ReturnType<typeof vi.fn>) {
  dom = new JSDOM(html, { url: 'https://voxrelay.test/interpreter-workspace.html#terminology', runScripts: 'outside-only' });
  dom.window.scrollTo = vi.fn();
  dom.window.matchMedia = vi.fn().mockReturnValue({ matches: true });
  Object.defineProperty(dom.window, 'fetch', { value: fetchMock });
  dom.window.eval(script);
  return dom.window.document;
}
async function eventually(check: () => boolean) {
  for (let i = 0; i < 100; i++) { if (check()) return; await new Promise((resolve) => setTimeout(resolve, 5)); }
  throw new Error('Expected UI update did not occur');
}
afterEach(() => dom?.window.close());

it('saves, reloads, escapes and removes personal terms through the API', async () => {
  const rows: Array<{ id: string; label: string; target_lang: string; target_term: string }> = [];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      rows.push({ ...JSON.parse(String(init.body)), id: 'term-1' });
      return { ok: true, json: async () => ({ data: rows[0] }) };
    }
    if (init?.method === 'DELETE') { rows.splice(0, rows.length); return { ok: true, json: async () => ({ ok: true }) }; }
    expect(url).toBe('/api/terms');
    return { ok: true, json: async () => ({ data: rows }) };
  });
  let page = open(fetchMock);
  await eventually(() => page.querySelector('#term-status')?.textContent === '');
  (page.querySelector('#te') as HTMLInputElement).value = '<img src=x onerror=alert(1)>';
  (page.querySelector('#tt') as HTMLInputElement).value = 'Synthetic translation';
  page.querySelector('#af')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await eventually(() => rows.length === 1 && !!page.querySelector('#tl button'));
  expect(page.querySelector('#tl')?.textContent).toContain('<img src=x onerror=alert(1)>');
  expect(page.querySelector('#tl img')).toBeNull();
  dom.window.close();
  page = open(fetchMock);
  await eventually(() => !!page.querySelector('#tl button'));
  expect(page.querySelector('#tl')?.textContent).toContain('Synthetic translation');
  (page.querySelector('#tl button') as HTMLButtonElement).click();
  await eventually(() => rows.length === 0 && page.querySelector('#tl')?.textContent?.includes('No terms yet') === true);
  expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(true);
});

it('shows a read failure rather than claiming an empty glossary', async () => {
  const page = open(vi.fn(async () => ({ ok: false, json: async () => ({}) })));
  await eventually(() => page.querySelector('#term-status')?.textContent?.includes('Could not load') === true);
  expect(page.querySelector('#tl')?.textContent).not.toContain('No terms yet');
});


it('normalizes recognized long language names without truncating unrelated names', () => {
  const parsed = termCreateSchema.parse({ label: 'Hello', source_lang: ' en ', target_lang: 'Western Canadian Inuktitut' });
  expect(parsed.source_lang).toBe('en');
  expect(parsed.target_lang).toBe('ikt');
  expect(termCreateSchema.safeParse({ label: 'Hello', target_lang: 'An unknown language name much too long' }).success).toBe(false);
  const languageBlock = script.split('var LG=`')[1].split('`')[0];
  expect(languageBlock.split('\n').every((line) => [...line.split('|')[0]].length <= 24)).toBe(true);
});
