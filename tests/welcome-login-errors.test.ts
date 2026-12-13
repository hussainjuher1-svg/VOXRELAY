// @vitest-environment node
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';

const html = readFileSync('public/welcome-login.html', 'utf8');
const inlineScript = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
let dom: JSDOM;
afterEach(() => dom?.window.close());

function loginPage(status: number) {
  dom = new JSDOM(html, { url: 'https://preview.example.test/welcome-login.html', runScripts: 'outside-only' });
  const fetch = vi.fn(async () => ({ ok: false, status, json: async () => ({}) }));
  dom.window.fetch = fetch as unknown as typeof dom.window.fetch;
  dom.window.eval(inlineScript!);
  const doc = dom.window.document;
  (doc.querySelector('#em') as HTMLInputElement).value = 'test@example.test';
  (doc.querySelector('#pw') as HTMLInputElement).value = '  password with spaces  ';
  return { doc, fetch };
}

describe('welcome sign-in error handling', () => {
  it('sends the password exactly as entered', async () => {
    const { fetch } = loginPage(401);
    await (dom.window as unknown as { onSubmit: () => Promise<void> }).onSubmit();
    const payload = JSON.parse(fetch.mock.calls[0][1].body);
    expect(payload.password).toBe('  password with spaces  ');
  });
  it('does not label a server error as invalid credentials', async () => {
    const { doc } = loginPage(503);
    await (dom.window as unknown as { onSubmit: () => Promise<void> }).onSubmit();
    expect(doc.querySelector('#msg')?.textContent).toMatch(/sign-in service unavailable/i);
  });
  it('keeps the generic invalid-credentials message for a 401', async () => {
    const { doc } = loginPage(401);
    await (dom.window as unknown as { onSubmit: () => Promise<void> }).onSubmit();
    expect(doc.querySelector('#msg')?.textContent).toBe('Invalid email or password.');
  });
});
