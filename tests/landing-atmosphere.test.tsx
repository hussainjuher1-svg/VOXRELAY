// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const css = readFileSync(join(process.cwd(), 'src/components/landing-atmosphere.css'), 'utf8');
const pub = readFileSync(join(process.cwd(), 'src/pages/Public.tsx'), 'utf8');

it('paints translucent washes into portal section backgrounds only', () => {
  // Scoped to the landing root — never the app/workspace surfaces.
  expect(css).toContain('#landing-redesign-root.vox-landing-redesign');
  for (const selector of ['.vrplan-root', '.vrbs-sanctuary', '.ms-root', '.vxms-root', '.hd-stage', '.cn-capture', 'footer.paperx']) {
    expect(css).toContain(selector);
  }
  expect(css).toContain('background-image:');
  // Atmosphere washes stay blur-free in this file; the frosted panel blur
  // lives on the shared .mega-panel rule in public-mymind.css (both navs).
  expect(css).not.toContain('blur(');
  expect((css.match(/backdrop-filter/g) || []).length).toBeLessThanOrEqual(2);
  const sharedCss = readFileSync(join(process.cwd(), 'src/components/public-mymind.css'), 'utf8');
  const panelBlock = sharedCss.slice(sharedCss.indexOf('#landing-redesign-root.vox-landing-redesign .mega-panel'));
  expect(panelBlock).toContain('backdrop-filter: blur(24px) saturate(160%)');
});

it('adds the same washes inline for the JS-painted sections', () => {
  // Public.tsx paints #purpose/#showcase/#faq backgrounds inline, which
  // outranks any stylesheet — so their washes live beside that paint.
  expect(pub).toContain('SECTION_WASHES');
  expect(pub).toContain('el.style.backgroundImage = wash');
  expect(pub).toContain('rgba(158,178,232,0.23)');
  expect(pub).toContain('rgba(246,198,150,0.2)');
});

it('gives navbar links a visible hover motion with a reduced-motion still', () => {
  expect(css).toContain('.pill .nl:hover');
  expect(css).toContain('transform: translateY(-1px)');
  expect(css).toContain('transform: scale(1.7)');
  // Unmistakable even with reduced motion: strong fill + ring + underline sweep.
  expect(css).toContain('rgba(23, 58, 50, 0.15)');
  expect(css).toContain('box-shadow: inset 0 0 0 1px rgba(23, 58, 50, 0.22)');
  expect(css).toContain('.pill .nl::after');
  expect(css).toContain('transform: scaleX(1)');
  expect(css).toContain('.pill .mt:hover');
  expect(css).toContain('@media (prefers-reduced-motion: reduce)');
});

it('opens the How-it-works dropdown on hover/focus with the audience links', () => {
  expect(css).toContain('.nav-drop__panel');
  expect(css).toContain('.nav-drop:hover .nav-drop__panel');
  expect(css).toContain('.nav-drop:focus-within .nav-drop__panel');
  expect(css).toContain('visibility: visible');
});

it('wires the navbar Pause motion button into the hero sunrise', () => {
  const hero = readFileSync(join(process.cwd(), 'src/components/HeroDawn.tsx'), 'utf8');
  const heroCss = readFileSync(join(process.cwd(), 'src/components/hero-dawn.css'), 'utf8');
  expect(hero).toContain("addEventListener('voxrelay:motion-pause'");
  expect(hero).toContain('is-paused');
  expect(heroCss).toContain('.vx.is-paused');
  expect(heroCss).toContain('animation-play-state: paused');
});

it('leaves the hero artwork and dark finale centres calm, animating nothing', () => {
  expect(css).not.toMatch(/\.vx[\s{]/); // HeroDawn root class stays untouched (.vxms-root is fine)
  expect(css).not.toContain('@keyframes');
  expect(css).not.toContain('animation:');
  expect(css).toContain('.final');
  // Locked sections keep their own canvas: Boundaries washes stay untouched.
  expect(css).not.toContain('#clear');
  expect(pub).not.toContain("clear:"); // no wash entry for Boundaries
});
