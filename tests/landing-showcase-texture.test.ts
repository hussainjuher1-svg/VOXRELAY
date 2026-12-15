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

  it('gives the layered boundaries panel a fine tactile grain and keeps both lists', () => {
    const panel = landingHtml.match(/\.vox-landing-redesign #clear \.bounds::before\{([^}]*)\}/)?.[1] ?? '';
    expect(panel).toContain('pointer-events:none');
    expect(panel).toContain('position:absolute');
    expect(panel).toContain('feTurbulence');
    expect(panel).toContain('opacity:.72;mix-blend-mode:soft-light');
    expect(panel).toContain('background-size:240px 240px');
    expect(landingHtml).toContain('.vox-landing-redesign .bounds__stage{grid-area:stage');
    expect(landingHtml).toContain('.vox-landing-redesign .bwin--do{width:78%;background:#fdfcf5');
    expect(landingHtml).toContain('.vox-landing-redesign .bwin--never{width:78%;margin:clamp(-150px,-9.5vw,-84px) 0 0 auto;background:#12110f');
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    expect(page.querySelectorAll('#clear .bounds .bwin')).toHaveLength(2);
    expect(page.querySelectorAll('#clear .bounds .bwin li')).toHaveLength(8);
    expect(page.querySelector('#clear .bounds__cta')?.getAttribute('href')).toBe('/privacy');
    const links = [...page.querySelectorAll<HTMLAnchorElement>('#clear .bounds__links a')];
    expect(links).toHaveLength(4);
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/login', '/login', '/login', '/login']);
    expect(page.querySelector('#clear .bounds__panel .bounds__panel-head span')?.textContent).toBe('Read the specifics');
    expect(landingHtml).toContain('.vox-landing-redesign .bounds__panel{margin-top:30px;padding:clamp(14px,1.5vw,18px) clamp(14px,1.5vw,18px) clamp(16px,1.7vw,20px);border-radius:26px;background:rgba(243,249,251,.58)');
    const pill = landingHtml.match(/\.vox-landing-redesign \.bounds__links a\{([^}]*)\}/)?.[1] ?? '';
    expect(pill).toContain('background:#cfe0e8');
    expect(pill).toContain('border-radius:14px');
    expect(landingHtml).toContain('.vox-landing-redesign .bounds__links{list-style:none;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px');
    expect(landingHtml).toContain('@media (max-width:400px){.vox-landing-redesign .bounds__links{grid-template-columns:1fr}');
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
