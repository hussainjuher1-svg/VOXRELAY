// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { PublicHeader } from '../src/components/PublicHeader';

const state = vi.hoisted(() => ({ locale: 'en', user: null as null | { id: string }, setLocale: vi.fn() }));
vi.mock('../src/context/hooks', () => ({ useLocale: () => ({ locale: state.locale, setLocale: state.setLocale }), useAuth: () => ({ user: state.user }) }));
afterEach(() => { cleanup(); state.locale = 'en'; state.user = null; state.setLocale.mockClear(); });
function renderHeader() { return render(<MemoryRouter initialEntries={['/privacy']}><PublicHeader /></MemoryRouter>); }

it('offers the landing-style navigation and real account destinations', () => {
  renderHeader();
  const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
  expect(within(nav).getByRole('button', { name: 'How it works' })).toHaveAttribute('aria-expanded', 'false');
  expect(within(nav).getByRole('button', { name: 'For interpreters' })).toBeInTheDocument();
  expect(within(nav).getByRole('button', { name: 'For organizations' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
  expect(screen.getByRole('link', { name: 'Create workspace' })).toHaveAttribute('href', '/login?mode=signup&returnTo=/app');
});

it('opens a menu by keyboard or click, follows real destinations, and returns focus on Escape', () => {
  renderHeader();
  const trigger = screen.getByRole('button', { name: 'For organizations' });
  fireEvent.click(trigger);
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  expect(trigger).toHaveAttribute('aria-controls', 'public-menu-organizations');
  expect(screen.getByRole('link', { name: /request organization access/i })).toHaveAttribute('href', '/contact?audience=organization');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  expect(trigger).toHaveFocus();
});

it('starts the mobile menu closed, keeps trust and account links, and closes on selection', () => {
  renderHeader();
  const menu = screen.getByRole('button', { name: 'Menu' });
  expect(menu).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(menu);
  const nav = screen.getByRole('navigation', { name: 'Mobile navigation' });
  expect(within(nav).getByRole('link', { name: 'Trust' })).toHaveAttribute('href', '/privacy-charter');
  expect(within(nav).getByRole('link', { name: 'Create workspace' })).toHaveAttribute('href', '/login?mode=signup&returnTo=/app');
  fireEvent.click(within(nav).getByRole('link', { name: 'Trust' }));
  expect(menu).toHaveAttribute('aria-expanded', 'false');
});

it('uses the compact AR label without removing Arabic switching', () => {
  renderHeader();
  const toggle = screen.getByRole('button', { name: 'التبديل إلى العربية' });
  expect(toggle).toHaveTextContent('AR');
  fireEvent.click(toggle);
  expect(state.setLocale).toHaveBeenCalledWith('ar');
});

it('retains language switching and points signed-in users to their workspace', () => {
  state.locale = 'ar'; state.user = { id: 'test' };
  renderHeader();
  expect(screen.getByRole('link', { name: 'مساحة العمل' })).toHaveAttribute('href', '/app');
  fireEvent.click(screen.getByRole('button', { name: 'Switch to English' }));
  expect(state.setLocale).toHaveBeenCalledWith('en');
});
