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

describe('independent interpreter design preview', () => {
  it('uses the provided design, local fonts and an external script compatible with CSP', () => {
    const page = openWorkspace();
    expect(page.querySelector('h1')?.textContent).toContain('Welcome back');
    expect(page.querySelector('.demo-note')?.textContent).toMatch(/examples.*not saved.*terminology is saved.*sensitive/i);
    expect(page.querySelectorAll('.gd .cd')).toHaveLength(4);
    expect(html).toContain('<script src="/interpreter-workspace.js" defer></script>');
    expect(html).not.toContain('fonts.googleapis.com');
    expect(script).not.toContain('mojibullah362@gmail.com');
  });
  it('preserves deep links and clearly labels schedule changes as unsaved', () => {
    const page = openWorkspace('#availability');
    expect(page.querySelector('h1')?.textContent).toContain('Schedule');
    (page.querySelector('#sv') as HTMLElement).click();
    expect(page.querySelector('#svm')?.textContent).toMatch(/not saved/i);
  });
  it('shows fictional sessions without fake accept or decline actions', () => {
    const page = openWorkspace('#assignments');
    expect(page.querySelector('h1')?.textContent).toContain('sessions');
    const pending = [...page.querySelectorAll<HTMLElement>('.pick')].find(el => el.textContent?.includes('Pediatric'))!;
    pending.click();
    expect(page.querySelector('#adet')?.textContent).toContain('Pending');
    expect(page.querySelector('#adet')?.textContent).not.toMatch(/accept booking|decline/i);
  });
  it('does not claim to save a session when the preview form is submitted', () => {
    const page = openWorkspace();
    (page.querySelector('[data-d="log"]') as HTMLElement).click();
    page.querySelector('#log-form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    expect(page.querySelector('#log-status')?.textContent).toMatch(/no session was saved/i);
  });
  it('disables speech dictation while preserving typed notes', () => {
    const page = openWorkspace('#notes');
    expect(page.querySelector('h1')?.textContent).toContain('notes');
    expect(page.querySelector('#pg')?.textContent).toMatch(/stored in this browser.*dictation is unavailable/i);
    const mic = page.querySelector<HTMLButtonElement>('#mic')!;
    expect(mic.disabled).toBe(true);
    expect(mic.textContent).toMatch(/dictation unavailable/i);
    expect(script).not.toMatch(/SpeechRecognition|webkitSpeechRecognition/);
    const pad = page.querySelector<HTMLTextAreaElement>('#pad')!;
    pad.value = 'Synthetic typed note';
    pad.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    expect(dom.window.localStorage.getItem('vx-notes')).toBe('Synthetic typed note');
    (page.querySelector('#ti') as HTMLInputElement).value = 'Synthetic typed line';
    page.querySelector('#tf')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    expect(page.querySelector('#convo')?.textContent).toContain('Synthetic typed line');
    expect(page.querySelector('[data-ai="actions"]')).not.toBeNull();
    expect(page.querySelector('[data-ai="debrief"]')).not.toBeNull();
  });
});
