// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Vitest runs from the repo root; import.meta.url is not a file:// URL
// under the jsdom environment, so resolve relative to the cwd instead.
const lumaCss = readFileSync(join(process.cwd(), 'src/components/luma/luma.css'), 'utf8');
const publicCss = readFileSync(join(process.cwd(), 'src/components/public-mymind.css'), 'utf8');

describe('Luma visual system', () => {
  it('uses the porcelain palette, not the legacy helper greens', () => {
    expect(lumaCss).not.toContain('#0f4c45');
    expect(lumaCss).not.toContain('#0b3a34');
    expect(lumaCss).toContain('#FFFDF9');
    expect(lumaCss).toContain('#B85438');
    expect(lumaCss).toContain('#1D6B42');
    expect(lumaCss).toContain('#EFEAE0');
    expect(lumaCss).toContain('#151413');
  });

  it('keeps the sanctuary on a crisp opaque ivory surface with a prismatic border', () => {
    expect(lumaCss).toContain('linear-gradient(#FFFDF9, #FFFDF9) padding-box');
    expect(lumaCss).toContain('linear-gradient(130deg, rgba(110, 198, 255, 0.65)');
    expect(lumaCss).toContain('border-radius: 26px');
    expect(lumaCss).not.toContain('backdrop-filter');
  });

  it('docks the launcher at the fixed bottom-right corner', () => {
    expect(lumaCss).toContain('position: fixed;');
    expect(lumaCss).toContain('right: 26px;');
    expect(lumaCss).toContain('bottom: 24px;');
    expect(lumaCss).toContain('linear-gradient(125deg, #6EC6FF, #B892FF, #FF8E72, #F7C86A) border-box');
  });

  it('sets upright Newsreader + Plus Jakarta Sans with zero italics', () => {
    expect(lumaCss).toContain("'Newsreader', Georgia");
    expect(lumaCss).toContain("'Plus Jakarta Sans'");
    expect(lumaCss).not.toContain('font-style: italic');
    expect(lumaCss).toContain('font-style: normal');
  });

  it('has no leftover legacy helper surfaces', () => {
    expect(publicCss).not.toContain('.floating-assistant-drawer');
    expect(lumaCss).not.toContain('field-sizing');
    expect(lumaCss).not.toContain('.vox-companion');
  });

  it('honours prefers-reduced-motion across Luma', () => {
    expect(lumaCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(lumaCss).toContain('animation: none !important');
  });
});
