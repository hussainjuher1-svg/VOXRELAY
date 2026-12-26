// @vitest-environment node
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';

const html = readFileSync('public/welcome-login.html', 'utf8');
const script = readFileSync('public/welcome-login.js', 'utf8');
let dom: JSDOM;
afterEach(() => dom?.window.close());
const settle = () => new Promise(resolve => setTimeout(resolve, 0));
function loginPage(status: number, query = '', embedded = false) {
  dom = new JSDOM(html, { url: `https://preview.example.test/welcome-login.html${query}`, runScripts: 'outside-only' });
  const fetch = vi.fn(async () => ({ ok: status === 200, status, json: async () => ({}) }));
  dom.window.fetch = fetch as unknown as typeof dom.window.fetch;
  const parent = { postMessage: vi.fn() };
  if (embedded) {
    Object.defineProperty(dom.window, 'frameElement', { value: { hasAttribute: (name: string) => name === 'data-voxrelay-login-frame' } });
    Object.defineProperty(dom.window, 'parent', { value: parent });
  }
  dom.window.eval(script);
  return { doc: dom.window.document, fetch, parent };
}
function submit(doc: Document) { doc.querySelector('form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })); }
function fill(doc: Document, selector: string, value: string) { (doc.querySelector(selector) as HTMLInputElement).value = value; }

describe('welcome sign-in and supplied design', () => {
  it('sends the password exactly as entered', async () => {
    const { doc, fetch } = loginPage(401);
    fill(doc, '#emailInput', 'test@example.test'); fill(doc, '#passwordInput', '  password with spaces  ');
    submit(doc); await settle();
    expect(JSON.parse(fetch.mock.calls[0][1].body).password).toBe('  password with spaces  ');
    expect(doc.querySelector('#formError')?.textContent).toBe('Invalid email or password.');
  });
  it('does not label a server error as invalid credentials', async () => {
    const { doc } = loginPage(503);
    fill(doc, '#emailInput', 'test@example.test'); fill(doc, '#passwordInput', 'pass'); submit(doc); await settle();
    expect(doc.querySelector('#formError')?.textContent).toMatch(/sign-in service unavailable/i);
  });
  it('switches role theme, illustrations, tabs and exposes honest SSO messaging', async () => {
    const { doc, fetch } = loginPage(200);
    (doc.querySelector('#roleOrgBtn') as HTMLElement).click();
    expect(doc.body.classList.contains('org-mode')).toBe(true);
    expect(doc.querySelector('#sceneOrgLeft')?.classList.contains('is-active')).toBe(true);
    expect(doc.querySelector('#sceneOrgLeft')?.classList.contains('active')).toBe(true);
    expect(doc.querySelector('#sceneInterpreterLeft')?.classList.contains('is-active')).toBe(false);
    expect(doc.querySelector('#modeTabs')?.textContent).toContain('Request access');
    (doc.querySelector('#ssoBtn') as HTMLElement).click();
    expect(doc.querySelector('#cardSub')?.textContent).toMatch(/not enabled/i);
    submit(doc); await settle();
    expect(fetch).not.toHaveBeenCalled();
    expect(doc.querySelector('#formError')?.textContent).toMatch(/not enabled/i);
  });
  it('preserves signup deep links and the organization request endpoint', async () => {
    const { doc, fetch } = loginPage(200, '?mode=signup');
    expect(doc.querySelector('#nameInput')).not.toBeNull();
    (doc.querySelector('#roleOrgBtn') as HTMLElement).click();
    [...doc.querySelectorAll<HTMLButtonElement>('.mode-tab')].find(x => x.textContent === 'Request access')!.click();
    fill(doc, '#orgNameInput', 'Test clinic'); fill(doc, '#emailInput', 'coordinator@example.test');
    const consent = doc.querySelector<HTMLInputElement>('#org-consent')!;
    expect(consent.checked).toBe(false);
    submit(doc); await settle();
    expect(fetch).not.toHaveBeenCalled();
    expect(doc.querySelector('#formError')?.textContent).toMatch(/consent/i);
    consent.checked = true;
    submit(doc); await settle();
    expect(fetch.mock.calls[0][0]).toBe('/api/contact');
    expect(JSON.parse(fetch.mock.calls[0][1].body).organization).toBe('Test clinic');
    expect(JSON.parse(fetch.mock.calls[0][1].body).consent).toBe(true);
    expect(doc.querySelector('#formError')?.textContent).toMatch(/request received/i);
  });
  it('starts with no fixed pair and accepts user-chosen languages without claiming they are saved', async () => {
    const { doc, fetch } = loginPage(200, '?mode=signup');
    expect((doc.querySelector('#languageFrom') as HTMLInputElement).value).toBe('');
    expect((doc.querySelector('#languageTo') as HTMLInputElement).value).toBe('');
    expect(doc.querySelectorAll('#languageOptions option').length).toBeGreaterThan(100);
    expect(doc.querySelector('#dynamicFields')?.textContent).toMatch(/not saved yet/i);
    fill(doc, '#nameInput', 'Test Interpreter'); fill(doc, '#emailInput', 'test@example.test'); fill(doc, '#passwordInput', 'long test password');
    submit(doc); await settle();
    expect(fetch).not.toHaveBeenCalled();
    expect(doc.querySelector('#formError')?.textContent).toMatch(/both languages/i);
    fill(doc, '#languageFrom', 'Rohingya'); fill(doc, '#languageTo', 'Another language');
    submit(doc); await settle();
    expect(fetch).toHaveBeenCalledOnce();
  });
  it('removes the woven strip from both role views while keeping the form card', () => {
    const { doc } = loginPage(200);
    expect(doc.querySelector('.auth-card')).not.toBeNull();
    expect(doc.querySelector('.woven-trim')).toBeNull();
    (doc.querySelector('#roleOrgBtn') as HTMLElement).click();
    expect(doc.querySelector('.auth-card')).not.toBeNull();
    expect(doc.querySelector('.woven-trim')).toBeNull();
  });
  it('links the standalone wordmark to the homepage without sample-fill controls', () => {
    const { doc } = loginPage(200);
    const home = doc.querySelector<HTMLAnchorElement>('.wordmark');
    expect(home?.getAttribute('href')).toBe('/');
    expect(home?.getAttribute('target')).toBeNull();
    expect(home?.getAttribute('aria-label')).toBe('VoxRelay home');
    expect(doc.querySelector('#demoFillBtn')).toBeNull();
    expect(doc.querySelector('.masthead')?.textContent || '').not.toContain('Fill sample');
  });
  it('asks the app frame to navigate home, while preserving modified link clicks', () => {
    const { doc, parent } = loginPage(200, '', true);
    const home = doc.querySelector('.wordmark')!;
    parent.postMessage.mockClear();
    const click = new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    home.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(parent.postMessage).toHaveBeenCalledWith({ type: 'voxrelay-auth-home' }, 'https://preview.example.test');
    parent.postMessage.mockClear();
    const modified = new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
    home.dispatchEvent(modified);
    expect(modified.defaultPrevented).toBe(false);
    expect(parent.postMessage).not.toHaveBeenCalled();
  });
  it('submits forgot_password requests to /api/auth', async () => {
    const { doc, fetch } = loginPage(200);
    [...doc.querySelectorAll<HTMLButtonElement>('.mode-tab')].find(x => x.textContent === 'Forgot password')!.click();
    fill(doc, '#emailInput', 'test@example.test'); submit(doc); await settle();
    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch.mock.calls[0][0]).toBe('/api/auth');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ action: 'forgot_password', email: 'test@example.test' });
  });
  it('uses local fonts and a CSP-compatible external script', () => {
    expect(html).toContain('<script src="/welcome-login.js" defer></script>');
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).toContain('prefers-reduced-motion:reduce');
    expect(html).toContain('id="sceneInterpreterLeft"');
    expect(html).toContain('id="sceneOrgLeft"');
    expect(html).toContain('/images/auth/interpreter-gallery.webp');
    expect(html).toContain('/images/auth/organization-hall.webp');
    expect(html).not.toContain('sceneOrgRight');
  });
});
