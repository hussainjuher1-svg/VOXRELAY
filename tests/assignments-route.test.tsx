// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Outlet } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('../src/components/RequireWorkspaceSession', () => ({ RequireWorkspaceSession: () => <Outlet /> }));
vi.mock('../src/context/hooks', () => ({
  useAuth: () => ({ user: { id: 'user', email: 'test@example.test' }, loading: false, session: null, signOut: vi.fn() }),
  useLocale: () => ({ locale: 'en', tr: (key: string) => key, toggleLocale: vi.fn(), setLocale: vi.fn() }),
  useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }),
}));
import { AppRoutes } from '../src/App';
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it('routes the guarded assignments URL to the API-backed checklist rather than the iframe', async () => {
  const assignment = { id: 'a1', ref: 'VR-ROUTE', status: 'scheduled', language_pair: 'EN-BN', modality: 'video_remote',
    start_at: '2027-01-01T10:00:00Z', duration_minutes: 30, updated_at: '2026-01-01T00:00:00Z', checklist: [{ label: 'Review terms', done: false }] };
  const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ data: [assignment] }) }));
  vi.stubGlobal('fetch', fetchMock);
  const { container } = render(<MemoryRouter initialEntries={['/app/assignments']}><AppRoutes /></MemoryRouter>);
  expect(await screen.findByRole('region', { name: 'Preparation checklist for VR-ROUTE' })).toHaveTextContent('Review terms');
  expect(fetchMock).toHaveBeenCalledWith('/api/assignments', expect.anything());
  expect(container.querySelector('iframe')).toBeNull();
});
it('surfaces an assignment read failure on the routed page', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 500 })));
  render(<MemoryRouter initialEntries={['/app/assignments']}><AppRoutes /></MemoryRouter>);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load assignments');
  expect(screen.queryByText('No assignments scheduled yet')).not.toBeInTheDocument();
});
