// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const html = readFileSync('public/organization-workspace.html', 'utf8');
const script = readFileSync('public/organization-workspace.js', 'utf8');
let dom: JSDOM;
function openWorkspace(hash = '') {
  dom = new JSDOM(html, { url: `https://voxrelay.test/organization-workspace.html${hash}`, runScripts: 'outside-only' });
  dom.window.scrollTo = vi.fn();
  dom.window.matchMedia = vi.fn().mockReturnValue({ matches: true });
  dom.window.eval(script);
  return dom.window.document;
}
afterEach(() => dom?.window.close());

describe('organization workspace (supplied multi-page mockup)', () => {
  it('renders the supplied overview with its navigation, coverage and rules cards', () => {
    const page = openWorkspace();
    expect(page.querySelector('h1')?.textContent).toContain('Good morning, Riverside');
    expect(page.querySelectorAll('.gd .cd')).toHaveLength(4);
    expect(page.querySelectorAll('.cv')).toHaveLength(5);
    expect(page.querySelectorAll('.nv')).toHaveLength(7);
    expect(html).toContain('<script src="/organization-workspace.js" defer></script>');
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).toContain("font-family:\"DM Mono\"");
    expect(html).not.toContain('Workspace Mono');
    expect(html).not.toContain('demo-note');
    expect(html).not.toContain('demo-side');
  });

  it('keeps the supplied pages, drawer, assignment filters and live rules preview', () => {
    const page = openWorkspace('#assignments');
    expect(page.querySelector('h1')?.textContent).toContain('assignments');
    (page.querySelector('[data-f="bd"]') as HTMLElement).click();
    expect([...page.querySelectorAll<HTMLElement>('#al > div')].filter((row) => !row.hidden)).toHaveLength(1);

    (page.querySelector('#ta [data-d="as"]') as HTMLElement).click();
    expect(page.querySelector('.dr')?.classList.contains('on')).toBe(true);
    expect(page.querySelector('.dr h2')?.textContent).toBe('New assignment');
    const briefing = page.querySelector<HTMLTextAreaElement>('#db')!;
    briefing.value = 'Patient John Smith, DOB 12/04/1980, MRN 1234567';
    briefing.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    expect(page.querySelector('#dw')?.textContent).toMatch(/may contain an identifier/i);
    expect(page.querySelector('#dw')?.className).toContain('bad');

    dom.window.location.hash = '#rules';
    dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
    const ai = page.querySelector<HTMLInputElement>('[data-k="ai"]')!;
    ai.click();
    expect(page.querySelector('#pvt')?.textContent).toContain('AI note taker: allowed');

    dom.window.location.hash = '#interpreters';
    dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
    expect(page.querySelector('h1')?.textContent).toContain('interpreters');
    expect(page.querySelectorAll('.gr3 .ic2')).toHaveLength(6);
    (page.querySelector('#ta [data-d="iv"]') as HTMLElement).click();
    expect(page.querySelector('.dr h2')?.textContent).toBe('Invite interpreter');
  });

  it('falls back to the overview for unknown hashes and opens the command palette', () => {
    const page = openWorkspace('#new-request');
    expect(page.querySelector('h1')?.textContent).toContain('Good morning, Riverside');
    expect(page.querySelector('.dr')?.classList.contains('on')).toBe(false);

    (page.querySelector('#kb') as HTMLElement).click();
    expect(page.querySelector('#pal')?.classList.contains('on')).toBe(true);
    expect(page.querySelectorAll('#pl a[data-p]').length).toBeGreaterThan(5);
  });

  it('keeps the sign-out bridge without changing the supplied sidebar content', () => {
    expect(script).toContain("type:'voxrelay-signout'");
    expect(script).toContain("type:'voxrelay-ready'");
    expect(script).toContain("ev.data.type!=='voxrelay-user'");
    expect(script).toContain("type:'voxrelay-loading-navigation'");
    expect(script).toContain('Good morning, <em>Riverside.</em>');
  });
});
