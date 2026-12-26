// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext';
import { LocaleProvider } from '../src/context/LocaleContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import { AppRoutes } from '../src/App';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderAt(initialPath = '/') {
  return render(
    <ThemeProvider>
      <LocaleProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialPath]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </LocaleProvider>
    </ThemeProvider>
  );
}

describe('Public homepage layout, accessibility, Radix primitives, and routing', () => {
  it('renders the landing hero and preserves the editorial sections without a duplicate public header', () => {
    const { container } = renderAt('/');
    const h1 = container.querySelector('h1');
    const firstH2 = container.querySelector('h2');
    expect(h1).toBeTruthy();
    expect(firstH2).toBeTruthy();
    expect(Boolean(h1!.compareDocumentPosition(firstH2!) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);

    // The landing redesign owns its typography and navigation (landing body HTML).
    expect(
      screen.getByRole('heading', { level: 1, name: /composed before ?the first word\./i })
    ).toBeInTheDocument();
    expect(container.querySelector('.vox-landing-redesign')).not.toBeNull();
    expect(container.querySelector('.pub-header')).toBeNull();
    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toHaveTextContent('How it works');
    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toHaveTextContent('For interpreters');
    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toHaveTextContent('For organizations');

    // Editorial sections rendered by the landing body.
    expect(screen.getByRole('heading', { level: 2, name: /our promise to the desk/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /preparation that doesn.t\s*feel like work/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /from first thought\s*to quiet close/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /everything before the call/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /a few things,\s*made clear/i })).toBeInTheDocument();
    // The retired dark For organizations section stays retired.
    expect(container.querySelector('#organizations')).toBeNull();

    // The public helper is Luma, the same assistant used on other public pages.
    expect(screen.getByRole('button', { name: /open luma/i })).toBeInTheDocument();
  });

  it('toggles mobile navigation drawer with matching aria-controls', () => {
    renderAt('/privacy');
    const menuBtn = screen.getByRole('button', { name: /menu/i });
    expect(menuBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(menuBtn);
    expect(menuBtn).toHaveAttribute('aria-expanded', 'true');
    expect(menuBtn).toHaveAttribute('aria-controls', 'mobile-nav-drawer');
    expect(document.getElementById('mobile-nav-drawer')).toBeInTheDocument();
  });

  it('renders /contact with a custom non-modal role menu instead of a visible native select', () => {
    const { container } = renderAt('/contact');
    expect(container.querySelector('select:not([aria-hidden="true"])')).toBeNull();
    expect(screen.getByRole('button', { name: /role/i })).toBeInTheDocument();
  });

  it('prefills organization requests through the hero CTA destination', () => {
    renderAt('/contact?audience=organization');
    expect(screen.getByRole('button', { name: /role/i })).toHaveTextContent('Hospital / clinic coordinator');
  });

  it('routes /privacy, /faq, /design, and unknown routes cleanly', async () => {
    renderAt('/privacy');
    expect(screen.getByRole('heading', { level: 1, name: /privacy charter/i })).toBeInTheDocument();
    expect(document.getElementById('article-5')).toBeInTheDocument();
    cleanup();

    renderAt('/faq');
    expect(screen.getByRole('heading', { level: 1, name: /a few things, made clear/i })).toBeInTheDocument();
    expect(screen.getByText('Does VoxRelay record or transcribe sessions?')).toBeInTheDocument();
    expect(screen.getByText(/does voxrelay provide interpreting jobs or host calls/i)).toBeInTheDocument();
    cleanup();

    renderAt('/design');
    expect(await screen.findByRole('heading', { level: 1, name: /voxrelay design system/i })).toBeInTheDocument();
    cleanup();

    renderAt('/does-not-exist-xyz');
    expect(screen.getByRole('heading', { level: 1, name: /not in the index/i })).toBeInTheDocument();
  });
});

it('provides a quieter footer row with only real destinations', () => {
  renderAt('/');
  const footer = screen.getByRole('contentinfo');
  expect(footer).toHaveTextContent('©');
  expect(footer).toHaveTextContent('Privacy charter');
  expect(within(footer).getByRole('link', { name: 'Privacy charter' })).toHaveAttribute('href', '/privacy-charter');
  expect(within(footer).getByRole('link', { name: 'Contact support' })).toHaveAttribute('href', '/contact');
  const cookies = within(footer).getByRole('link', { name: /cookies & sessions/i });
  expect(cookies.getAttribute('href')).toMatch(/^\/privacy-charter(#article-5)?$/);
  expect(within(footer).queryByRole('link', { name: 'Product' })).not.toBeInTheDocument();
  expect(within(footer).getByRole('link', { name: 'How it works' })).toHaveAttribute('href', '/how-it-works');
});
