// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('../src/context/hooks', () => ({
  useAuth: () => ({ user: { id: 'user', email: 'test@example.test' }, loading: false, session: null, signOut: vi.fn() }),
  useLocale: () => ({ locale: 'en', tr: (key: string) => key, toggleLocale: vi.fn(), setLocale: vi.fn() }),
  useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }),
}));
import { AssignmentsPage } from '../src/pages/AppWorkspace';
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.sessionStorage.clear(); });

it('adds and completes preparation items using versioned updates', async () => {
  const assignment = { id: 'a1', ref: 'VR-001', status: 'scheduled', language_pair: 'EN-BN', modality: 'video_remote',
    start_at: '2027-01-01T10:00:00Z', duration_minutes: 45, updated_at: '2026-01-01T00:00:00Z', checklist: [] as Array<{label: string; done: boolean}> };
  const calls: Array<Record<string, unknown>> = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'PATCH') {
      const body = JSON.parse(String(init.body));
      calls.push(body);
      assignment.checklist = body.checklist;
      return { ok: true, json: async () => ({ data: assignment }) };
    }
    return { ok: true, json: async () => ({ data: [assignment] }) };
  }));
  render(<MemoryRouter><AssignmentsPage /></MemoryRouter>);
  const section = await screen.findByRole('region', { name: 'Preparation checklist for VR-001' });
  fireEvent.change(within(section).getByLabelText('New checklist item for VR-001'), { target: { value: 'Review glossary' } });
  fireEvent.click(within(section).getByRole('button', { name: 'Add' }));
  const box = await within(section).findByRole('checkbox', { name: 'Review glossary' });
  await waitFor(() => expect(box).not.toBeDisabled());
  fireEvent.click(box);
  await waitFor(() => expect(calls).toHaveLength(2));
  expect(calls[0]).toMatchObject({ action: 'update_preparation', expected_updated_at: assignment.updated_at, checklist: [{ label: 'Review glossary', done: false }] });
  expect(calls[1]).toMatchObject({ checklist: [{ label: 'Review glossary', done: true }] });
});

it('reuses a creation key after an uncertain response and does not retry a conflict automatically', async () => {
  const keys: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      keys.push((init.headers as Record<string, string>)['Idempotency-Key']);
      if (keys.length === 1) throw new Error('network');
      if (keys.length === 2) return { ok: false, status: 409, json: async () => ({ error: 'Idempotency key already used with different input.' }) };
      return { ok: true, json: async () => ({ data: { ref: 'VR-NEW' } }) };
    }
    return { ok: true, json: async () => ({ data: [] }) };
  }));
  render(<MemoryRouter><AssignmentsPage /></MemoryRouter>);
  const button = await screen.findByRole('button', { name: 'Create assignment' });
  fireEvent.click(button);
  await screen.findByText(/Could not confirm creation/);
  fireEvent.click(button);
  await screen.findByText(/Idempotency key already used/);
  expect(keys).toHaveLength(2); expect(keys[0]).toBeTruthy(); expect(keys[1]).toBe(keys[0]);
  fireEvent.click(button);
  await screen.findByText('Created VR-NEW.');
  expect(keys[2]).toBe(keys[0]);
});

it('reuses the pending creation key after a page remount and clears it after success', async () => {
  const keys: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      keys.push((init.headers as Record<string, string>)['Idempotency-Key']);
      if (keys.length === 1) throw new Error('network');
      return { ok: true, json: async () => ({ data: { ref: 'VR-RETRY' } }) };
    }
    return { ok: true, json: async () => ({ data: [] }) };
  }));
  const first = render(<MemoryRouter><AssignmentsPage /></MemoryRouter>);
  const firstStart = await screen.findByLabelText(/Start/i) as HTMLInputElement;
  fireEvent.change(firstStart, { target: { value: '2027-02-01T09:00' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Create assignment' }));
  await screen.findByText(/Could not confirm creation/);
  first.unmount();

  render(<MemoryRouter><AssignmentsPage /></MemoryRouter>);
  const secondStart = await screen.findByLabelText(/Start/i) as HTMLInputElement;
  fireEvent.change(secondStart, { target: { value: '2027-02-01T09:00' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Create assignment' }));
  await screen.findByText('Created VR-RETRY.');
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
  expect(window.sessionStorage.getItem('voxrelay:assignment-create-key')).toBeNull();
});

it('reuses ICS import idempotency keys across retry after remount and clears on success', async () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'DTSTART:20270301T100000Z',
    'DTEND:20270301T104500Z',
    'SUMMARY:Private title must be discarded',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const keys: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      keys.push((init.headers as Record<string, string>)['Idempotency-Key']);
      if (keys.length === 1) throw new Error('network');
      return { ok: true, json: async () => ({ data: { ref: 'VR-ICS' } }) };
    }
    return { ok: true, json: async () => ({ data: [] }) };
  }));

  const makeFile = () => {
    const file = new File([ics], 'schedule.ics', { type: 'text/calendar' });
    Object.defineProperty(file, 'text', { value: async () => ics });
    return file;
  };

  const first = render(<MemoryRouter><AssignmentsPage /></MemoryRouter>);
  const firstInput = await screen.findByLabelText('Import ICS file');
  fireEvent.change(firstInput, { target: { files: [makeFile()] } });
  fireEvent.click(await screen.findByRole('button', { name: 'Import 1 slot(s) into schedule' }));
  await screen.findByText(/could not confirm the next slot/);
  first.unmount();

  render(<MemoryRouter><AssignmentsPage /></MemoryRouter>);
  const secondInput = await screen.findByLabelText('Import ICS file');
  fireEvent.change(secondInput, { target: { files: [makeFile()] } });
  fireEvent.click(await screen.findByRole('button', { name: 'Import 1 slot(s) into schedule' }));
  await screen.findByText(/Imported 1 timing slot/);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
  expect(window.sessionStorage.getItem('voxrelay:ics-import-keys')).toBeNull();
});

it('loads the next page of assignments using nextCursor and hides Load more when exhausted', async () => {
  const row1 = { id: 'p1', ref: 'VR-P1', status: 'scheduled', language_pair: 'EN-AR', modality: 'video_remote',
    start_at: '2027-01-01T10:00:00Z', duration_minutes: 30, updated_at: '2026-01-01T00:00:00Z', checklist: [] };
  const row2 = { id: 'p2', ref: 'VR-P2', status: 'scheduled', language_pair: 'EN-BN', modality: 'video_remote',
    start_at: '2027-01-02T10:00:00Z', duration_minutes: 30, updated_at: '2026-01-01T00:00:00Z', checklist: [] };
  const fetchMock = vi.fn(async (url: string) => {
    if (url.includes('cursor=cur-1')) {
      return { ok: true, json: async () => ({ data: [row2], pagination: { limit: 50, hasMore: false, nextCursor: null } }) };
    }
    return { ok: true, json: async () => ({ data: [row1], pagination: { limit: 50, hasMore: true, nextCursor: 'cur-1' } }) };
  });
  vi.stubGlobal('fetch', fetchMock);
  render(<MemoryRouter><AssignmentsPage /></MemoryRouter>);
  expect(await screen.findByText('VR-P1')).toBeInTheDocument();
  const moreBtn = await screen.findByRole('button', { name: 'Load more assignments' });
  fireEvent.click(moreBtn);
  expect(await screen.findByText('VR-P2')).toBeInTheDocument();
  expect(screen.getByText('VR-P1')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Load more assignments' })).not.toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith('/api/assignments?cursor=cur-1', expect.anything());
});
