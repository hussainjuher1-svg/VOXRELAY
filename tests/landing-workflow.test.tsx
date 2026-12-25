// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HomePage } from '../src/pages/Public';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function renderBefore() {
  const { container } = render(<HomePage />);
  const section = container.querySelector('.vrbefore-runway')!;
  expect(section).not.toBeNull();
  return { container, section: section as HTMLElement };
}

describe('Landing before-the-conversation diptych', () => {
  it('renders the four steps, framed photo, caption, and metric for Prepare', () => {
    const { section } = renderBefore();
    expect(within(section).getByRole('heading', { level: 2, name: 'Before the conversation' })).toBeInTheDocument();
    expect(within(section).getByText('Scroll to transition')).toBeInTheDocument();
    expect(within(section).getByText('Preparation is a practice.')).toBeInTheDocument();
    expect(section.querySelector('.vrbefore-counter')?.textContent).toContain('01 / 04');
    expect(within(section).getByText('ES ↔ EN · 24 terms staged')).toBeInTheDocument();

    const tabs = within(section).getByRole('tablist', { name: 'Before the conversation steps' });
    expect(within(tabs).getAllByRole('tab')).toHaveLength(4);
    expect(within(tabs).getByRole('tab', { name: /Prepare/ })).toHaveAttribute('aria-selected', 'true');
    expect(within(tabs).getByRole('tab', { name: /Debrief/ })).toHaveAttribute('aria-selected', 'false');

    const img = section.querySelector<HTMLImageElement>('.vrbefore-img')!;
    expect(img.alt).toContain('linen notebook');
    // Legacy radio workflow + line-art doodles are gone.
    expect(screen.queryByRole('radiogroup', { name: 'Session workflow' })).not.toBeInTheDocument();
    expect(section.querySelector('.workflow__svg')).toBeNull();
    expect(section.querySelector('.workflow__figure--prepare')).toBeNull();
    expect(within(section).queryByText(/VoxRelay\s*\/\s*01—04/)).not.toBeInTheDocument();
  });

  it('switches step, photo, metric, and counter when a row is clicked', () => {
    const { section } = renderBefore();
    fireEvent.click(within(section).getByRole('tab', { name: /Check/ }));
    expect(within(section).getByRole('tab', { name: /Check/ })).toHaveAttribute('aria-selected', 'true');
    expect(within(section).getByRole('tab', { name: /Prepare/ })).toHaveAttribute('aria-selected', 'false');
    expect(section.querySelector<HTMLImageElement>('.vrbefore-img')?.alt).toContain('condenser microphone');
    expect(within(section).getByText('48 kHz · Local loopback only')).toBeInTheDocument();
    expect(section.querySelector('.vrbefore-counter')?.textContent).toContain('02 / 04');

    fireEvent.click(within(section).getByRole('tab', { name: /Debrief/ }));
    expect(section.querySelector<HTMLImageElement>('.vrbefore-img')?.alt).toContain('ceramic teacup');
    expect(section.querySelector('.vrbefore-counter')?.textContent).toContain('04 / 04');
  });

  it('toggles the Auto pill between Auto and Paused', () => {
    const { section } = renderBefore();
    const pill = within(section).getByRole('button', { name: 'Auto' });
    expect(pill).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(pill);
    expect(within(section).getByRole('button', { name: 'Paused' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(within(section).getByRole('button', { name: 'Paused' }));
    expect(within(section).getByRole('button', { name: 'Auto' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('steps 01 → 04 from native scroll position without clicking', async () => {
    const { section } = renderBefore();
    // jsdom reports 0 heights; model a 300vh runway (3 × 768 viewport).
    Object.defineProperty(section, 'offsetHeight', { value: 2304, configurable: true });
    const rect = (top: number) =>
      ({ top, bottom: top + 2304, left: 0, right: 1200, width: 1200, height: 2304, x: 0, y: top, toJSON: () => {} }) as DOMRect;
    vi.spyOn(section, 'getBoundingClientRect').mockImplementation(() => rect(-800));
    fireEvent.scroll(window);
    await waitFor(() =>
      expect(within(section).getByRole('tab', { name: /Coordinate/ })).toHaveAttribute('aria-selected', 'true'),
    );
    expect(section.querySelector('.vrbefore-counter')?.textContent).toContain('03 / 04');
  });

  it('auto-advances every 5.2s by default and wraps from Debrief to Prepare', () => {
    vi.useFakeTimers();
    const { section } = renderBefore();
    expect(within(section).getByRole('tab', { name: /Prepare/ })).toHaveAttribute('aria-selected', 'true');
    act(() => {
      vi.advanceTimersByTime(5200);
    });
    expect(within(section).getByRole('tab', { name: /Check/ })).toHaveAttribute('aria-selected', 'true');
    for (const name of [/Coordinate/, /Debrief/, /Prepare/]) {
      act(() => {
        vi.advanceTimersByTime(5200);
      });
      expect(within(section).getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
    }
  });
});
