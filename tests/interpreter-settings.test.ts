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
function savedPrefs() {
  return JSON.parse(dom.window.localStorage.getItem('vx-settings') || '{}') as Record<string, unknown>;
}
function fire(el: Element, type: string) {
  el.dispatchEvent(new dom.window.Event(type, { bubbles: true }));
}

describe('interpreter workspace settings', () => {
  it('adds a Settings nav entry and the five-section tabbed settings page', () => {
    const page = openWorkspace('#settings');
    expect(page.querySelector('[data-r="settings"]')?.textContent).toContain('Settings');
    expect(page.querySelector('h1')?.textContent).toContain('settings');
    // Section tabs with tab semantics; Profile open, the rest closed.
    for (const tab of ['profile', 'audio', 'practice', 'privacy', 'ergonomics']) {
      expect(page.querySelector(`[data-tab="${tab}"]`)).not.toBeNull();
      expect(page.querySelector(`#panel-${tab}`)).not.toBeNull();
    }
    expect((page.querySelector('#panel-profile') as HTMLElement).hidden).toBe(false);
    expect((page.querySelector('#panel-audio') as HTMLElement).hidden).toBe(true);
    const audioTab = page.querySelector<HTMLElement>('[data-tab="audio"]')!;
    audioTab.click();
    expect((page.querySelector('#panel-audio') as HTMLElement).hidden).toBe(false);
    expect(audioTab.getAttribute('aria-selected')).toBe('true');

    // Section 1 — Profile & credentials
    for (const id of ['set-name', 'set-bio', 'set-native', 'set-active', 'set-passive', 'set-dialect', 'set-cert-add']) {
      expect(page.querySelector(`#${id}`), id).not.toBeNull();
    }
    // Section 2 — Audio & note taker defaults
    for (const id of ['set-mic', 'set-out', 'set-cam', 'set-stt', 'set-radar-nums', 'set-radar-dates', 'set-radar-gloss', 'set-sym-input', 'set-sym-add']) {
      expect(page.querySelector(`#${id}`), id).not.toBeNull();
    }
    // Section 3 — Practice defaults
    for (const id of ['set-tz', 'set-buffer', 'set-block', 'set-cancel', 'set-currency', 'set-invoice']) {
      expect(page.querySelector(`#${id}`), id).not.toBeNull();
    }
    // Section 4 — Privacy & data controls
    for (const id of ['set-eph', 'set-wipe', 'set-exp-gloss-csv', 'set-exp-gloss-json', 'set-exp-sessions', 'set-chpw', 'set-signout-others', 'set-clear']) {
      expect(page.querySelector(`#${id}`), id).not.toBeNull();
    }
    // Section 5 — Notifications & ergonomics
    for (const id of ['set-remind', 'set-devprompt', 'set-padsize', 'set-padlh', 'set-rm']) {
      expect(page.querySelector(`#${id}`), id).not.toBeNull();
    }
    expect(page.querySelector('#pg')?.textContent).toContain('stored only on this device');
    // Preferences live only under namespaced keys; the pad never persists.
    expect(dom.window.localStorage.getItem('vx-notes')).toBeNull();
  });

  it('persists preferences locally with a save toast, personalizes the greeting, and clears cleanly', async () => {
    const page = openWorkspace('#settings');

    const rm = page.querySelector<HTMLInputElement>('#set-rm')!;
    rm.checked = true;
    fire(rm, 'change');
    expect(page.body.classList.contains('vx-reduced-m')).toBe(true);
    expect(savedPrefs().reduceMotion).toBe(true);
    expect(dom.window.localStorage.getItem('vx-notes')).toBeNull();

    // Language pair defaults (Active B / Passive C) persist for the assignment form.
    const active = page.querySelector<HTMLSelectElement>('#set-active')!;
    const passive = page.querySelector<HTMLSelectElement>('#set-passive')!;
    active.value = 'Arabic';
    passive.value = 'French';
    fire(active, 'change');
    fire(passive, 'change');
    expect(savedPrefs().activeB).toBe('Arabic');
    expect(savedPrefs().passiveC).toBe('French');

    // Note-taker + practice defaults persist as device preferences.
    const radarNums = page.querySelector<HTMLInputElement>('#set-radar-nums')!;
    radarNums.checked = false;
    fire(radarNums, 'change');
    expect(savedPrefs().radarNums).toBe(false);

    const wipe = page.querySelector<HTMLSelectElement>('#set-wipe')!;
    wipe.value = '15';
    fire(wipe, 'change');
    expect(savedPrefs().wipe).toBe('15');

    const stt = page.querySelector<HTMLSelectElement>('#set-stt')!;
    stt.value = 'ur-PK';
    fire(stt, 'change');
    expect(savedPrefs().stt).toBe('ur-PK');

    // Ephemeral zero-retention stays on even if the toggle is switched off.
    const eph = page.querySelector<HTMLInputElement>('#set-eph')!;
    eph.checked = false;
    fire(eph, 'change');
    expect(eph.checked).toBe(true);

    // Save-confirmation toast settles after the dirty indication.
    const toastText = page.querySelector('#set-toast-text')?.textContent || '';
    expect(['Saving…', 'Preferences saved on this device', 'Zero-retention audio is always on']).toContain(toastText);
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(page.querySelector('#set-toast-text')?.textContent).toContain('Preferences saved on this device');

    const name = page.querySelector<HTMLInputElement>('#set-name')!;
    name.value = 'Sara';
    fire(name, 'input');

    (page.querySelector('[data-r="overview"]') as HTMLElement).click();
    expect(page.querySelector('h1')?.textContent).toContain('Welcome back, Sara.');

    (page.querySelector('[data-r="settings"]') as HTMLElement).click();
    (page.querySelector('#set-clear') as HTMLElement).click();
    expect(dom.window.localStorage.getItem('vx-settings')).toBeNull();
    expect(page.body.classList.contains('vx-reduced-m')).toBe(false);
    expect(page.querySelector('#set-status')?.textContent).toContain('cleared');
    expect(dom.window.localStorage.getItem('vx-notes')).toBeNull();
  });

  it('wires note-taker defaults, exports, and security without storing notes', () => {
    // Settings feed the pad and radar instead of duplicating those pages.
    expect(script).toContain('applySettingsToNotes()');
    expect(script).toContain('id="radar-sec-nums"');
    expect(script).toContain('id="radar-sec-gloss"');
    // Shorthand presets come from settings with the shipped defaults as fallback.
    expect(script).toContain('VX_DEFAULT_SYMBOLS');
    expect(script).toContain('vxSettings.symbols');
    // Device selectors enumerate with a permission-safe fallback.
    expect(script).toContain('enumerateDevices');
    // Zero-retention cannot be switched off from the UI.
    expect(script).toContain('Zero-retention audio is always on');
    // Exports read account records and download locally.
    expect(script).toContain("fetchJson('/api/terms')");
    expect(script).toContain("fetchJson('/api/assignments')");
    expect(script).toContain('URL.createObjectURL');
    // Security actions stay inside the authenticated shell boundary.
    expect(script).toContain("{type:'voxrelay-change-password'}");
    expect(script).toContain("{type:'voxrelay-signout-others'}");
    expect(script).toContain('voxrelay-security-result');
    expect(script).toContain("VXSET_KEY='vx-settings'");
    expect(script).not.toContain('localStorage.setItem("vx-notes"');
    expect(script).not.toContain("localStorage.setItem('vx-notes'");
    expect(script).toContain('vx-notes');
  });

  it('keeps the default greeting and never persists notes', () => {
    const page = openWorkspace();
    expect(page.querySelector('h1')?.textContent).toContain('Welcome back, interpreter.');
    expect(script).not.toContain('localStorage.setItem("vx-notes"');
    expect(script).not.toContain("localStorage.setItem('vx-notes'");
    expect(script).toContain('vx-settings');
  });
});
