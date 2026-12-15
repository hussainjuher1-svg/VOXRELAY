// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocaleProvider } from '../src/context/LocaleContext';
import { StatusPage } from '../src/pages/Public';

const sample = { ok: true, storageMode: 'sqlite-local', directDatabaseAccess: 'locked', aiProviderEnabled: false, checkedAt: '2026-12-13T12:00:00Z' };
beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('Public status page', () => {
  it('shows the actual check results and rechecks on request', async () => {
    const fetchStatus = vi.fn().mockResolvedValue({ json: async () => sample });
    vi.stubGlobal('fetch', fetchStatus);
    render(<LocaleProvider><StatusPage /></LocaleProvider>);
    expect(await screen.findByText('sqlite-local')).toBeInTheDocument();
    expect(screen.getByText('locked')).toBeInTheDocument();
    expect(screen.getByText('Grounded KB + Research')).toBeInTheDocument();
    expect(screen.getByText(sample.checkedAt)).toBeInTheDocument();
    expect(screen.getAllByText('Operational')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /run live re-check/i }));
    await waitFor(() => expect(fetchStatus).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('sqlite-local')).toBeInTheDocument();
  });
  it('does not show a successful status when the endpoint cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<LocaleProvider><StatusPage /></LocaleProvider>);
    expect(await screen.findByText('Unable to reach /api/status.')).toBeInTheDocument();
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Operational')).not.toBeInTheDocument();
  });
  it('reports a degraded check without claiming it is operational', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ json: async () => ({ ...sample, ok: false }) }));
    render(<LocaleProvider><StatusPage /></LocaleProvider>);
    expect(await screen.findAllByText('Degraded')).toHaveLength(2);
    expect(screen.queryByText('Operational')).not.toBeInTheDocument();
  });
});
