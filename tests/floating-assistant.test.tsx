// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext';
import { LocaleProvider } from '../src/context/LocaleContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import { AppRoutes } from '../src/App';
import { publicAssistantReply } from '../src/components/publicAssistantReply';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
function renderAt(path: string) {
  return render(<ThemeProvider><LocaleProvider><AuthProvider><MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter></AuthProvider></LocaleProvider></ThemeProvider>);
}

it.each(['/', '/organizations', '/privacy'])('opens a floating question panel on %s and closes it by keyboard', async (path) => {
  renderAt(path);
  const trigger = screen.getByRole('button', { name: 'Open VoxRelay assistant' });
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(trigger);
  const dialog = screen.getByRole('dialog', { name: 'VOXRELAY Work Assistant' });
  expect(dialog).toHaveTextContent('Knowledge-base helper · limited answers');
  expect(dialog).toHaveTextContent('don’t share sensitive or patient information');
  expect(dialog).toHaveTextContent('Questions are sent to VoxRelay');
  expect(within(dialog).queryByRole('tab', { name: 'Research Prep' })).not.toBeInTheDocument();
  await waitFor(() => expect(within(dialog).getByLabelText('Assistant message')).toHaveFocus());
  fireEvent.keyDown(window, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'VOXRELAY Work Assistant' })).not.toBeInTheDocument());
  expect(trigger).toHaveFocus();
});

it('asks the existing endpoint and avoids repeating unverified legacy privacy claims', async () => {
  const encoded = new TextEncoder().encode('data: {"type":"delta","text":"### What VOXRELAY does and never does [KB-01]\\n- Never stores patient information."}\n\ndata: {"type":"done"}\n\n');
  const read = vi.fn().mockResolvedValueOnce({ done: false, value: encoded }).mockResolvedValueOnce({ done: true });
  const fetch = vi.fn().mockResolvedValue({ ok: true, body: { getReader: () => ({ read }) } });
  vi.stubGlobal('fetch', fetch);
  renderAt('/');
  fireEvent.click(screen.getByRole('button', { name: 'Open VoxRelay assistant' }));
  fireEvent.change(screen.getByLabelText('Assistant message'), { target: { value: 'What is VoxRelay?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText(/some workspace screens are currently previews/i)).toBeInTheDocument();
  expect(screen.queryByText(/never stores patient information/i)).not.toBeInTheDocument();
  const call = fetch.mock.calls.find(([url]) => url === '/api/assistant');
  expect(call).toBeDefined();
  expect(JSON.parse(call![1].body).question).toBe('What is VoxRelay?');
  expect(call![1].credentials).toBe('omit');
});

it('uses a cautious fallback for unknown knowledge-base responses', () => {
  expect(publicAssistantReply('Unverified claim', false)).toMatch(/contact support/i);
  expect(publicAssistantReply('### Access [KB-08]', false)).toMatch(/contact page/i);
});
