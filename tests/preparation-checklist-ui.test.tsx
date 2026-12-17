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
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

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
