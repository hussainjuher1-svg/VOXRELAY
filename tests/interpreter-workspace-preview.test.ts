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
    expect(page.querySelector('.demo-note')?.textContent).toMatch(/assignments and terminology use your account.*examples.*not saved.*sensitive/i);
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
  it('keeps the session layout when account data cannot be loaded', () => {
    const page = openWorkspace('#assignments');
    expect(page.querySelector('h1')?.textContent).toContain('sessions');
    expect(page.querySelector('#pg')?.textContent).not.toContain('Pediatric intake');
  });
  it('provides a privacy-conscious assignment form', () => {
    const page = openWorkspace();
    (page.querySelector('[data-d="log"]') as HTMLElement).click();
    expect(page.querySelector('#log-form')).not.toBeNull();
    expect(page.querySelector('#lf-client')).toBeNull();
    expect(page.querySelector('#lf-start')).not.toBeNull();
  });
  it('starts empty with zero fake demo turns, preserves typed notes without localStorage, and detects live state honestly', async () => {
    const page = openWorkspace('#notes');
    expect(page.querySelector('h1')?.textContent).toContain('notes');
    expect(page.querySelector('#pg')?.textContent).toMatch(/never stored.*zero fake samples/i);
    expect(page.querySelector('#convo')?.textContent).not.toContain('blood thinner');
    expect(script).not.toMatch(/SpeechRecognition|webkitSpeechRecognition/);

    // Turning on Note Taker with no speech or typed notes does not invent fake output
    const toggle = page.querySelector<HTMLButtonElement>('#live-toggle')!;
    toggle.click();
    await new Promise((r) => setTimeout(r, 80));
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect((page.querySelector('#out') as HTMLElement).hidden).toBe(true);
    expect(page.querySelector('#detector-status')?.textContent).toMatch(/Waiting|Mic/i);

    const pad = page.querySelector<HTMLTextAreaElement>('#pad')!;
    pad.value = 'Synthetic typed note';
    pad.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    expect(pad.value).toBe('Synthetic typed note');
    expect(dom.window.localStorage.getItem('vx-notes')).toBeNull();
    (page.querySelector('#ti') as HTMLInputElement).value = 'Synthetic typed line';
    page.querySelector('#tf')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    expect(page.querySelector('#convo')?.textContent).toContain('Synthetic typed line');
    expect(page.querySelector('[data-ai="actions"]')).not.toBeNull();
    expect(page.querySelector('[data-ai="debrief"]')).not.toBeNull();
  });
});
