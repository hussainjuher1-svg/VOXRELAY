// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const html = readFileSync('public/interpreter-workspace.html', 'utf8');
const script = readFileSync('public/interpreter-workspace.js', 'utf8');
let dom: JSDOM;
function openWorkspace(hash = '') {
  dom = new JSDOM(html, { url: `https://voxrelay.test/interpreter-workspace.html${hash}`, runScripts: 'outside-only' });
  dom.window.scrollTo = vi.fn();
  dom.window.matchMedia = vi.fn().mockReturnValue({ matches: true });
  dom.window.eval(script);
  return dom.window.document;
}
afterEach(() => dom?.window.close());

describe('interpreter workspace settings', () => {
  it('adds a Settings nav entry and settings page', () => {
    const page = openWorkspace('#settings');
    expect(page.querySelector('[data-r="settings"]')?.textContent).toContain('Settings');
    expect(page.querySelector('h1')?.textContent).toContain('settings');
    expect(page.querySelector('#set-name')).not.toBeNull();
    expect(page.querySelector('#set-pair-from')).not.toBeNull();
    expect(page.querySelector('#set-pair-to')).not.toBeNull();
    expect(page.querySelector('#set-rm')).not.toBeNull();
    expect(page.querySelector('#set-cp')).not.toBeNull();
    expect(page.querySelector('#set-notif')).not.toBeNull();
    expect(page.querySelector('#set-clear')).not.toBeNull();
    expect(page.querySelector('#pg')?.textContent).toContain('stored only on this device');
  });

  it('persists device preferences locally, personalizes the greeting, and clears cleanly', () => {
    const page = openWorkspace('#settings');
    const rm = page.querySelector<HTMLInputElement>('#set-rm')!;
    rm.checked = true;
    rm.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    expect(page.body.classList.contains('vx-reduced-m')).toBe(true);
    const saved = JSON.parse(dom.window.localStorage.getItem('vx-settings') || '{}') as { reduceMotion?: boolean };
    expect(saved.reduceMotion).toBe(true);
    expect(dom.window.localStorage.getItem('vx-notes')).toBeNull();

    // Pair defaults persist for the assignment form.
    const from = page.querySelector<HTMLSelectElement>('#set-pair-from')!;
    const to = page.querySelector<HTMLSelectElement>('#set-pair-to')!;
    from.value = 'Arabic';
    to.value = 'French';
    from.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    to.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    const savedPair = JSON.parse(dom.window.localStorage.getItem('vx-settings') || '{}') as { pairFrom?: string; pairTo?: string };
    expect(savedPair.pairFrom).toBe('Arabic');
    expect(savedPair.pairTo).toBe('French');

    const name = page.querySelector<HTMLInputElement>('#set-name')!;
    name.value = 'Sara';
    name.dispatchEvent(new dom.window.Event('input', { bubbles: true }));

    (page.querySelector('[data-r="overview"]') as HTMLElement).click();
    expect(page.querySelector('h1')?.textContent).toContain('Welcome back, Sara.');

    (page.querySelector('[data-r="settings"]') as HTMLElement).click();
    (page.querySelector('#set-clear') as HTMLElement).click();
    expect(dom.window.localStorage.getItem('vx-settings')).toBeNull();
    expect(page.body.classList.contains('vx-reduced-m')).toBe(false);
    expect(page.querySelector('#set-status')?.textContent).toContain('cleared');
  });

  it('keeps the default greeting and never persists notes', () => {
    const page = openWorkspace();
    expect(page.querySelector('h1')?.textContent).toContain('Welcome back, interpreter.');
    expect(script).not.toContain('localStorage.setItem("vx-notes"');
    expect(script).not.toContain("localStorage.setItem('vx-notes'");
    expect(script).toContain('vx-settings');
  });
});
