// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { StatusLimitationsPage } from '../src/pages/EditorialSuite';

afterEach(() => { cleanup(); });

describe('Public status page', () => {
  it('renders the operational ledger, deliberate limitations, and environment requirements', () => {
    render(<MemoryRouter><StatusLimitationsPage /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1, name: 'Status & limitations.' })).toBeInTheDocument();
    expect(screen.getByText('All core subsystems operational')).toBeInTheDocument();
    expect(screen.getByText('Updated December 2026')).toBeInTheDocument();
    expect(screen.getAllByText('Operational')).toHaveLength(5);
    expect(screen.getByText('Local acoustic engine')).toBeInTheDocument();
    expect(screen.getByText('Ephemeral scratchpad & quiet close')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'No recording or live transcription' })).toBeInTheDocument();
    expect(screen.getByText('Zero-PHI persistence boundary')).toBeInTheDocument();
    expect(screen.getByText(/Chrome, Edge, Safari, Firefox/)).toBeInTheDocument();
  });
});
