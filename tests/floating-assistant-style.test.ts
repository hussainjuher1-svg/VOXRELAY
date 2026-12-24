// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Vitest runs from the repo root; import.meta.url is not a file:// URL
// under the jsdom environment, so resolve relative to the cwd instead.
const helperCss = readFileSync(join(process.cwd(), 'src/components/floating-assistant.css'), 'utf8');
const publicCss = readFileSync(join(process.cwd(), 'src/components/public-mymind.css'), 'utf8');

describe('VoxRelay Helper visual system', () => {
  it('uses the unified --vx-* palette, not the legacy green spruce', () => {
    expect(helperCss).not.toContain('#0f4c45');
    expect(helperCss).not.toContain('#0b3a34');
    expect(helperCss).toContain('#a84a2a');
    expect(helperCss).toContain('#8c3c21');
    expect(helperCss).toContain('#2b698c');
    expect(helperCss).toContain('#faf9f5');
    expect(helperCss).toContain('#141413');
  });

  it('keeps every panel surface opaque so page text cannot bleed through', () => {
    expect(helperCss).not.toContain('rgba(245, 242, 234, 0.78)');
    expect(helperCss).not.toContain('background: transparent;\n  border-bottom');
    expect(helperCss).toContain('background: linear-gradient(180deg, #ffffff 0%, #fbf9f4 100%)');
    expect(helperCss).toContain('background: var(--helper-bg-outer)');
    expect(helperCss).toContain('background-color: var(--helper-bg-outer)');
    expect(helperCss).toContain('background: #ffffff');
    expect(helperCss).toContain('color-scheme: light');
  });

  it('neutralises autofill and pseudo-element artefacts on the composer field', () => {
    expect(helperCss).not.toContain('field-sizing');
    expect(helperCss).toContain(':-webkit-autofill');
    expect(helperCss).toContain('-webkit-box-shadow: 0 0 0 1000px #ffffff inset');
    expect(helperCss).toContain('.assistant-form textarea::before');
    expect(helperCss).toContain('.assistant-form::after');
    expect(helperCss).toContain('-webkit-appearance: none');
  });

  it('sets IBM Plex Sans prose, Newsreader headings, IBM Plex Mono metadata', () => {
    expect(helperCss).toContain('@fontsource/ibm-plex-sans/400.css');
    expect(helperCss).toContain('@fontsource/ibm-plex-mono/500.css');
    expect(helperCss).not.toContain('Inter Tight');
    expect(helperCss).not.toContain('DM Mono');
    expect(helperCss).toContain("font-family: var(--helper-serif)");
    expect(helperCss).toContain("font-family: var(--helper-mono)");
  });

  it('keeps the late public-mymind override opaque and porcelain', () => {
    const override = publicCss.match(/\/\* Floating VoxRelay Helper[\s\S]*?\.floating-assistant-drawer\.assistant-drawer \{([\s\S]*?)\n\}/)?.[1] ?? '';
    expect(override).toBeTruthy();
    expect(override).toContain('background-color: var(--vx-ivory)');
    expect(override).not.toContain('rgba(255, 255, 255, 0.96)');
  });

  it('honours prefers-reduced-motion across the helper', () => {
    expect(helperCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(helperCss).toContain('animation: none !important');
    expect(helperCss).toContain('transition: none !important');
  });
});
