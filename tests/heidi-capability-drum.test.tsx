// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HeidiCapabilityDrum } from '../src/components/HeidiCapabilityDrum';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('pre-mounts all 5 sanctuary stills with the first scene locked in', () => {
  const { container } = render(<HeidiCapabilityDrum />);
  const stage = document.getElementById('capabilities')!;
  const slides = container.querySelectorAll('.hd-slide');
  expect(slides).toHaveLength(5);
  slides.forEach((slide) => expect(slide).not.toHaveAttribute('title'));
  // Default scene is Medical terminology in a sunlit travertine corridor.
  expect(container.querySelector('.hd-slide.is-active')?.getAttribute('alt')).toMatch(/travertine and cobalt glass corridor/i);
  expect(within(stage).getByText(/Handles every prep detail\./i)).toBeInTheDocument();
  expect(container.querySelector('.hd-tailored')?.textContent).toBe('clinic.');
  expect(within(stage).getByText(/Verified cardiology consent clauses/i)).toBeInTheDocument();
  // Zero overlays/counters/hints: the frame carries only the photographs.
  expect(container.querySelector('.hd-evidence')).toBeNull();
  expect(container.querySelector('.hd-wave')).toBeNull();
  expect(stage.textContent).not.toMatch(/SCROLL|01 \/ 05/i);
  expect(within(stage).getAllByRole('option')).toHaveLength(5);
  expect(container.querySelectorAll('.hd-dot')).toHaveLength(5);
  expect(container.querySelectorAll('.hd-dot.is-active')).toHaveLength(1);
});

it('locks caption, tailored word, slide and dots to the clicked scene', () => {
  const { container } = render(<HeidiCapabilityDrum />);
  const stage = document.getElementById('capabilities')!;
  fireEvent.click(within(stage).getByRole('option', { name: 'Courtroom & legal prep' }));
  expect(within(stage).getByRole('option', { name: 'Courtroom & legal prep' })).toHaveAttribute('aria-selected', 'true');
  expect(within(stage).getByText(/Sworn oaths, Exhibit B-14/i)).toBeInTheDocument();
  expect(container.querySelector('.hd-tailored')?.textContent).toBe('courtroom.');
  expect(container.querySelector('.hd-slide.is-active')?.getAttribute('alt')).toMatch(/courthouse gallery/i);
  expect(container.querySelector('.hd-evidence')).toBeNull();
  expect(container.querySelectorAll('.hd-dot.is-active')).toHaveLength(1);

  fireEvent.click(within(stage).getByRole('option', { name: 'Availability & shift blocks' }));
  expect(within(stage).getByText(/08:30 – 12:00 clinic block/i)).toBeInTheDocument();
  expect(container.querySelector('.hd-slide.is-active')?.getAttribute('alt')).toMatch(/atrium/i);
});

it('steps scenes from the workflow rail keyboard and toggles pause locally + via the navbar event', () => {
  const { container } = render(<HeidiCapabilityDrum />);
  const stage = document.getElementById('capabilities')!;
  const rail = within(stage).getByRole('listbox', { name: /Preparation details/i });
  fireEvent.keyDown(rail, { key: 'ArrowDown' });
  expect(container.querySelector('.hd-tailored')?.textContent).toBe('booth.');
  expect(within(stage).getByText(/microphone gain/i)).toBeInTheDocument();

  const pauseBtn = within(stage).getByRole('button', { name: 'Pause motion' });
  expect(pauseBtn).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(pauseBtn);
  expect(within(stage).getByRole('button', { name: 'Resume motion' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(within(stage).getByRole('button', { name: 'Resume motion' }));
  expect(within(stage).getByRole('button', { name: 'Pause motion' })).toHaveAttribute('aria-pressed', 'false');

  // Navbar "Pause motion" reaches the sanctuary via the shared event.
  act(() => {
    window.dispatchEvent(new CustomEvent('voxrelay:motion-pause', { detail: { paused: true } }));
  });
  expect(within(stage).getByRole('button', { name: 'Resume motion' })).toHaveAttribute('aria-pressed', 'true');
  act(() => {
    window.dispatchEvent(new CustomEvent('voxrelay:motion-pause', { detail: { paused: false } }));
  });
  expect(within(stage).getByRole('button', { name: 'Pause motion' })).toHaveAttribute('aria-pressed', 'false');
});

it('pins the sanctuary geometry, moods and strict restraints in its styles', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const css = readFileSync(join(process.cwd(), 'src/components/heidi-drum.css'), 'utf8');
  // Fused sanctuary card
  expect(css).toContain('grid-template-columns: minmax(380px, 4.6fr) minmax(540px, 7.4fr)');
  expect(css).toContain('border-radius: 36px');
  expect(css).toContain('min-height: 616px');
  expect(css).toContain('rgba(245, 241, 233, 0.84)'); // left panel cream
  expect(css).toContain('max-width: 1380px');
  // Editorial type: upright Newsreader + Plus Jakarta Sans, zero italics/mono
  expect(css).toContain("'Newsreader'");
  expect(css).toContain("'Plus Jakarta Sans'");
  expect(css).toContain('clamp(2.75rem, 3.65vw, 3.55rem)');
  expect(css).toContain('font-size: 1.36rem');
  expect(css).not.toContain('font-style: italic');
  expect(css).not.toContain('monospace');
  expect(css).not.toContain('rotateX');
  expect(css).not.toContain('rotateY');
  // Atmosphere: five morphing moods + grain + window-light veil
  for (const mood of ['olive', 'mist', 'apricot', 'walnut', 'sage']) {
    expect(css).toContain(`.hd-mood--${mood}`);
  }
  expect(css).toContain('transition: opacity 1100ms');
  expect(css).toContain('opacity: 0.06');
  expect(css).toContain('mix-blend-mode: multiply');
  expect(css).toContain('linear-gradient(122deg, transparent 32%, rgba(255, 253, 246, 0.4) 48%, transparent 64%)');
  // Frosted bezel + 4:3 aperture
  expect(css).toContain('padding: 12px');
  expect(css).toContain('border-radius: 30px');
  expect(css).toContain('background: rgba(255, 253, 249, 0.44)');
  expect(css).toContain('backdrop-filter: blur(20px)');
  expect(css).toContain('aspect-ratio: 4 / 3');
  expect(css).toContain('border-radius: 20px');
  expect(css).toContain('transform 1200ms');
  expect(css).toContain('opacity 720ms');
  // Dots + pause + lens
  expect(css).toContain('height: 24px');
  expect(css).toContain('#261714');
  expect(css).toContain('width: 40px');
  expect(css).toContain('.hd-lens');
  expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  expect(css).toContain('@media (max-width: 1060px)');
  const tsx = readFileSync(join(process.cwd(), 'src/components/HeidiCapabilityDrum.tsx'), 'utf8');
  expect(tsx).toContain('voxrelay:motion-pause'); // navbar Pause motion wiring
  expect(tsx).toContain('WHEEL_THRESHOLD = 42'); // golden inertial scroll lock step
  expect(tsx).toContain('WHEEL_COOLDOWN_MS = 520');
  expect(tsx).toContain('AUTO_ADVANCE_MS = 5400');
});
