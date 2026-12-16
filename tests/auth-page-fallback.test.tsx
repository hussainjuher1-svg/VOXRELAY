// @vitest-environment node
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';

// The public login UI (welcome-login.js) is plain browser JS with no Supabase
// client in the bundle: every credential flow goes to /api/auth and nothing
// else. These tests pin that fail-closed behavior — when /api/auth rate limits
// or is unavailable, the page surfaces the server's error verbatim and never
// retries or falls back to a second endpoint.

const html = readFileSync('public/welcome-login.html', 'utf8');
const script = readFileSync('public/welcome-login.js', 'utf8');
let dom: JSDOM;
afterEach(() => dom?.window.close());
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

type Reply = { status: number; body?: Record<string, unknown> };

function loginPage(handler: (url: string, init: { body?: string }) => Reply, query = '') {
  dom = new JSDOM(html, {
    url: `https://preview.example.test/welcome-login.html${query}`,
    runScripts: 'outside-only',
  });
  const fetch = vi.fn(async (url: string, init: { body?: string } = {}) => {
    const reply = handler(url, init);
    return {
      ok: reply.status >= 200 && reply.status < 300,
      status: reply.status,
      json: async () => reply.body ?? {},
    };
  });
  dom.window.fetch = fetch as unknown as typeof dom.window.fetch;
  dom.window.eval(script);
  return { doc: dom.window.document, fetch };
}

function fill(doc: Document, selector: string, value: string) {
  (doc.querySelector(selector) as HTMLInputElement).value = value;
}
function submit(doc: Document) {
  doc.querySelector('form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
}
function signIn(doc: Document, email = 'interp@clinic.org', password = 'ValidStrongPassword123!') {
  fill(doc, '#emailInput', email);
  fill(doc, '#passwordInput', password);
  submit(doc);
}
function fillSignup(doc: Document, email: string) {
  fill(doc, '#nameInput', 'Test Interpreter');
  fill(doc, '#emailInput', email);
  fill(doc, '#passwordInput', 'ValidStrongPassword123!');
  fill(doc, '#languageFrom', 'Rohingya');
  fill(doc, '#languageTo', 'Bengali');
}

describe('Login iframe fail-closed behavior against /api/auth rate limits & 5xx responses', () => {
  it('shows the 503 rate-limit error verbatim on sign-in and only calls /api/auth once', async () => {
    const { doc, fetch } = loginPage(() => ({
      status: 503,
      body: { error: 'Rate limit verification unavailable. Try again shortly.' },
    }));

    signIn(doc);
    await settle();

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe('/api/auth');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({
      action: 'signin',
      email: 'interp@clinic.org',
      password: 'ValidStrongPassword123!',
    });
    expect(doc.querySelector('#formError')?.textContent).toBe(
      'Rate limit verification unavailable. Try again shortly.'
    );
    // Still on the form, nothing entered the app.
    expect(doc.querySelector('#submitBtn')?.hasAttribute('disabled')).toBe(false);
  });

  it('surfaces a 429 sign-in rate limit without retrying through another endpoint', async () => {
    const { doc, fetch } = loginPage(() => ({
      status: 429,
      body: { error: 'Too many sign-in attempts. Please retry later.' },
    }));

    signIn(doc, 'ratelimited@clinic.org');
    await settle();

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe('/api/auth');
    expect(doc.querySelector('#formError')?.textContent).toBe('Too many sign-in attempts. Please retry later.');
  });

  it('does not invent an invalid-credentials message for a generic 5xx on sign-in', async () => {
    const { doc } = loginPage(() => ({ status: 500, body: {} }));
    signIn(doc, 'someone@clinic.org', 'whatever-password');
    await settle();
    expect(doc.querySelector('#formError')?.textContent).toMatch(/sign-in service unavailable/i);
  });

  it('shows a 503 rate-limit error on signup verbatim and posts only to /api/auth', async () => {
    const { doc, fetch } = loginPage(() => ({
      status: 503,
      body: { error: 'Rate limit verification unavailable. Try again shortly.' },
    }), '?mode=signup');

    fillSignup(doc, 'interp@clinic.org');
    submit(doc);
    await settle();

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe('/api/auth');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({
      action: 'signup',
      email: 'interp@clinic.org',
      fullName: 'Test Interpreter',
    });
    expect(doc.querySelector('#formError')?.textContent).toBe(
      'Rate limit verification unavailable. Try again shortly.'
    );
  });

  it('handles a 429 signup limit and a successful signup that requires confirmation', async () => {
    let signupCalls = 0;
    const { doc, fetch } = loginPage(() => {
      signupCalls += 1;
      if (signupCalls === 1) {
        return { status: 429, body: { error: 'Too many signup attempts. Please retry later.' } };
      }
      return { status: 201, body: { ok: true, requiresConfirmation: true, confirmationEmailSent: true } };
    }, '?mode=signup');

    fillSignup(doc, 'ratelimited@clinic.org');
    submit(doc);
    await settle();

    expect(doc.querySelector('#formError')?.textContent).toBe('Too many signup attempts. Please retry later.');
    expect(fetch).toHaveBeenCalledTimes(1);

    submit(doc);
    await settle();

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls.every((call) => call[0] === '/api/auth')).toBe(true);
    // The confirmation guidance is shown as an informational status, not an alert.
    const note = doc.querySelector('#formError');
    expect(note?.textContent).toMatch(/confirm your email/i);
    expect(note?.classList.contains('info')).toBe(true);
    expect(note?.getAttribute('role')).toBe('status');
  });

  it('never returns a signed-in account from a response without a user id', async () => {
    const { doc, fetch } = loginPage(() => ({ status: 200, body: { ok: true } }));
    signIn(doc);
    await settle();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(doc.querySelector('#formError')?.textContent).toMatch(/did not return a signed-in account/i);
  });
});
