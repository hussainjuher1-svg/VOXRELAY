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

  it('mounts PromisePledgeStage locked to clay-amber mood with five NO lines and no bottom dock', () => {
    renderHome();
    const pledgeSection = document.getElementById('promise')!;
    expect(pledgeSection).toHaveAttribute('data-mood', 'clay');
    expect(within(pledgeSection).getByRole('heading', { level: 2, name: /our promise to the room\./i })).toBeInTheDocument();

    const list = within(pledgeSection).getByRole('list', { name: /what voxrelay promises not to do/i });
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    expect(within(list).getByText('AI replacing you')).toBeInTheDocument();

    expect(within(pledgeSection).queryByRole('button', { name: 'Daylight' })).toBeNull();
    expect(within(pledgeSection).queryByRole('button', { name: 'Fjord' })).toBeNull();
  });

  it('mounts CraftFolioChapters with 5 pillars, 3 paper folios, interactive checklist, and deck switcher', () => {
    renderHome();
    const craft = document.querySelector('.cf-wrap') as HTMLElement;
    expect(craft).not.toBeNull();
    expect(document.getElementById('folio-linen')).not.toBeNull();
    expect(document.getElementById('folio-sage')).not.toBeNull();
    expect(document.getElementById('folio-fjord')).not.toBeNull();

    const pillars = within(within(craft).getByRole('group', { name: /explore voxrelay chapters/i })).getAllByRole('button');
    expect(pillars).toHaveLength(5);
    pillars.forEach((btn) => expect(btn).toHaveAttribute('aria-pressed', 'false'));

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

  it('mounts EditorialStoriesShelf as a 6-item typographic practice index', () => {
    renderHome();
    const shelf = document.getElementById('field-notes')!;
    expect(shelf).not.toBeNull();
    expect(within(shelf).getByRole('heading', { level: 2, name: /notes from the practice/i })).toBeInTheDocument();
    const list = within(shelf).getByRole('list', { name: /voxrelay practice essays/i });
    expect(within(list).getAllByRole('listitem')).toHaveLength(6);
    expect(within(shelf).queryByRole('button', { name: 'Scroll right' })).toBeNull();
  });

  it('mounts DeskShowcaseTabs with 4 interactive tabs and moved Desk Index cards inside Live Recall Cinema', () => {
    renderHome();
    const desk = document.getElementById('desk-index')!;
    expect(desk).not.toBeNull();
    expect(within(desk).queryByRole('searchbox')).toBeNull();

    fireEvent.click(within(desk).getByRole('tab', { name: 'Glossary Links' }));
    expect(within(desk).getByRole('tab', { name: 'Glossary Links' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(within(desk).getByRole('button', { name: 'without prejudice' }));
    expect(within(desk).getByText('sin perjuicio')).toBeInTheDocument();

    fireEvent.click(within(desk).getByRole('tab', { name: 'Saving Highlights' }));
    expect(within(desk).getByRole('button', { name: 'Save Highlight' })).toBeInTheDocument();
    expect(within(desk).getByText('Before you unmute:')).toBeInTheDocument();

    fireEvent.click(within(desk).getByRole('tab', { name: 'Script Recognition' }));
    expect(within(desk).getByText(/matched locally · 3 scripts/i)).toBeInTheDocument();

    // Verify all Image 2 Desk Index cards, filters & search live inside Image 1 (#motion-live-search)
    const cinema = document.getElementById('motion-live-search')!;
    expect(cinema).not.toBeNull();
    const cards = within(cinema).getByRole('list', { name: /filtered desk note cards/i });
    expect(within(cards).getAllByRole('listitem')).toHaveLength(5);

    fireEvent.click(within(cinema).getByRole('button', { name: 'Legal' }));
    expect(within(cards).getAllByRole('listitem')).toHaveLength(1);
    expect(within(cards).getByText(/without prejudice/i)).toBeInTheDocument();

    fireEvent.click(within(cinema).getByRole('button', { name: 'All' }));
    fireEvent.change(within(cinema).getByRole('searchbox'), { target: { value: 'blood pressure' } });
    expect(within(cards).getAllByRole('listitem')).toHaveLength(1);
  });

  it('enhances #organizations and #showcase with synchronized beats, accessible titles, and SVG motion layer', () => {
    renderHome();
    const org = document.getElementById('organizations')!;
    expect(within(org).getByRole('heading', { level: 2, name: /for teams that coordinate interpreters\./i })).toBeInTheDocument();
    expect(org).toHaveAttribute('data-org-beat', '0');

    const group = within(org).getByRole('group', { name: /organization highlights/i });
    const ticks = within(group).getAllByRole('button');
    expect(ticks).toHaveLength(4);
    fireEvent.click(ticks[2]);
    expect(org).toHaveAttribute('data-org-beat', '2');
    expect(ticks[2]).toHaveAttribute('aria-pressed', 'true');
    expect(org.querySelector('[data-org-phrase="2"]')).toHaveClass('is-active');

    const dot = org.querySelector('.dd2-dot')!;
    const ambient = org.querySelector('.dd2-ink .vr-org-ambient')!;
    const motion = org.querySelector('.dd2-ink .vr-org-motion')!;
    expect(ambient).not.toBeNull();
    expect(ambient.querySelector('.vr-org-orbit')).not.toBeNull();
    expect(ambient.querySelectorAll('.vr-org-ambient-trace')).toHaveLength(2);
    expect(ambient.querySelectorAll('.vr-org-halo')).toHaveLength(2);
    expect(motion).not.toBeNull();
    expect(Boolean(ambient.compareDocumentPosition(dot) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(Boolean(motion.compareDocumentPosition(dot) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);

    // Interactive workspace utilities (image-215)
    const utils = within(document.querySelector('.cf-wrap') as HTMLElement).getByRole('group', { name: /workspace utilities/i });
    const utilBtns = within(utils).getAllByRole('button');
    expect(utilBtns).toHaveLength(4);
    fireEvent.click(within(utils).getByRole('button', { name: /mic check/i }));
    expect(within(utils).getByRole('button', { name: /mic check/i })).toHaveAttribute('aria-pressed', 'true');

    // Interactive Script Recognition prints & phrase switcher (image-216)
    const desk = document.getElementById('desk-index')!;
    fireEvent.click(within(desk).getByRole('tab', { name: 'Script Recognition' }));
    fireEvent.click(within(desk).getByRole('button', { name: /inspect blood pressure/i }));
    expect(within(desk).getByText('blood pressure')).toBeInTheDocument();
    expect(within(desk).getByText(/matched locally · 3 scripts/i)).toBeInTheDocument();

    const showcase = document.getElementById('showcase')!;
    expect(within(showcase).getByRole('heading', { level: 2, name: /everything before the call,\s*in one calm place\./i })).toBeInTheDocument();
    expect(showcase.querySelectorAll('.vr-ws-slot__word')).toHaveLength(4);
  });

  it('centers the closing .final horizon glyphs symmetrically and switches navbar tone over dark bands', () => {
    renderHome();
    const endSvg = document.querySelector('.final .vr-end-mark__svg') as SVGSVGElement;
    expect(endSvg).not.toBeNull();
    const goldGlyph = endSvg.querySelector('.vr-glyph--gold');
    expect(goldGlyph?.getAttribute('x')).toBe('600');
    expect(goldGlyph?.getAttribute('text-anchor')).toBe('middle');
    const axis = endSvg.querySelector('.vr-light');
    expect(axis?.getAttribute('y1')).toBe('128');
    expect(axis?.getAttribute('y2')).toBe('292');
    endSvg.querySelectorAll('.vr-glyph').forEach((g) => {
      expect(g.getAttribute('text-anchor')).toBe('middle');
    });

    // Simulate scrolling so .final sits behind the floating glass navbar at y=48
    const finalBand = document.querySelector('.final') as HTMLElement;
    const origRect = finalBand.getBoundingClientRect;
    vi.spyOn(finalBand, 'getBoundingClientRect').mockReturnValue({
      top: 0,
      bottom: 640,
      left: 0,
      right: 1200,
      width: 1200,
      height: 640,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 1;
    });
    fireEvent.scroll(window);
    expect(document.documentElement.getAttribute('data-vr-nav-tone')).toBe('dark');
    rafSpy.mockRestore();
    finalBand.getBoundingClientRect = origRect;
  });

  it('mounts MotionShowcaseSections (Bento Studio w/ moved title, AI Scan removed, Live Recall Cinema w/ Desk Index cards)', () => {
    const { container } = renderHome();

    const motionRoot = container.querySelector('[data-vr-motion-showcase="true"]') as HTMLElement;
    expect(motionRoot).not.toBeNull();

    // 1. Bento 6-card studio now carries Image 5's title; #motion-ai-scan is removed
    expect(motionRoot.querySelector('#motion-ai-scan')).toBeNull();
    expect(motionRoot.querySelector('canvas.vxms-scan__canvas')).toBeNull();
    expect(within(motionRoot).getByRole('heading', { name: /From intake brief to bilingual cues/i })).toBeInTheDocument();
    expect(motionRoot.querySelectorAll('.vxms-bcard').length).toBe(6);

    const hideBtn = within(motionRoot).getByRole('button', { name: 'Hide' });
    fireEvent.click(hideBtn);
    expect(motionRoot.querySelector('.vxms-c3__sheet')?.getAttribute('data-mode')).toBe('hide');
    fireEvent.click(within(motionRoot).getByRole('button', { name: 'Blur' }));
    expect(motionRoot.querySelector('.vxms-c3__sheet')?.getAttribute('data-mode')).toBe('blur');

    // 2. Full-bleed Terracotta Live Recall Cinema hosts Desk Index (default) + mode switching
    const deskIndexTab = within(motionRoot).getByRole('tab', { name: /Desk Index/i });
    expect(deskIndexTab).toHaveAttribute('aria-selected', 'true');
    expect(motionRoot.querySelectorAll('.vxms-rcard').length).toBe(5);

    const interpretersTab = within(motionRoot).getByRole('tab', { name: /Certified Interpreters/i });
    fireEvent.click(interpretersTab);
    expect(interpretersTab).toHaveAttribute('aria-selected', 'true');
    expect(motionRoot.querySelectorAll('.vxms-rcard').length).toBe(5);
    const briefsTab = within(motionRoot).getByRole('tab', { name: /Clinical Briefs/i });
    fireEvent.click(briefsTab);
    expect(briefsTab).toHaveAttribute('aria-selected', 'true');
    expect(within(motionRoot).getByRole('heading', { name: /Cardiology Consent Brief/i })).toBeInTheDocument();
  });
});
