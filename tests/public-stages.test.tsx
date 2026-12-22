// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext';
import { LocaleProvider } from '../src/context/LocaleContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import { AppRoutes } from '../src/App';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderHome() {
  return render(
    <ThemeProvider>
      <LocaleProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </LocaleProvider>
    </ThemeProvider>,
  );
}

describe('Interactive landing storytelling stages', () => {
  it('mounts GlossaryCaptureStage, switches contexts, and increments count on save', async () => {
    renderHome();
    const captureSection = document.getElementById('capture')!;
    expect(within(captureSection).getByRole('heading', { level: 2, name: /catch a word\.\s*keep it\./i })).toBeInTheDocument();
    expect(within(captureSection).getByText('informed consent')).toBeInTheDocument();
    expect(within(captureSection).getByText('24')).toBeInTheDocument();

    fireEvent.click(within(captureSection).getByRole('button', { name: /save to glossary/i }));
    expect(await within(captureSection).findByText('25')).toBeInTheDocument();
    expect(within(captureSection).getByText(/saved to glossary/i)).toBeInTheDocument();

    fireEvent.click(within(captureSection).getByRole('button', { name: 'Legal' }));
    expect(within(captureSection).getByText('without prejudice')).toBeInTheDocument();
    expect(within(captureSection).getByText('18')).toBeInTheDocument();
  });

  it('mounts PromisePledgeStage with five NO lines and live mood switcher', () => {
    renderHome();
    const pledgeSection = document.getElementById('promise')!;
    expect(pledgeSection).toHaveAttribute('data-mood', 'ocean');
    expect(within(pledgeSection).getByRole('heading', { level: 2, name: /our promise to the room\./i })).toBeInTheDocument();

    const list = within(pledgeSection).getByRole('list', { name: /what voxrelay promises not to do/i });
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    expect(within(list).getByText('AI replacing you')).toBeInTheDocument();

    fireEvent.click(within(pledgeSection).getByRole('button', { name: 'Spruce' }));
    expect(pledgeSection).toHaveAttribute('data-mood', 'forest');

    fireEvent.click(within(pledgeSection).getByRole('button', { name: 'Clay' }));
    expect(pledgeSection).toHaveAttribute('data-mood', 'clay');

    fireEvent.click(within(pledgeSection).getByRole('button', { name: 'Graphite' }));
    expect(pledgeSection).toHaveAttribute('data-mood', 'graphite');
  });

  it('mounts CraftFolioChapters with 5 pillars, 3 paper folios, interactive checklist, and deck switcher', () => {
    renderHome();
    const craft = document.querySelector('.cf-wrap') as HTMLElement;
    expect(craft).not.toBeNull();
    expect(document.getElementById('folio-linen')).not.toBeNull();
    expect(document.getElementById('folio-sage')).not.toBeNull();
    expect(document.getElementById('folio-fjord')).not.toBeNull();

    const deckBtn = within(craft).getByRole('button', { name: 'Legal Deposition' });
    fireEvent.click(deckBtn);
    expect(deckBtn).toHaveAttribute('aria-pressed', 'true');

    const checklistItem = within(craft).getByRole('button', { name: /load cardiology set/i });
    fireEvent.click(checklistItem);
    expect(checklistItem.className).toContain('is-done');
  });

  it('mounts HeidiCapabilityDrum and monumental horizon footer wordmark', () => {
    renderHome();
    const drum = document.getElementById('capabilities')!;
    expect(drum).not.toBeNull();
    expect(within(drum).getAllByRole('option')).toHaveLength(7);

    const legal = within(drum).getByRole('option', { name: 'Courtroom & legal prep' });
    fireEvent.click(legal);
    expect(legal).toHaveAttribute('aria-selected', 'true');

    expect(document.querySelector('[data-vr-footer-mark="true"] .vr-horizon-mark__word')?.textContent).toBe('VoxRelay');
  });

  it('mounts EditorialStoriesShelf with 6 art-directed cards and horizontal nav buttons', () => {
    renderHome();
    const shelf = document.getElementById('field-notes')!;
    expect(shelf).not.toBeNull();
    expect(within(shelf).getByRole('heading', { level: 2, name: /inside the practice\./i })).toBeInTheDocument();
    const list = within(shelf).getByRole('list', { name: /illustrated voxrelay field notes/i });
    expect(within(list).getAllByRole('listitem')).toHaveLength(6);
    expect(within(shelf).getByRole('button', { name: 'Scroll right' })).toBeEnabled();
    expect(within(shelf).getByRole('button', { name: 'Scroll left' })).toBeDisabled();
  });

  it('mounts DeskShowcaseTabs with live search filter, tag pills, and 4 interactive tabs', () => {
    renderHome();
    const desk = document.getElementById('desk-index')!;
    expect(desk).not.toBeNull();

    const cards = within(desk).getByRole('list', { name: /filtered desk note cards/i });
    expect(within(cards).getAllByRole('listitem')).toHaveLength(5);

    fireEvent.click(within(desk).getByRole('button', { name: 'Legal' }));
    expect(within(cards).getAllByRole('listitem')).toHaveLength(1);
    expect(within(cards).getByText(/without prejudice/i)).toBeInTheDocument();

    fireEvent.click(within(desk).getByRole('button', { name: 'All' }));
    fireEvent.change(within(desk).getByRole('searchbox'), { target: { value: 'blood pressure' } });
    expect(within(cards).getAllByRole('listitem')).toHaveLength(1);

    fireEvent.click(within(desk).getByRole('tab', { name: 'Glossary Links' }));
    expect(within(desk).getByRole('tab', { name: 'Glossary Links' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(within(desk).getByRole('button', { name: 'without prejudice' }));
    expect(within(desk).getByText('sin perjuicio')).toBeInTheDocument();

    fireEvent.click(within(desk).getByRole('tab', { name: 'Saving Highlights' }));
    expect(within(desk).getByRole('button', { name: 'Save Highlight' })).toBeInTheDocument();
    expect(within(desk).getByText('Before you unmute:')).toBeInTheDocument();

    fireEvent.click(within(desk).getByRole('tab', { name: 'Script Recognition' }));
    expect(within(desk).getByText(/matched locally · 3 scripts/i)).toBeInTheDocument();
  });
});
