// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext';
import { LocaleProvider } from '../src/context/LocaleContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import { AppRoutes } from '../src/App';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
function renderAt(path: string) {
  return render(<ThemeProvider><LocaleProvider><AuthProvider><MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter></AuthProvider></LocaleProvider></ThemeProvider>);
}

describe('Public footer and organization illustration', () => {
  it.each(['/how-it-works', '/interpreters', '/organizations', '/privacy', '/faq', '/status', '/contact'])('keeps the shared footer destinations on %s', (path) => {
    renderAt(path);
    const footer = screen.getByRole('contentinfo');
    expect(footer).toHaveClass('editorial-footer');
    const start = within(footer).getByRole('navigation', { name: 'Start here' });
    expect(within(footer).getAllByRole('link', { name: 'FAQ' })).toHaveLength(1);
    expect(within(footer).getByRole('link', { name: 'FAQ' })).toHaveAttribute('href', '/faq');
    expect(within(footer).getAllByRole('link', { name: 'Contact' })).toHaveLength(1);
    expect(within(footer).getByRole('link', { name: 'Contact' })).toHaveAttribute('href', '/contact');
    expect(within(start).getByRole('link', { name: 'Create your workspace' })).toHaveAttribute('href', '/login?mode=signup&returnTo=/app');
    expect(within(start).getByRole('link', { name: 'Request access' })).toHaveAttribute('href', '/contact');
  });
  it('keeps the landing footer free of repeated FAQ and Contact links', () => {
    renderAt('/');
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getAllByRole('link', { name: 'FAQ' })).toHaveLength(1);
    expect(within(footer).getAllByRole('link', { name: 'Contact' })).toHaveLength(1);
  });
  it('keeps the landing organization link and adds a local ink filter', () => {
    const { container } = renderAt('/');
    const org = container.querySelector('#organizations')!;
    expect(org.querySelector('a')).toHaveAttribute('href', '/contact?audience=organization');
    expect(org.querySelector('#landing-org-sketch feTurbulence')).toHaveAttribute('seed', '1');
    expect(org.querySelector('.dd2-ink')).toBeInTheDocument();
  });
});

describe('Inner public editorial pages', () => {
  it('keeps the contact form while removing the decorative envelope', () => {
    const { container } = renderAt('/contact');
    expect(container.querySelector('.public-art--contact')).not.toBeInTheDocument();
    expect(container.querySelector('.contact-masthead__art img')).toHaveAttribute('alt', '');
    expect(container.querySelector('.contact-masthead__art img')).toHaveAttribute('src', '/images/contact/thinking-writing-base.webp');
    expect(container.querySelector('.contact-writing')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelectorAll('.contact-writing__line')).toHaveLength(3);
    expect(container.querySelector('.contact-writing__hand image')).toHaveAttribute('href', '/images/contact/thinking-writing-hand.webp');
    expect(screen.getByRole('heading', { name: /request access to voxrelay/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /a little about your work/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/work email/i)).toBeInTheDocument();
    expect(container.querySelector('form')).toBeInTheDocument();
  });
  it('preselects organization on the request form', () => {
    renderAt('/contact?audience=organization');
    expect(screen.getByRole('button', { name: 'Role' })).toHaveTextContent('Clinic or language team');
  });
  it('opens the role menu without locking the page and updates the choice', () => {
    renderAt('/contact?audience=organization');
    const trigger = screen.getByRole('button', { name: 'Role' });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(document.body).not.toHaveAttribute('data-scroll-locked');
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Operations / support partner' }));
    expect(trigger).toHaveTextContent('Operations / support partner');
  });
  it('keeps the privacy contents linked without the duplicate shortcut list', () => {
    renderAt('/privacy');
    expect(screen.queryByRole('navigation', { name: /jump to privacy sections/i })).not.toBeInTheDocument();
    const contents = screen.getByRole('complementary', { name: /essay contents/i });
    expect(within(contents).getByRole('link', { name: /cookies & sessions/i })).toHaveAttribute('href', '#cookies-sessions');
    expect(document.getElementById('cookies-sessions')).toBeInTheDocument();
    expect(screen.getByText('Privacy, by design.')).toBeInTheDocument();
    expect(screen.getByText('A clear boundary.')).toBeInTheDocument();
    expect(screen.getByText('Thoughtful assistance.')).toBeInTheDocument();
  });
  it('retains expandable questions and real support links', () => {
    renderAt('/faq');
    expect(screen.getByText('Questions, answered.')).toBeInTheDocument();
    const summary = screen.getByText('What can I prepare in VoxRelay?').closest('summary')!;
    const details = summary.closest('details')!;
    expect(details).not.toHaveAttribute('open');
    fireEvent.click(summary);
    expect(details).toHaveAttribute('open');
    expect(screen.getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', '/contact');
  });
});
