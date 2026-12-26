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
  it('keeps the landing footer free of the retired organization section', () => {
    const { container } = renderAt('/');
    expect(container.querySelector('#organizations')).toBeNull();
    expect(container.querySelector('.dd2-ink')).toBeNull();
    // The organization request path still exists on the contact page.
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });
});

describe('Inner public editorial pages', () => {
  it('keeps the contact form alongside the layered request-access artwork', () => {
    const { container } = renderAt('/contact');
    expect(container.querySelector('.public-art--contact')).not.toBeInTheDocument();
    expect(container.querySelector('.contact-masthead__art')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('.request-scene__base')).toHaveAttribute('src', '/images/contact/request-scene/base.webp');
    for (const layer of ['head', 'chin', 'pen']) {
      expect(container.querySelector(`.request-scene__${layer}`)).toHaveAttribute('src', `/images/contact/request-scene/${layer}.webp`);
    }
    expect(container.querySelector('.request-scene__notes')).toHaveTextContent('Listen and clarify');
    expect(screen.getByRole('heading', { name: /request access to voxrelay/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /a little about your work/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/work email/i)).toBeInTheDocument();
    expect(container.querySelector('form')).toBeInTheDocument();
  });
  it('renders the interpreter ritual walkthrough with live benches', () => {
    renderAt('/for-interpreters');
    expect(screen.getByRole('heading', { level: 1, name: 'A quieter desk for the voice between worlds.' })).toBeInTheDocument();
    expect(screen.getByText('0 bytes')).toBeInTheDocument();
    expect(screen.getByText('Free for solo interpreters · 0 bytes audio recorded')).toBeInTheDocument();
    expect(screen.getByText('consentimiento informado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'AR' }));
    expect(screen.getByText('الموافقة المستنيرة')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /During the call/ }));
    expect(screen.getByText('48 kHz local monitor · Works beside any call host')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Quiet close/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Run quiet close' }));
    expect(screen.getByText('0 bytes remaining · Wiped cleanly')).toBeInTheDocument();
  });
  it('redirects the legacy /interpreters route to the interpreter page', () => {
    renderAt('/interpreters');
    expect(screen.getByRole('heading', { level: 1, name: 'A quieter desk for the voice between worlds.' })).toBeInTheDocument();
  });
  it('keeps all three workflow chapters and distinct decorative illustrations', () => {
    const { container } = renderAt('/how-it-works');
    expect(container.querySelectorAll('.chapter-row')).toHaveLength(3);
    expect(container.querySelector('.hero-ink-figure--workflow img')).toHaveAttribute('src', '/images/editorial-hero/workflow.webp');
    expect(container.querySelectorAll('.chapter-illustration')).toHaveLength(3);
    expect(container.querySelector('.chapter-illustration--01 img')).toHaveAttribute('src', '/images/editorial-ink/prepare.webp');
    expect(container.querySelector('.chapter-illustration--02 img')).toHaveAttribute('src', '/images/editorial-ink/listen.webp');
    expect(container.querySelector('.chapter-illustration--03 img')).toHaveAttribute('src', '/images/editorial-ink/close.webp');
  });
  it('renders the organization boundary matrix and opens the access dialog', () => {
    renderAt('/for-organizations');
    expect(screen.getByRole('heading', { level: 1, name: 'Shared readiness. Zero clinical exposure.' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Stays strictly on the interpreter’s device' })).toBeInTheDocument();
    expect(screen.getByText('Audit logs for seat provisioning and pack distribution (zero PHI)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Legal' }));
    expect(screen.getByText('Voir dire oath')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Request organization access' })[0]);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText('Organization or clinic name')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('redirects the legacy /organizations route to the organization page', () => {
    renderAt('/organizations');
    expect(screen.getByRole('heading', { level: 1, name: 'Shared readiness. Zero clinical exposure.' })).toBeInTheDocument();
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
  it('renders the five charter articles and the lifecycle audit', () => {
    renderAt('/privacy-charter');
    expect(screen.queryByRole('complementary', { name: /essay contents/i })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy charter.' })).toBeInTheDocument();
    expect(screen.getByText('The Zero-Audio Guarantee')).toBeInTheDocument();
    expect(document.getElementById('article-5')).toBeInTheDocument();
    expect(screen.getByText('Microphone & speaker audio')).toBeInTheDocument();
  });
  it('redirects the legacy /privacy route to the charter', () => {
    renderAt('/privacy');
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy charter.' })).toBeInTheDocument();
  });
  it('filters and expands the ten questions with the first answer open', () => {
    renderAt('/faq');
    expect(screen.getByRole('heading', { level: 1, name: 'A few things, made clear.' })).toBeInTheDocument();
    const first = screen.getByRole('button', { name: /Does VoxRelay record or transcribe sessions/ });
    expect(first).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Zero audio capture/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Workflow' }));
    const workflowFirst = screen.getByRole('button', { name: /Does VoxRelay provide interpreting jobs or host calls/ });
    expect(workflowFirst).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Platform-agnostic/)).toBeInTheDocument();
    fireEvent.click(workflowFirst);
    expect(workflowFirst).toHaveAttribute('aria-expanded', 'false');
  });
});
