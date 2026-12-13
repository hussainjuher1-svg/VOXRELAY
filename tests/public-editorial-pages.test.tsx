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

describe('Inner public editorial pages', () => {
  it('keeps privacy shortcuts linked to the existing reading sections', () => {
    renderAt('/privacy');
    const shortcuts = screen.getByRole('navigation', { name: /jump to privacy sections/i });
    expect(within(shortcuts).getByRole('link', { name: /cookies & sessions/i })).toHaveAttribute('href', '#cookies-sessions');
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
