// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { FieldNotesPage } from '../src/pages/EditorialSuite';

afterEach(cleanup);

function renderNotes() {
  return render(<MemoryRouter><FieldNotesPage /></MemoryRouter>);
}

describe('/field-notes editorial dispatches', () => {
  it('renders the header and four dispatch cards', () => {
    renderNotes();
    expect(screen.getByRole('heading', { level: 1, name: 'Field notes.' })).toBeInTheDocument();
    expect(screen.getByText('4 published dispatches')).toBeInTheDocument();
    const cards = screen.getAllByRole('button', { name: /Field Note/ });
    expect(cards).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'Field Note 01: On silence as an engineering feature' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Field Note 04:/ })).toBeInTheDocument();
  });

  it('opens the full essay reader with the pull quote after the first paragraph', () => {
    renderNotes();
    fireEvent.click(screen.getByRole('button', { name: 'Field Note 03: The two-second exhale between high-stakes calls' }));
    expect(screen.getByRole('heading', { level: 2, name: 'The two-second exhale between high-stakes calls' })).toBeInTheDocument();
    expect(screen.getByText('Clearing the desk is how you protect the next conversation from the residue of the last one.')).toBeInTheDocument();
    expect(screen.getByText(/Privacy and sustainability turn out to be the same habit/)).toBeInTheDocument();
  });

  it('cycles with Next dispatch, wraps around, and returns to the index', () => {
    renderNotes();
    fireEvent.click(screen.getByRole('button', { name: 'Field Note 04: Bidirectional dignity: right-to-left typography without friction' }));
    fireEvent.click(screen.getByRole('button', { name: /Next dispatch/ }));
    expect(screen.getByRole('heading', { level: 2, name: 'On silence as an engineering feature' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '← All field notes' }));
    expect(screen.getAllByRole('button', { name: /Field Note/ })).toHaveLength(4);
  });

  it('keeps the page italic-free', () => {
    const { container } = renderNotes();
    expect(container.querySelectorAll('i, em').length).toBe(0);
  });
});
