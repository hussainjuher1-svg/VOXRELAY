// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext';
import { LocaleProvider } from '../src/context/LocaleContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import { AppRoutes } from '../src/App';
import { AssistantFormattedBody } from '../src/components/AssistantSheet';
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
  expect(trigger.querySelector('.vox-companion')).toHaveAttribute('aria-hidden', 'true');
  fireEvent.click(trigger);
  const dialog = screen.getByRole('dialog', { name: 'VOXRELAY Work Assistant' });
  expect(dialog).toHaveTextContent('Knowledge-base answers · Preview');
  expect(dialog).toHaveTextContent('VoxRelay');
  expect(dialog).toHaveTextContent('Helper');
  // The supplied helper mock opens with the cautious intro exchange.
  expect(dialog).toHaveTextContent('What does VoxRelay actually do?');
  expect(dialog).toHaveTextContent(/some workspace screens are currently previews/i);
  expect(within(dialog).getByRole('button', { name: 'Does VoxRelay record audio?' })).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'How does mic check work?' })).toBeInTheDocument();
  expect(dialog).toHaveTextContent('Don’t share sensitive or patient information · Answers may be incomplete.');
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
  expect(await screen.findByText('What is VoxRelay?')).toBeInTheDocument();
  expect(screen.queryByText(/never stores patient information/i)).not.toBeInTheDocument();
  const call = fetch.mock.calls.find(([url]) => url === '/api/assistant');
  expect(call).toBeDefined();
  expect(JSON.parse(call![1].body).question).toBe('What is VoxRelay?');
  expect(call![1].credentials).toBe('omit');
  fireEvent.click(screen.getByRole('button', { name: 'New chat' }));
  // A new conversation returns to the intro exchange and drops the visitor's question.
  expect(screen.queryByText('What is VoxRelay?')).not.toBeInTheDocument();
  expect(screen.getByText('What does VoxRelay actually do?')).toBeInTheDocument();
  expect(screen.getByLabelText('Assistant message')).toHaveFocus();
});

it('uses a cautious fallback for unknown knowledge-base responses', () => {
  expect(publicAssistantReply('Unverified claim', false)).toMatch(/contact support/i);
  expect(publicAssistantReply('### Access [KB-08]', false)).toMatch(/contact page/i);
});


it('renders markdown tables with proper headers rather than raw markup', () => {
  render(<AssistantFormattedBody text={'### Readiness\n| Item | Status |\n| --- | --- |\n| Audio | Ready |'} />);
  expect(screen.getByRole('columnheader', { name: 'Item' })).toBeInTheDocument();
  expect(screen.getByRole('cell', { name: 'Ready' })).toBeInTheDocument();
});


it('supports multi-line questions and submits them through the existing endpoint', async () => {
  const encoded = new TextEncoder().encode('data: {"type":"delta","text":"[KB-07]"}\n\ndata: {"type":"done"}\n\n');
  const read = vi.fn().mockResolvedValueOnce({ done: false, value: encoded }).mockResolvedValueOnce({ done: true });
  const fetch = vi.fn().mockResolvedValue({ ok: true, body: { getReader: () => ({ read }) } });
  vi.stubGlobal('fetch', fetch);
  renderAt('/');
  fireEvent.click(screen.getByRole('button', { name: 'Open VoxRelay assistant' }));
  const textbox = screen.getByLabelText('Assistant message');
  expect(textbox.tagName).toBe('TEXTAREA');
  fireEvent.change(textbox, { target: { value: 'Device check?\nWhere can I find it?' } });
  fireEvent.keyDown(textbox, { key: 'Enter' });
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  const call = fetch.mock.calls.find(([url]) => url === '/api/assistant');
  expect(JSON.parse(call![1].body).question).toBe('Device check?\nWhere can I find it?');
});

it('displays Claude-style thinking indicator while streaming and executes safe navigate events', async () => {
  const encoded = new TextEncoder().encode(
    'data: {"type":"meta","direct":true}\n\ndata: {"type":"delta","text":"Taking you to Sign In first ✨"}\n\ndata: {"type":"navigate","to":"/login?returnTo=%2Fapp%2Fnotes"}\n\ndata: {"type":"done"}\n\n',
  );
  let resolveRead!: (v: { done: boolean; value?: Uint8Array }) => void;
  const pendingRead = new Promise<{ done: boolean; value?: Uint8Array }>((res) => {
    resolveRead = res;
  });
  const read = vi.fn().mockImplementationOnce(() => pendingRead).mockResolvedValueOnce({ done: true });
  const fetch = vi.fn().mockResolvedValue({ ok: true, body: { getReader: () => ({ read }) } });
  vi.stubGlobal('fetch', fetch);

  renderAt('/');
  fireEvent.click(screen.getByRole('button', { name: 'Open VoxRelay assistant' }));
  fireEvent.change(screen.getByLabelText('Assistant message'), { target: { value: 'Can you put me into the annotator?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));

  expect(await screen.findByRole('status', { name: /Thinking/i })).toBeInTheDocument();

  resolveRead({ done: false, value: encoded });
  expect(await screen.findByText(/Taking you to Sign In first/i)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Opening \/login\?returnTo=%2Fapp%2Fnotes/i })).toBeInTheDocument();

  await waitFor(
    () =>
      expect(screen.getByTitle('VOXRELAY Sign in')).toHaveAttribute(
        'src',
        '/welcome-login.html?returnTo=%2Fapp%2Fnotes',
      ),
    { timeout: 2000 },
  );
});
