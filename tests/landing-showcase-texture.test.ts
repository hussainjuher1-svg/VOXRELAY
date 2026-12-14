// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import landingHtml from '../src/pages/landing-redesign-body.html?raw';

describe('landing workspace showcase texture', () => {
  it('confines decorative, non-interactive grain to the showcase background', () => {
    const backgroundRule = landingHtml.match(/\.vox-landing-redesign #showcase\{([^}]*)\}/)?.[1];
    expect(backgroundRule).toContain('background-color:#0b0a09');
    const rule = landingHtml.match(/\.vox-landing-redesign #showcase::before\{([^}]*)\}/)?.[1];
    expect(rule).toBeDefined();
    expect(rule).toContain('pointer-events:none');
    expect(rule).toContain('position:absolute');
    expect(rule).toContain('feTurbulence');
    expect(rule).toContain('feComponentTransfer');
    expect(rule).toContain("baseFrequency='.22'");
    expect(rule).toContain("baseFrequency='.05'");
    expect(rule).toContain('feComposite');
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    expect(page.querySelector('#showcase .workspace-switcher')).not.toBeNull();
    expect(page.querySelectorAll('#showcase input[name="workspace-feature"]')).toHaveLength(4);
    expect(page.querySelectorAll('#showcase .workspace-panel')).toHaveLength(4);
  });
});
