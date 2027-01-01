// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext';
import { LocaleProvider } from '../src/context/LocaleContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import { AppRoutes } from '../src/App';
import { CharacterLab } from '../src/pages/CharacterLab';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('lets visitors preview Luma moods in the character lab without a microphone', () => {
  render(<LocaleProvider><MemoryRouter><CharacterLab /></MemoryRouter></LocaleProvider>);
  const think = screen.getByRole('button', { name: 'Thinking' });
  fireEvent.click(think);
  expect(think).toHaveAttribute('aria-pressed', 'true');
  expect(document.querySelector('.vrluma-stage')).toHaveAttribute('data-mood', 'thinking');
  // Legacy WebGL companion is gone from the lab.
  expect(document.querySelector('.vox-companion')).toBeNull();
  expect(screen.getByText(/States on this page are a visual preview/i)).toBeInTheDocument();
});

it('reflects a live request in Luma moods: idle → thinking → happy → idle', async () => {
  let resolveRead!: (result: { done: boolean; value?: Uint8Array }) => void;
  const read = vi.fn().mockImplementationOnce(() => new Promise((resolve) => { resolveRead = resolve; })).mockResolvedValueOnce({ done: true });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, body: { getReader: () => ({ read }) } }));
  render(<ThemeProvider><LocaleProvider><AuthProvider><MemoryRouter initialEntries={['/']}><AppRoutes /></MemoryRouter></AuthProvider></LocaleProvider></ThemeProvider>);

  const trigger = screen.getByRole('button', { name: 'Open Luma' });
  expect(trigger.querySelector('.vrluma-stage')).toHaveAttribute('data-mood', 'idle');
  fireEvent.click(trigger);
  const dialog = screen.getByRole('dialog', { name: 'Luma conversation' });
  expect(dialog.querySelector('.vrluma-stage')).toHaveAttribute('data-mood', 'idle');

  fireEvent.click(within(dialog).getByRole('button', { name: 'Run a silent mic check' }));
  await waitFor(() => expect(dialog.querySelector('.vrluma-stage')).toHaveAttribute('data-mood', 'thinking'));
  expect(within(dialog).getByText('Preparing answer…')).toBeInTheDocument();

  resolveRead({ done: false, value: new TextEncoder().encode('data: {"type":"delta","text":"[KB-07]"}\n\ndata: {"type":"done"}\n\n') });
  expect(await within(dialog).findByText(/Device check is in the workspace/i)).toBeInTheDocument();
  await waitFor(() => expect(dialog.querySelector('.vrluma-stage')).toHaveAttribute('data-mood', 'happy'));
  await waitFor(() => expect(dialog.querySelector('.vrluma-stage')).toHaveAttribute('data-mood', 'idle'), { timeout: 4000 });
});

it('renders long answers with inline bullets as real list items and fenced code blocks with Copy button', async () => {
  const sample = [
    'I can’t reach into your browser storage myself 😊 — but tapping **New session** at the top of this panel wipes this tab’s memory of our chat instantly. - **Fresh start:** New session clears only this conversation - **Full clear:** Your browser’s Site data settings remove saved site data entirely',
    '',
    '```text',
    'GET /api/status',
    '```',
  ].join('\n');
  const encoded = new TextEncoder().encode(
    `data: ${JSON.stringify({ type: 'meta', provider: 'gemini' })}\n\n` +
    `data: ${JSON.stringify({ type: 'step', label: 'Checking VoxRelay knowledge…' })}\n\n` +
    `data: ${JSON.stringify({ type: 'delta', text: sample })}\n\n` +
    'data: {"type":"done"}\n\n',
  );
  const read = vi.fn().mockResolvedValueOnce({ done: false, value: encoded }).mockResolvedValueOnce({ done: true });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, body: { getReader: () => ({ read }) } }));
  render(<ThemeProvider><LocaleProvider><AuthProvider><MemoryRouter initialEntries={['/']}><AppRoutes /></MemoryRouter></AuthProvider></LocaleProvider></ThemeProvider>);

  fireEvent.click(screen.getByRole('button', { name: 'Open Luma' }));
  const dialog = screen.getByRole('dialog', { name: 'Luma conversation' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Run a silent mic check' }));

  expect(await within(dialog).findByText('Fresh start:')).toBeInTheDocument();
  expect(dialog.querySelectorAll('.vrluma-list li').length).toBe(2);
  expect(dialog.querySelector('.vrluma-msg-heading')).toBeNull();
  expect(within(dialog).getByRole('button', { name: 'Copy code block' })).toBeInTheDocument();
  expect(within(dialog).getByText('GET /api/status')).toBeInTheDocument();
});
it('renders bold-wrapped markdown links as real links, never raw markdown', async () => {
  const sample = [
    'Appreciate it! Let’s keep your prep dialed in.',
    '',
    'What next?',
    '- **[Assignments](/app/assignments):** Set up your schedule and timing-only `.ics` sync',
    '- **[Device Check](/app/device-check):** Run your local audio and mic readiness check',
  ].join('\n');
  const encoded = new TextEncoder().encode(
    `data: ${JSON.stringify({ type: 'meta', provider: 'gemini' })}\n\ndata: ${JSON.stringify({ type: 'delta', text: sample })}\n\ndata: {"type":"done"}\n\n`,
  );
  const read = vi.fn().mockResolvedValueOnce({ done: false, value: encoded }).mockResolvedValueOnce({ done: true });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, body: { getReader: () => ({ read }) } }));
  render(<ThemeProvider><LocaleProvider><AuthProvider><MemoryRouter initialEntries={['/']}><AppRoutes /></MemoryRouter></AuthProvider></LocaleProvider></ThemeProvider>);

  fireEvent.click(screen.getByRole('button', { name: 'Open Luma' }));
  const dialog = screen.getByRole('dialog', { name: 'Luma conversation' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Run a silent mic check' }));

  expect(await within(dialog).findByRole('link', { name: 'Assignments' })).toHaveAttribute('href', '/app/assignments');
  expect(within(dialog).getByRole('link', { name: 'Device Check' })).toHaveAttribute('href', '/app/device-check');
  expect(dialog.textContent).not.toContain('[Assignments](');
  expect(dialog.textContent).not.toContain('**');
});
it('renders absolute same-origin markdown links as internal links, never raw URLs', async () => {
  const sample = 'Reach us anytime — **[Contact support](https://voxrelay-ten.vercel.app/contact)** — or open [Terminology](/app/terminology) to save terms.';
  const encoded = new TextEncoder().encode(
    `data: ${JSON.stringify({ type: 'meta', provider: 'gemini' })}\n\ndata: ${JSON.stringify({ type: 'delta', text: sample })}\n\ndata: {"type":"done"}\n\n`,
  );
  const read = vi.fn().mockResolvedValueOnce({ done: false, value: encoded }).mockResolvedValueOnce({ done: true });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, body: { getReader: () => ({ read }) } }));
  render(<ThemeProvider><LocaleProvider><AuthProvider><MemoryRouter initialEntries={['/']}><AppRoutes /></MemoryRouter></AuthProvider></LocaleProvider></ThemeProvider>);

  fireEvent.click(screen.getByRole('button', { name: 'Open Luma' }));
  const dialog = screen.getByRole('dialog', { name: 'Luma conversation' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Run a silent mic check' }));

  expect(await within(dialog).findByRole('link', { name: 'Contact support' })).toHaveAttribute('href', '/contact');
  expect(within(dialog).getByRole('link', { name: 'Terminology' })).toHaveAttribute('href', '/app/terminology');
  expect(dialog.textContent).not.toContain('vercel.app');
  expect(dialog.textContent).not.toContain('**');
});
