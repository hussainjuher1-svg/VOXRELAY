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
