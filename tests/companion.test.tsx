// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

it('lets visitors preview character states without starting a microphone', () => {
  render(<LocaleProvider><MemoryRouter><CharacterLab /></MemoryRouter></LocaleProvider>);
  const think = screen.getByRole('button', { name: 'Thinking' });
  fireEvent.click(think);
  expect(think).toHaveAttribute('aria-pressed', 'true');
  expect(document.querySelector('.vox-companion')).toHaveAttribute('data-state', 'thinking');
  expect(screen.getByText(/No microphone is activated/i)).toBeInTheDocument();
});

it('reflects an actual pending knowledge-base request in the character', async () => {
  let resolveRead!: (result: { done: boolean; value?: Uint8Array }) => void;
  const read = vi.fn().mockImplementationOnce(() => new Promise((resolve) => { resolveRead = resolve; })).mockResolvedValueOnce({ done: true });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, body: { getReader: () => ({ read }) } }));
  render(<ThemeProvider><LocaleProvider><AuthProvider><MemoryRouter initialEntries={['/']}><AppRoutes /></MemoryRouter></AuthProvider></LocaleProvider></ThemeProvider>);
  const trigger = screen.getByRole('button', { name: 'Open VoxRelay assistant' });
  fireEvent.click(trigger);
  await waitFor(() => expect(trigger.querySelector('.vox-companion')).toHaveAttribute('data-state', 'attentive'));
  expect(trigger.querySelector('.vox-companion')).toHaveAttribute('data-paused', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'How does mic check work?' }));
  await waitFor(() => expect(trigger.querySelector('.vox-companion')).toHaveAttribute('data-state', 'thinking'));
  resolveRead({ done: false, value: new TextEncoder().encode('data: {"type":"delta","text":"[KB-07]"}\n\ndata: {"type":"done"}\n\n') });
  expect(await screen.findByText(/Device check is in the workspace/i)).toBeInTheDocument();
  await waitFor(() => expect(trigger.querySelector('.vox-companion')).toHaveAttribute('data-state', 'attentive'));
});

it('only reads a reply when asked and stops when the panel closes', async () => {
  class FakeUtterance {
    text: string;
    lang = '';
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(text: string) { this.text = text; }
  }
  const voice = { speak: vi.fn(), cancel: vi.fn() };
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  vi.stubGlobal('speechSynthesis', voice);
  const bytes = new TextEncoder().encode('data: {"type":"delta","text":"[KB-07]"}\n\ndata: {"type":"done"}\n\n');
  const read = vi.fn().mockResolvedValueOnce({ done: false, value: bytes }).mockResolvedValueOnce({ done: true });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, body: { getReader: () => ({ read }) } }));
  render(<ThemeProvider><LocaleProvider><AuthProvider><MemoryRouter initialEntries={['/']}><AppRoutes /></MemoryRouter></AuthProvider></LocaleProvider></ThemeProvider>);
  const trigger = screen.getByRole('button', { name: 'Open VoxRelay assistant' });
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('button', { name: 'How does mic check work?' }));
  await screen.findByText(/Device check is in the workspace/i);
  expect(voice.speak).not.toHaveBeenCalled();
  expect(screen.getByText(/browser voice, which may use an external service/i)).toBeInTheDocument();
  // The intro answer and the new answer each carry a Listen control; use the latest.
  fireEvent.click(screen.getAllByRole('button', { name: 'Listen' }).at(-1)!);
  expect(voice.speak).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(trigger.querySelector('.vox-companion')).toHaveAttribute('data-state', 'speaking'));
  fireEvent.click(screen.getByRole('button', { name: 'Close assistant' }));
  expect(voice.cancel).toHaveBeenCalled();
  await waitFor(() => expect(trigger.querySelector('.vox-companion')).toHaveAttribute('data-state', 'idle'));
  expect(trigger.querySelector('.vox-companion')).toHaveAttribute('data-paused', 'false');
});
