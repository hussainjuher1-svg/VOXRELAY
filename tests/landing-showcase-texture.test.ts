// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import landingHtml from '../src/pages/landing-redesign-body.html?raw';

describe('landing workspace showcase texture', () => {
  it('keeps decorative, non-interactive grain beneath the showcase controls', () => {
    const backgroundRule = landingHtml.match(/\.vox-landing-redesign #showcase\{([^}]*)\}/)?.[1];
    expect(backgroundRule).toContain('background-color:#0b0a09');
    const rule = landingHtml.match(/\.vox-landing-redesign #showcase::before\{([^}]*)\}/)?.[1];
    expect(rule).toBeDefined();
    expect(rule).toContain('pointer-events:none');
    expect(rule).toContain('position:absolute');
    expect(rule).toContain('feTurbulence');
    expect(rule).toContain('feComponentTransfer');
    expect(rule).toContain("baseFrequency='.25'");
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    expect(page.querySelector('#showcase .workspace-switcher')).not.toBeNull();
    expect(page.querySelectorAll('#showcase input[name="workspace-feature"]')).toHaveLength(4);
    expect(page.querySelectorAll('#showcase .workspace-panel')).toHaveLength(4);
  });

  it('reuses the exact showcase grain on both boundary cards without changing the cream base', () => {
    const showcase = landingHtml.match(/\.vox-landing-redesign #showcase::before\{([^}]*)\}/)?.[1] ?? '';
    const cards = landingHtml.match(/\.vox-landing-redesign #clear \.duo>div::before\{([^}]*)\}/)?.[1] ?? '';
    const image = (rule: string) => rule.match(/background-image:(url\(.*?\));background-size/)?.[1];
    expect(image(showcase)).toBeDefined();
    expect(image(cards)).toBe(image(showcase));
    expect(cards).toContain('background-size:512px 512px');
    expect(cards).toContain('pointer-events:none');
    expect(cards).toContain('border-radius:inherit');
    expect(cards).toContain('opacity:.8;mix-blend-mode:soft-light');
    expect(landingHtml).toContain('.vox-landing-redesign .do{background:#fdfcf5}');
    expect(landingHtml).toContain('.vox-landing-redesign .dont{background:#0b0a09');
    expect(landingHtml).toContain('.vox-landing-redesign #clear .duo>.do::before{mix-blend-mode:multiply;opacity:.07}');
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    expect(page.querySelectorAll('#clear .duo > div')).toHaveLength(2);
    expect(page.querySelectorAll('#clear .duo li')).toHaveLength(8);
  });

  it('keeps the closing grain finer while retaining the showcase palette', () => {
    const showcase = landingHtml.match(/\.vox-landing-redesign #showcase::before\{([^}]*)\}/)?.[1] ?? '';
    const final = landingHtml.match(/\.vox-landing-redesign \.final::before\{([^}]*)\}/)?.[1] ?? '';
    const image = (rule: string) => rule.match(/background-image:(url\(.*?\));background-size/)?.[1];
    expect(image(showcase)).toBeDefined();
    expect(image(final)).toBe(image(showcase)?.replace("baseFrequency='.25'", "baseFrequency='.45'"));
    expect(final).toContain('background-size:512px 512px');
    expect(final).toContain('opacity:.8;mix-blend-mode:soft-light');
    expect(final).toContain('position:absolute');
    expect(final).toContain('pointer-events:none');
    expect(landingHtml).toContain('.final{text-align:center;background:#0b0a09');
    expect(landingHtml).toContain('.final.grain::after{content:none}');
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    expect(page.querySelector('.final h2')?.textContent).toContain('Your craft.');
    expect(page.querySelector('.final a.btn')?.getAttribute('href')).toBe('/login?mode=signup&returnTo=/app');
    expect(page.querySelector('.final .vr-end-mark__svg')).not.toBeNull();
  });

});
