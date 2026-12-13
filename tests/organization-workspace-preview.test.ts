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
  dom.window.eval(script);
  return dom.window.document;
}
afterEach(() => dom?.window.close());

describe('organization workspace design preview', () => {
  it('labels sample content and preserves the overview composition', () => {
    const page = openWorkspace();
    expect(page.querySelector('.demo-note')?.textContent).toMatch(/examples; actions and rules are not saved/i);
    expect(page.querySelector('h1')?.textContent).toContain('Good morning, Riverside');
    expect(page.querySelectorAll('.gd .cd')).toHaveLength(4);
    expect(page.querySelectorAll('.cv')).toHaveLength(5);
    expect(html).toContain('<script src="/organization-workspace.js" defer></script>');
  });
  it('opens old deep links and presents briefing as an unsaved preview', () => {
    const page = openWorkspace('#new-request');
    expect(page.querySelector('.dr')?.classList.contains('on')).toBe(true);
    expect(page.querySelector('.dr')?.textContent).toMatch(/no assignment or invitation will be saved or sent/i);
    expect(page.querySelector('h1')?.textContent).toContain('assignments');
  });
  it('filters sample assignments and previews rules without claiming persistence', () => {
    const page = openWorkspace('#assignments');
    (page.querySelector('[data-f="bd"]') as HTMLElement).click();
    expect([...page.querySelectorAll<HTMLElement>('#al > div')].filter(row => !row.hidden)).toHaveLength(1);
    dom.window.location.hash = '#rules';
    dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
    const ai = page.querySelector<HTMLInputElement>('[data-k="ai"]')!;
    ai.click();
    expect(page.querySelector('#pvt')?.textContent).toContain('AI note taker: allowed');
    expect(page.querySelector('#pvt')?.textContent).toContain('not an active policy');
  });
});
