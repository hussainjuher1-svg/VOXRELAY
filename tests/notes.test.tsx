// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(cleanup);
import { Notes } from '../src/pages/Notes';

function renderNotes() {
  return render(<Notes />);
}

describe('/notes Archival Press Grid', () => {
  it('renders the header and six white press cards, index-first', () => {
    renderNotes();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Notes from the practice.' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/calm preparation, local privacy, and working across languages/i),
    ).toBeInTheDocument();

    const grid = screen.getByLabelText('Field notes');
    const cards = within(grid).getAllByRole('button');
    expect(cards).toHaveLength(6);
    expect(cards[0]).toHaveAttribute('aria-label', '01 — Five minutes before you unmute');
    expect(cards[5]).toHaveAttribute('aria-label', '06 — Human judgment, quiet assistance');
    for (const card of cards) {
      expect(card).toHaveClass('notes-card');
      expect(card).toHaveAttribute('tabindex', '0');
      // Only an index, a 15px arrow, a title and a description — no pills or labels.
      expect(card.querySelector('.notes-card-pill, .notes-card-tag, .notes-card-meta, .notes-card-badge')).toBeNull();
      expect(within(card).queryByText(/\d+\s*(min|mins)\s*read|read time/i)).toBeNull();
    }
    expect(within(cards[0]).getByText('Five minutes before you unmute')).toBeInTheDocument();
    expect(within(cards[2]).getByText('Built for prep, never call hosting')).toBeInTheDocument();
  });

  it('opens the reader drawer on click, with counter, lead and callout', () => {
    renderNotes();
    fireEvent.click(screen.getByRole('button', { name: '03 — Built for prep, never call hosting' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(within(dialog).getByText('03 / 06')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('heading', { level: 2, name: 'Built for prep, never call hosting' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/Tools fail interpreters when they try to become the meeting room/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/No meeting bots, no hijacked calendars/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });

  it('opens on Enter and Space, and closes on Escape', () => {
    renderNotes();
    const card = screen.getByRole('button', { name: '01 — Five minutes before you unmute' });
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.keyDown(card, { key: ' ' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Previous and Next wrap through the essays', () => {
    renderNotes();
    fireEvent.click(screen.getByRole('button', { name: '06 — Human judgment, quiet assistance' }));
    expect(screen.getByText('06 / 06')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next note →' }));
    expect(screen.getByText('01 / 06')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '← Previous' }));
    expect(screen.getByText('06 / 06')).toBeInTheDocument();
  });

  it('keeps the grid terracotta-free and italic-free', () => {
    const { container } = renderNotes();
    expect(container.querySelectorAll('i, em').length).toBe(0);
    expect(container.innerHTML).not.toContain('#C45335');
    expect(container.innerHTML).not.toContain('#c45335');
  });
});
