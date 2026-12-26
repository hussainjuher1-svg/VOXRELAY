// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import landingHtml from '../src/pages/landing-redesign-body.html?raw';

describe('landing workspace showcase texture', () => {
  it('carries the scoped feTurbulence grain layers and no legacy controls', () => {
    const css = readFileSync(join(process.cwd(), 'src/components/workspace-stage.css'), 'utf-8');
    const sectionGrain = css.slice(css.indexOf('.vrws-grain-section {'));
    const sectionBlock = sectionGrain.slice(0, sectionGrain.indexOf('}') + 1);
    expect(sectionBlock).toContain('opacity: 0.16');
    expect(sectionBlock).toContain('mix-blend-mode: multiply');
    expect(sectionBlock).toContain('feTurbulence');
    expect(sectionBlock).toContain('pointer-events: none');
    const cardGrain = css.slice(css.indexOf('.vrws-card-grain::after'));
    const cardBlock = cardGrain.slice(0, cardGrain.indexOf('}') + 1);
    expect(cardBlock).toContain('opacity: 0.25');
    expect(cardBlock).toContain('mix-blend-mode: overlay');
    expect(cardBlock).toContain('feTurbulence');
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    expect(page.querySelector('#showcase[data-vr-workspace-slot="true"]')).not.toBeNull();
    expect(page.querySelectorAll('#showcase input[name="workspace-feature"]')).toHaveLength(0);
    expect(page.querySelectorAll('#showcase .workspace-panel')).toHaveLength(0);
  });

  it('gives the boundaries stage its lucid glass material and keeps both lists', () => {
    const stage = landingHtml.match(/\.vox-landing-redesign #clear \.bounds\{([^}]*)\}/)?.[1] ?? '';
    expect(stage).toContain('border-radius:30px');
    expect(stage).toContain('padding:50px 52px 54px');
    expect(stage).toContain('background:rgba(252,250,246,.66)');
    expect(stage).toContain('backdrop-filter:blur(28px) saturate(150%)');
    expect(stage).toContain('border:1px solid rgba(255,255,255,.82)');
    expect(stage).toContain('box-shadow:inset 0 1px 0 rgba(255,255,255,.92),0 28px 64px -34px rgba(21,20,19,.14)');
    expect(landingHtml).toContain('.vox-landing-redesign #clear .bounds__grid{position:relative;z-index:1;display:grid;grid-template-columns:minmax(0,1.04fr) minmax(0,.96fr);gap:48px;align-items:center}');
    expect(landingHtml).toContain('.vox-landing-redesign #clear .bounds__card--light{width:85%;position:relative;z-index:1;border-radius:22px;padding:32px 30px 64px;background:rgba(255,255,255,.72);backdrop-filter:blur(24px) saturate(160%)');
    expect(landingHtml).toContain('.vox-landing-redesign #clear .bounds__card--dark{width:83%;align-self:flex-end;margin-top:-38px;position:relative;z-index:2;border-radius:22px;padding:32px 30px 28px;background:rgba(20,19,18,.84);backdrop-filter:blur(28px) saturate(160%)');
    // Forest green lives on icons only; the dark-card X icons are warm terracotta.
    expect(landingHtml).toContain('#clear .bounds__icon--check{background:rgba(30,82,63,.10);border:1.5px solid rgba(30,82,63,.38);color:#1E523F');
    expect(landingHtml).toContain('#clear .bounds__icon--no{background:rgba(226,133,102,.14);border:1.5px solid rgba(226,133,102,.45);color:#E28566');
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    expect(page.querySelectorAll('#clear .bounds__card')).toHaveLength(2);
    expect(page.querySelectorAll('#clear .bounds__row')).toHaveLength(8);
    expect(page.querySelector('#clear .bounds__cta')?.getAttribute('href')).toBe('/privacy-charter');
    const tiles = [...page.querySelectorAll<HTMLAnchorElement>('#clear .bounds__tile')];
    expect(tiles).toHaveLength(4);
    expect(tiles.map((tile) => tile.getAttribute('href'))).toEqual(['/login', '/login', '/login', '/login']);
    expect(tiles.map((tile) => tile.textContent?.trim())).toEqual([
      'Zero audio capture',
      'Timing-only intake',
      'Assistant redaction',
      'Export and erasure',
    ]);
    expect(page.querySelector('#clear .bounds__specifics-title')?.textContent).toBe('Read the specifics');
    expect(page.querySelector('#clear .bounds__card--dark .bounds__row-text')?.textContent).toBe('Record, upload, or transcribe sessions');
    // Zero noise: no window chrome, badge pills, or section eyebrow.
    expect(page.querySelector('#clear .bwin')).toBeNull();
    expect(landingHtml).not.toContain('04 / Boundaries');
    expect(landingHtml).not.toContain('bounds__panel');
    expect(landingHtml).not.toContain('bwin__bar');
    // Specifics tiles: clean 2x2 glass grid, no extra copy beneath.
    const tile = landingHtml.match(/\.vox-landing-redesign #clear \.bounds__tile\{([^}]*)\}/)?.[1] ?? '';
    expect(tile).toContain('background:rgba(255,255,255,.64)');
    expect(tile).toContain('backdrop-filter:blur(14px)');
    expect(tile).toContain('border:1px solid rgba(255,255,255,.85)');
    expect(tile).toContain('border-radius:14px');
    expect(tile).toContain('padding:14px 15px');
    expect(landingHtml).toContain('.vox-landing-redesign #clear .bounds__tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}');
    expect(landingHtml).toContain('@media (max-width:600px){.vox-landing-redesign #clear{padding:88px 0 104px}.vox-landing-redesign #clear .bounds{padding:26px 18px 30px;border-radius:24px}.vox-landing-redesign #clear .bounds__card--light,.vox-landing-redesign #clear .bounds__card--dark{width:100%;padding:26px 20px}.vox-landing-redesign #clear .bounds__card--dark{margin-top:16px}');
    // Headline accent: terracotta type over a sand rule; Source Serif 4 upright 500.
    expect(landingHtml).toContain('#clear .bounds__accent{display:inline-block;color:#C2593A;padding-bottom:9px;border-bottom:2px solid #E0D2BE;margin-top:3px}');
    const title = landingHtml.match(/\.bounds__title\{([^}]*)\}/)?.[1] ?? '';
    expect(title).toContain('font-family:"Source Serif 4",Georgia,serif');
    expect(title).toContain('font-weight:500');
    expect(title).toContain('font-style:normal');
    expect(title).toContain('font-size:clamp(2.75rem,4.4vw,4.05rem)');
    expect(title).toContain('letter-spacing:-.034em');
  });

  it('keeps the closing grain finer on the finale (showcase grain now lives in workspace-stage.css)', () => {
    const final = landingHtml.match(/\.vox-landing-redesign \.final::before\{([^}]*)\}/)?.[1] ?? '';
    const image = (rule: string) => rule.match(/background-image:(url\(.*?\));background-size/)?.[1];
    expect(image(final)).toBeDefined();
    expect(image(final)).toContain("baseFrequency='.45'");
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
