// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AppWalkthroughPlayer } from '../src/components/AppWalkthroughPlayer';

afterEach(() => cleanup());

describe('AppWalkthroughPlayer', () => {
  it('renders scene 01, switches chapters cleanly, toggles speed and pause/play', () => {
    render(<AppWalkthroughPlayer isAr={false} />);
    expect(screen.getByText('See how VOXRELAY works in 48 seconds')).toBeInTheDocument();
    expect(screen.getByText('Request access, verify once, enter calmly')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /03.*Device Check/i }));
    expect(screen.getByText('Verify mic, headset, and network locally')).toBeInTheDocument();
    expect(screen.getByText('0 bytes')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /05.*Notes & Luma/i }));
    expect(screen.getByText('Clean shorthand notes and ask Luma about VoxRelay')).toBeInTheDocument();

    const speedBtn = screen.getByRole('button', { name: 'Toggle playback speed' });
    expect(speedBtn).toHaveTextContent('1×');
    fireEvent.click(speedBtn);
    expect(speedBtn).toHaveTextContent('1.5×');

    fireEvent.click(screen.getByRole('button', { name: 'Pause walkthrough' }));
    expect(screen.getByRole('button', { name: 'Play walkthrough' })).toBeInTheDocument();
  });

  it('supports Arabic RTL labels', () => {
    render(<AppWalkthroughPlayer isAr={true} />);
    expect(screen.getByText('شاهد كيف يعمل VOXRELAY في 48 ثانية')).toBeInTheDocument();
    expect(screen.getByText('اطلب الوصول وتحقق مرة واحدة بهدوء')).toBeInTheDocument();
  });
});
