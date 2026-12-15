// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EditorialMotionArtwork } from '../src/components/EditorialMotion';
import { useEditorialReveals } from '../src/components/useEditorialReveals';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('editorial artwork motion', () => {
  const art = <EditorialMotionArtwork src="/original.webp" layers="hero-workflow" paths={['M0 0 L10 10', 'M0 1 L10 11']} />;
  it('keeps the original until every independent layer has loaded, and falls back on error', () => {
    const { container } = render(art);
    const root = container.querySelector('.motion-art')!;
    const layers = [...root.querySelectorAll('.motion-art__layer')];
    expect(root).toHaveAttribute('data-motion-ready', 'false');
    expect(root.querySelector('.motion-art__original')).toHaveAttribute('src', '/original.webp');
    layers.forEach(layer => fireEvent.load(layer));
    expect(root).toHaveAttribute('data-motion-ready', 'true');
    fireEvent.error(layers[0]);
    expect(root).toHaveAttribute('data-motion-ready', 'false');
    expect(root.querySelectorAll('.motion-art__dot')).toHaveLength(2);
    expect(root.querySelector('feTurbulence')).toHaveAttribute('baseFrequency', '0.02');
    expect(root.querySelector('feDisplacementMap')).toHaveAttribute('scale', '1.4');
  });
  it('follows the pointer across the ink planes and keeps the ink boil seed cycling', async () => {
    vi.useFakeTimers();
    const { container } = render(art);
    const root = container.querySelector('.motion-art') as HTMLElement;
    const layers = [...root.querySelectorAll('.motion-art__layer')];
    layers.forEach(layer => fireEvent.load(layer));
    expect(root).toHaveAttribute('data-motion-active', 'true');
    root.getBoundingClientRect = () => ({ left: 0, top: 0, right: 400, bottom: 300, width: 400, height: 300, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    fireEvent.pointerMove(window, { pointerType: 'mouse', clientX: 400, clientY: 0 });
    await vi.advanceTimersByTimeAsync(120);
    expect(parseFloat(root.style.getPropertyValue('--ink-x'))).toBeGreaterThan(0);
    expect(parseFloat(root.style.getPropertyValue('--ink-y'))).toBeLessThan(0);
    vi.advanceTimersByTime(480);
    const seeds = [...root.querySelectorAll('feTurbulence')].map(node => node.getAttribute('seed'));
    expect(seeds.some(seed => seed !== '1')).toBe(true);
  });
  it('keeps content visible without an intersection observer', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    function Example() { const root = useEditorialReveals(); return <div ref={root}><p className="editorial-reveal">Content</p></div>; }
    const { getByText } = render(<Example />);
    expect(getByText('Content')).not.toHaveClass('editorial-reveal--pending');
  });
});
