// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const css = readFileSync(join(process.cwd(), 'src/components/landing-atmosphere.css'), 'utf8');
const pub = readFileSync(join(process.cwd(), 'src/pages/Public.tsx'), 'utf8');

it('paints translucent washes into portal section backgrounds only', () => {
  // Scoped to the landing root — never the app/workspace surfaces.
  expect(css).toContain('#landing-redesign-root.vox-landing-redesign');
  for (const selector of ['.ep-planning', '.eb-briefings', '.ms-root', '.vxms-root', '.hd-stage', '.cn-capture', 'footer.paperx']) {
    expect(css).toContain(selector);
  }
  expect(css).toContain('background-image:');
  // Atmosphere, not glass: no panels, no blur material anywhere in the file.
  expect(css).not.toContain('backdrop-filter');
  expect(css).not.toContain('blur(');
});

it('adds the same washes inline for the JS-painted sections', () => {
  // Public.tsx paints #purpose/#showcase/#faq backgrounds inline, which
  // outranks any stylesheet — so their washes live beside that paint.
  expect(pub).toContain('SECTION_WASHES');
  expect(pub).toContain('el.style.backgroundImage = wash');
  expect(pub).toContain('rgba(158,178,232,0.23)');
  expect(pub).toContain('rgba(246,198,150,0.2)');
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
