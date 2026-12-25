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

function mockStream(frames: string) {
  const encoded = new TextEncoder().encode(frames);
  const read = vi.fn().mockResolvedValueOnce({ done: false, value: encoded }).mockResolvedValueOnce({ done: true });
  const fetch = vi.fn().mockResolvedValue({ ok: true, body: { getReader: () => ({ read }) } });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

it.each(['/', '/organizations', '/privacy'])('opens the Luma sanctuary on %s and closes it by keyboard', async (path) => {
  renderAt(path);
  const trigger = screen.getByRole('button', { name: 'Open Luma' });
  expect(trigger).toHaveTextContent('Ask Luma');
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  expect(trigger.querySelector('.vrluma-stage')).toHaveAttribute('data-mood', 'idle');
  // Legacy WebGL mascot is gone.
  expect(trigger.querySelector('.vox-companion')).toBeNull();

  fireEvent.click(trigger);
  const dialog = screen.getByRole('dialog', { name: 'Luma conversation' });
  expect(dialog).toHaveTextContent('Luma');
  expect(dialog).toHaveTextContent('Local browser memory');
  expect(within(dialog).getByRole('heading', { name: 'What are we preparing for?' })).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'Stage ES ↔ EN cardiology glossary' })).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'Run a silent mic check' })).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'Quiet close & wipe scratchpad' })).toBeInTheDocument();
  // The legacy intro exchange and helper chrome are gone.
  expect(within(dialog).queryByText('What does VoxRelay actually do?')).not.toBeInTheDocument();
  expect(within(dialog).queryByText(/Knowledge-base answers/)).not.toBeInTheDocument();
  expect(within(dialog).queryByRole('tab', { name: 'Research Prep' })).not.toBeInTheDocument();

  await waitFor(() => expect(within(dialog).getByLabelText('Ask Luma')).toHaveFocus());
  fireEvent.keyDown(window, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Luma conversation' })).not.toBeInTheDocument());
  expect(trigger).toHaveFocus();
});

it('asks the existing endpoint and avoids repeating unverified legacy privacy claims', async () => {
  const fetch = mockStream(
    'data: {"type":"delta","text":"### What VOXRELAY does and never does [KB-01]\\n- Never stores patient information."}\n\ndata: {"type":"done"}\n\n',
  );
  renderAt('/');
  fireEvent.click(screen.getByRole('button', { name: 'Open Luma' }));
  const dialog = screen.getByRole('dialog', { name: 'Luma conversation' });
  fireEvent.change(within(dialog).getByLabelText('Ask Luma'), { target: { value: 'What is VoxRelay?' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Send message' }));

  const userPill = await within(dialog).findByText('What is VoxRelay?');
  expect(userPill).toBeInTheDocument();
  // KB-safe canned reply replaces the unverified streamed claim.
  expect(await within(dialog).findByText(/designed to help with interpreting preparation/i)).toBeInTheDocument();
  expect(within(dialog).queryByText(/never stores patient information/i)).not.toBeInTheDocument();
  // Editorial chrome: terracotta eyebrow + sage proof, chips now hidden.
  expect(within(dialog).getByText('Private desk note')).toBeInTheDocument();
  expect(within(dialog).getByText(/Kept in this tab/)).toBeInTheDocument();
  expect(within(dialog).queryByRole('button', { name: 'Run a silent mic check' })).not.toBeInTheDocument();

  const call = fetch.mock.calls.find(([url]) => url === '/api/assistant');
  expect(call).toBeDefined();
  expect(JSON.parse(call![1].body).question).toBe('What is VoxRelay?');
  expect(call![1].credentials).toBe('omit');

  fireEvent.click(within(dialog).getByRole('button', { name: 'New session' }));
  // A new session returns to the clean greeting and drops the visitor's question.
  expect(within(dialog).queryByText('What is VoxRelay?')).not.toBeInTheDocument();
  expect(within(dialog).getByRole('heading', { name: 'What are we preparing for?' })).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'Run a silent mic check' })).toBeInTheDocument();
  expect(within(dialog).getByLabelText('Ask Luma')).toHaveFocus();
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

it('sends a starter chip prompt through the existing endpoint', async () => {
  const fetch = mockStream('data: {"type":"delta","text":"[KB-07]"}\n\ndata: {"type":"done"}\n\n');
  renderAt('/');
  fireEvent.click(screen.getByRole('button', { name: 'Open Luma' }));
  const dialog = screen.getByRole('dialog', { name: 'Luma conversation' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Run a silent mic check' }));
  expect(await within(dialog).findByText('Run a silent mic check')).toBeInTheDocument();
  expect(await within(dialog).findByText(/Device check is in the workspace/i)).toBeInTheDocument();
  const call = fetch.mock.calls.find(([url]) => url === '/api/assistant');
  expect(call).toBeDefined();
  expect(JSON.parse(call![1].body).question).toBe('Run a silent mic check');
});

it('toggles the listening mood from the mic button', async () => {
  renderAt('/');
  fireEvent.click(screen.getByRole('button', { name: 'Open Luma' }));
  const dialog = screen.getByRole('dialog', { name: 'Luma conversation' });
  const mic = within(dialog).getByRole('button', { name: 'Toggle listening' });
  expect(mic).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(mic);
  expect(mic).toHaveAttribute('aria-pressed', 'true');
  expect(within(dialog).getByText('Listening locally…')).toBeInTheDocument();
  expect(dialog.querySelector('.vrluma-stage')).toHaveAttribute('data-mood', 'listening');
  fireEvent.click(mic);
  expect(mic).toHaveAttribute('aria-pressed', 'false');
  expect(within(dialog).getByText('Local browser memory')).toBeInTheDocument();
});

it('renders an editorial error with a contact-support link when the endpoint fails', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  renderAt('/');
  fireEvent.click(screen.getByRole('button', { name: 'Open Luma' }));
  const dialog = screen.getByRole('dialog', { name: 'Luma conversation' });
  fireEvent.change(within(dialog).getByLabelText('Ask Luma'), { target: { value: 'Hello?' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Send message' }));
  expect(await within(dialog).findByText(/Unable to reach the assistant right now/i)).toBeInTheDocument();
  expect(within(dialog).getByRole('link', { name: 'Contact support' })).toHaveAttribute('href', '/contact');
});

it('displays the thinking indicator while streaming and executes safe navigate events', async () => {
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
  fireEvent.click(screen.getByRole('button', { name: 'Open Luma' }));
  const dialog = screen.getByRole('dialog', { name: 'Luma conversation' });
  fireEvent.change(within(dialog).getByLabelText('Ask Luma'), { target: { value: 'Can you put me into the annotator?' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Send message' }));

  expect(await within(dialog).findByRole('status', { name: /Thinking/i })).toBeInTheDocument();
  expect(within(dialog).getByText('Preparing answer…')).toBeInTheDocument();
  expect(dialog.querySelector('.vrluma-stage')).toHaveAttribute('data-mood', 'thinking');

  resolveRead({ done: false, value: encoded });
  expect(await within(dialog).findByText(/Taking you to Sign In first/i)).toBeInTheDocument();
  expect(within(dialog).getByRole('link', { name: /Opening \/login\?returnTo=%2Fapp%2Fnotes/i })).toBeInTheDocument();

  await waitFor(
    () =>
      expect(screen.getByTitle('VOXRELAY Sign in')).toHaveAttribute(
        'src',
        '/welcome-login.html?returnTo=%2Fapp%2Fnotes',
      ),
    { timeout: 2000 },
  );
});
