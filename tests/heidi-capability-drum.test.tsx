// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HeidiCapabilityDrum } from '../src/components/HeidiCapabilityDrum';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('pre-mounts all 7 workflow photographs with no title tooltips and a locked caption', () => {
  const { container } = render(<HeidiCapabilityDrum />);
  const stage = document.getElementById('capabilities')!;
  const slides = container.querySelectorAll('.hd-slide');
  expect(slides).toHaveLength(7);
  slides.forEach((slide) => expect(slide).not.toHaveAttribute('title'));
  // Default focal workflow is the multilingual glossaries.
  expect(container.querySelector('.hd-slide.is-active')?.getAttribute('alt')).toMatch(/bilingual notebook/i);
  expect(within(stage).getByText(/patient-plain registers side by side/i)).toBeInTheDocument();
  // Zero overlays: the frame carries only the photographs.
  expect(container.querySelector('.hd-evidence')).toBeNull();
  expect(container.querySelector('.hd-wave')).toBeNull();
  expect(within(stage).getAllByRole('option')).toHaveLength(7);
  expect(container.querySelectorAll('.hd-rail-dot')).toHaveLength(7);
});

it('locks caption, slide and rail to the clicked workflow', () => {
  const { container } = render(<HeidiCapabilityDrum />);
  const stage = document.getElementById('capabilities')!;
  fireEvent.click(within(stage).getByRole('option', { name: 'Courtroom & legal prep' }));
  expect(within(stage).getByRole('option', { name: 'Courtroom & legal prep' })).toHaveAttribute('aria-selected', 'true');
  expect(within(stage).getByText(/Sworn oaths, Exhibit B-14/i)).toBeInTheDocument();
  expect(container.querySelector('.hd-slide.is-active')?.getAttribute('alt')).toMatch(/courtroom interpretation booth/i);
  expect(container.querySelector('.hd-evidence')).toBeNull();
  expect(container.querySelectorAll('.hd-rail-dot.is-active')).toHaveLength(1);

  fireEvent.click(within(stage).getByRole('option', { name: 'Availability & shift blocks' }));
  expect(within(stage).getByText(/08:30 – 12:00 clinic block/i)).toBeInTheDocument();
  expect(container.querySelector('.hd-slide.is-active')?.getAttribute('alt')).toMatch(/abstract colored time blocks/i);
});

it('has no counters, telemetry, or page-turn 3D in its styles', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const css = readFileSync(join(process.cwd(), 'src/components/heidi-drum.css'), 'utf8');
  expect(css).not.toContain('rotateX');
  expect(css).not.toContain('rotateY');
  expect(css).not.toContain('skewY');
  expect(css).not.toContain('01 / 07');
  expect(css).not.toContain('SCROLL');
  expect(css).toContain('aspect-ratio: 4 / 5');
  expect(css).toContain('#fcfcfd'); // unified section material with #showcase
  expect(css).toContain('minmax(0, 3.8fr) minmax(0, 3.8fr) minmax(0, 4.4fr)');
  expect(css).toContain('min(1440px, 100%)');
  expect(css).toContain('min-height: 100dvh');
  expect(css).toContain('352px');
  expect(css).toContain('46.4vh');
  expect(css).toContain('max-height: 58vh');
  expect(css).toContain('@media (max-width: 959px)');
  expect(css).not.toContain('.hd-evidence');
  expect(css).not.toContain('.hd-wave');
  expect(css).toContain('#C45D3E');
  // CTA must stand out against the ivory stage: ink fill, cream text (never dark text on a coloured fill).
  // Scoped under .hd-stage so the landing's `.vox-landing-redesign a { color: inherit }`
  // (higher specificity than a bare class) can never paint dark text on the pill.
  const cta = css.slice(css.indexOf('.hd-stage .hd-cta {'), css.indexOf('.hd-stage .hd-cta:hover'));
  expect(cta).toContain('background: var(--hd-ink);');
  expect(cta).toContain('color: #faf9f5;');
  expect(cta).not.toContain('#af4a2b');
  expect(css).toContain('#2b698c');
  expect(css).toContain("'Source Serif 4'");
  expect(css).toContain("'DM Sans'");
  expect(css).toContain('border-radius: 16px');
  const tsx = readFileSync(join(process.cwd(), 'src/components/HeidiCapabilityDrum.tsx'), 'utf8');
  expect(tsx).toContain('.animate(');
  expect(tsx).toContain('SPRING_K = 190');
  expect(tsx).toContain('SPRING_C = 26');
  expect(tsx).toContain('SPRING_VEL_CAP = 6.5');
  expect(tsx).toContain('1150'); // 1.15s aura crossfade
});
