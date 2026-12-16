// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Link, useNavigate } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CottonLoadingProvider } from '../src/components/CottonLoading';
import { purposeForPath, useCottonPending } from '../src/components/cottonLoadingModel';

function Pending({ active }: { active: boolean }) {
  useCottonPending(active, 'glossary');
  return <button>Content</button>;
}
afterEach(() => { cleanup(); vi.useRealTimers(); });
describe('cotton loading overlay', () => {
  it('maps the relevant routes and keeps generic pages neutral', () => {
    expect(purposeForPath('/login?mode=signup')).toBe('signup');
    expect(purposeForPath('/app/session/123')).toBe('session');
    expect(purposeForPath('/app/terminology')).toBe('glossary');
    expect(purposeForPath('/app/assignments/1/close')).toBe('debrief');
    expect(purposeForPath('/privacy')).toBe('navigation');
  });
  it('keeps genuine pending work visible and holds at least the minimum after it starts', () => {
    vi.useFakeTimers();
    const view = (active: boolean) => <MemoryRouter><CottonLoadingProvider><Pending active={active} /></CottonLoadingProvider></MemoryRouter>;
    const { rerender, container } = render(view(true));
    expect(screen.getByRole('status')).toHaveAccessibleName(/terminology/i);
    expect(container.querySelector('.cotton-loader button')).not.toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(3000); });
    expect(screen.getByRole('status')).toBeInTheDocument();
    rerender(view(false));
    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
  it('does not inert or disable pointer events on the app wrapper while loading (iframe wheel scroll lock)', () => {
    vi.useFakeTimers();
    const view = (active: boolean) => <MemoryRouter><CottonLoadingProvider><Pending active={active} /></CottonLoadingProvider></MemoryRouter>;
    const { container, rerender } = render(view(true));
    const wrapper = container.querySelector('.cotton-loader__app')!;
    expect(wrapper).not.toHaveAttribute('inert');
    expect(wrapper).not.toHaveAttribute('aria-hidden');
    expect(wrapper.className).toBe('cotton-loader__app');
    rerender(view(false));
    act(() => { vi.advanceTimersByTime(3000); });
    expect(container.querySelector('.cotton-loader')).not.toBeInTheDocument();
  });
  it('waits for overlapping tasks rather than hiding when the first finishes', () => {
    vi.useFakeTimers();
    const view = (a: boolean, b: boolean) => <MemoryRouter><CottonLoadingProvider><Pending active={a} /><Pending active={b} /></CottonLoadingProvider></MemoryRouter>;
    const { rerender } = render(view(true, true));
    rerender(view(false, true));
    act(() => { vi.advanceTimersByTime(2500); });
    expect(screen.getByRole('status')).toBeInTheDocument();
    rerender(view(false, false));
    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
  it('shows a temporary overlay on client-side navigation', () => {
    vi.useFakeTimers();
    render(<MemoryRouter initialEntries={['/']}><CottonLoadingProvider><Link to="/app/terminology">Open</Link></CottonLoadingProvider></MemoryRouter>);
    fireEvent.click(screen.getByRole('link', { name: 'Open' }));
    expect(screen.getByRole('status')).toHaveAccessibleName(/terminology/i);
    act(() => { vi.advanceTimersByTime(900); });
    expect(screen.getByRole('status')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1101); });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
  it('labels the transition out of a workspace as signing out, never signing in', () => {
    vi.useFakeTimers();
    function Leaving() {
      const navigate = useNavigate();
      return <button onClick={() => navigate('/login', { state: { cottonPurpose: 'signout' } })}>Leave</button>;
    }
    render(<MemoryRouter initialEntries={['/app']}><CottonLoadingProvider><Leaving /></CottonLoadingProvider></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    const status = screen.getByRole('status');
    expect(status).toHaveAccessibleName(/sign out/i);
    expect(status).not.toHaveTextContent(/sign in/i);
    act(() => { vi.advanceTimersByTime(2100); });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
  it('keeps an ordinary visit to /login as signing in', () => {
    vi.useFakeTimers();
    render(<MemoryRouter initialEntries={['/']}><CottonLoadingProvider><Link to="/login">Login</Link></CottonLoadingProvider></MemoryRouter>);
    fireEvent.click(screen.getByRole('link', { name: 'Login' }));
    expect(screen.getByRole('status')).toHaveAccessibleName(/sign in/i);
    act(() => { vi.advanceTimersByTime(2100); });
  });
});
