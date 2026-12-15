// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StatusSnapshotIllustration, StatusWritingIllustration } from '../src/components/StatusWritingIllustration';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (SVGElement.prototype as unknown as Record<string, unknown>).getTotalLength;
  delete (SVGElement.prototype as unknown as Record<string, unknown>).getPointAtLength;
});

function setup(reducedMotion: boolean) {
  Object.defineProperty(SVGElement.prototype, 'getTotalLength', { configurable: true, value: () => 100 });
  Object.defineProperty(SVGElement.prototype, 'getPointAtLength', { configurable: true, value: (length: number) => ({ x: 637 + length, y: 449 }) });
  vi.stubGlobal('IntersectionObserver', undefined);
  vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', vi.fn((callback: FrameRequestCallback) => { frames.push(callback); return frames.length; }));
  const cancel = vi.fn();
  vi.stubGlobal('cancelAnimationFrame', cancel);
  return { frames, cancel };
}

describe('Status writing illustration', () => {
  it('reveals the stroke while the pencil follows its end and cancels on unmount', () => {
    const { frames, cancel } = setup(false);
    const { container, unmount } = render(<StatusWritingIllustration />);
    const path = container.querySelector<SVGPathElement>('.status-writing-art__stroke')!;
    const hand = container.querySelector('g')!;
    act(() => frames[0](100));
    expect(path.style.strokeDashoffset).toBe('100');
    const start = hand.getAttribute('transform');
    act(() => frames[1](2950));
    expect(Number(path.style.strokeDashoffset)).toBeCloseTo(50);
    expect(hand.getAttribute('transform')).not.toBe(start);
    unmount();
    expect(cancel).toHaveBeenCalled();
  });

  it('shows a completed still drawing for reduced motion', () => {
    const { frames } = setup(true);
    const { container } = render(<StatusWritingIllustration />);
    expect(container.querySelector<SVGPathElement>('.status-writing-art__stroke')!.style.strokeDashoffset).toBe('0');
    expect(frames).toHaveLength(0);
  });
});


describe('Status snapshot illustration', () => {
  it('keeps the animated beacon decorative and separate from the live status', () => {
    const { container } = render(<StatusSnapshotIllustration />);
    const art = container.querySelector('svg')!;
    expect(art).toHaveAttribute('aria-hidden', 'true');
    expect(art.querySelector('image')).toHaveAttribute('href', '/images/status-beacon.webp');
    expect(art.querySelector('.status-snapshot-art__beam--left')).toBeInTheDocument();
    expect(art.querySelector('.status-snapshot-art__beam--right')).toBeInTheDocument();
  });
});
