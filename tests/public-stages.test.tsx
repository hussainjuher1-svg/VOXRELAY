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
  it('mounts CatchANameStage, catches the phrase, saves locally, and switches briefs', async () => {
    renderHome();
    const captureSection = document.getElementById('capture')!;
    expect(within(captureSection).getByRole('heading', { level: 2, name: /catch a name/i })).toBeInTheDocument();
    expect(within(captureSection).getByText('Keep it.')).toBeInTheDocument();
    expect(within(captureSection).getByText('informed consent')).toBeInTheDocument();
    // Reduced-motion resting state: phrase already caught, slip open.
    expect(within(captureSection).getByText('consentimiento informado')).toBeInTheDocument();
    // 22 base terms + 3 seeded entries.
    expect(within(captureSection).getByText('25')).toBeInTheDocument();
    expect(document.querySelector('.cn-canvas')).toHaveAttribute('data-mood', 'honey');

    fireEvent.click(within(captureSection).getByRole('button', { name: /save to glossary/i }));
    expect(within(captureSection).getByRole('button', { name: /saving/i })).toBeInTheDocument();
    expect(await within(captureSection).findByText('26')).toBeInTheDocument();
    expect(within(captureSection).getByRole('button', { name: /saved to glossary/i })).toBeInTheDocument();
    expect(within(captureSection).getByText('Filed locally')).toBeInTheDocument();

    // Segmented switcher moves to Legal (mist mood) with its domain film lines.
    fireEvent.click(within(captureSection).getByRole('tab', { name: 'Legal' }));
    expect(await within(captureSection).findByText('without prejudice', { selector: '.cn-hl-word' })).toBeInTheDocument();
    expect(document.querySelector('.cn-canvas')).toHaveAttribute('data-mood', 'mist');

    // Count chip opens the Desk Glossary drawer; removing a term drops the count.
    fireEvent.click(within(captureSection).getByRole('button', { name: /legal glossary/i }));
    expect(document.querySelector('.cn-drawer')?.className).toContain('cn-open');
    fireEvent.click(within(captureSection).getAllByRole('button', { name: 'Remove' })[0]);
    expect(within(captureSection).getByText('25')).toBeInTheDocument();
  });

  it('keeps the home frame order: hero, purpose, motion, planning, briefings, 02, 03, demos, 04, FAQ', () => {
    renderHome();
    const order = ['[data-vr-hero-slot="true"]', '#purpose', '[data-vr-motion-slot="true"]', '#planning', '#briefings', '#showcase', '[data-vr-drum-slot="true"]', '[data-vr-desk-slot="true"]', '[data-vr-capture-slot="true"]', '#clear', '#faq'];
    const els = order.map((sel) => document.querySelector(sel));
    els.forEach((el, i) => expect(el, `missing ${order[i]}`).not.toBeNull());
    // Each landmark must appear strictly after the previous one in document order.
    for (let i = 1; i < els.length; i += 1) {
      const rel = els[i]!.compareDocumentPosition(els[i - 1]!);
      expect(rel & Node.DOCUMENT_POSITION_PRECEDING, `${order[i - 1]} -> ${order[i]} (rel=${rel})`).toBeTruthy();
    }
  });

  it('carries the promise title and five NO lines inside #purpose, below the paragraph', () => {
    renderHome();
    const purpose = document.getElementById('purpose')!;
    expect(purpose).not.toBeNull();
    expect(document.querySelector('#promise')).toBeNull();
    expect(within(purpose).getByRole('heading', { level: 2, name: /our promise to the desk\./i })).toBeInTheDocument();
    expect(within(purpose).getByText(/VoxRelay is a place to prepare/i)).toBeInTheDocument();

    const list = within(purpose).getByRole('list', { name: /what voxrelay promises not to do/i });
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    for (const label of ['NO recordings', 'NO transcripts', 'NO call hosting', 'NO job handouts', 'NO AI replacing you']) {
      expect(within(list).getByText(label)).toBeInTheDocument();
    }
    // Each row is set on a pronounced upward arc (textPath), like the reference pledge rows.
    expect(list.querySelectorAll('.purpose-no__row')).toHaveLength(5);
    for (const arc of list.querySelectorAll('.purpose-no__row path')) {
      expect(arc).toHaveAttribute('d', 'M 16 108 Q 280 -34 544 108');
      expect(arc).toHaveClass('purpose-no__row-path');
    }
    // The NO list sits directly below the purpose paragraph.
    const prose = purpose.querySelector('.sp')!;
    const noList = purpose.querySelector('.purpose-no')!;
    expect(Boolean(prose.compareDocumentPosition(noList) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  });

  it('mounts PlanningStage with a glass rail, cadence, checklist, glossary, and vault module', () => {
    renderHome();
    const planning = document.getElementById('planning')!;
    expect(planning).not.toBeNull();
    expect(within(planning).getByRole('heading', { level: 2, name: /preparation that doesn.t\s*feel like work/i })).toBeInTheDocument();

    // Expandable glass rail: four layers, Quiet weekly cadence expanded first.
    const rail = within(planning).getByRole('tablist', { name: 'Planning layers' });
    expect(within(rail).getAllByRole('tab')).toHaveLength(4);
    expect(within(rail).getByRole('tab', { name: /01\s*Quiet weekly cadence/ })).toHaveAttribute('aria-selected', 'true');
    expect(within(rail).getByText('Sunlit weekly rhythm with automatic 20-minute vocal recovery buffers.')).toBeInTheDocument();

    // Weekly cadence: five day tabs, Tuesday pre-selected with its session.
    const week = within(planning).getByRole('tablist', { name: 'Select day' });
    expect(within(week).getAllByRole('tab')).toHaveLength(5);
    expect(within(week).getByRole('tab', { name: /Tue\s*24/ })).toHaveAttribute('aria-selected', 'true');
    expect(within(planning).getByText('St. Jude Cardiology intake')).toBeInTheDocument();
    fireEvent.click(within(week).getByRole('tab', { name: /Wed\s*25/ }));
    expect(within(planning).getByText('Immigration Asylum Intake')).toBeInTheDocument();

    // Checklist module: first two rows start settled; toggling works and
    // completes the set, flipping the prismatic ready border on.
    fireEvent.click(within(rail).getByRole('tab', { name: /Before you unmute/ }));
    expect(within(planning).queryByText('December · Protected rhythm')).not.toBeInTheDocument();
    expect(within(planning).getByText('Pre-session acoustic & privacy check')).toBeInTheDocument();
    const first = within(planning).getByRole('checkbox', { name: /Headset microphone level/ });
    expect(first).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(first);
    expect(first).toHaveAttribute('aria-checked', 'false');
    expect(within(planning).getByText(/1 of 4 ready/)).toBeInTheDocument();
    fireEvent.click(first);
    fireEvent.click(within(planning).getByRole('checkbox', { name: /Local-only room confirmed/ }));
    fireEvent.click(within(planning).getByRole('checkbox', { name: /Silence desktop alerts/ }));
    expect(within(planning).getByText('Ready to unmute')).toBeInTheDocument();
    expect(planning.querySelector('.vrplan-front-glass')?.className).toContain('is-prism-border');

    // Instant recall module: ES default, FR toggle shows its terms.
    fireEvent.click(within(rail).getByRole('tab', { name: /Instant recall/ }));
    expect(within(planning).getByText('consentimiento informado')).toBeInTheDocument();
    fireEvent.click(within(planning).getByRole('tab', { name: 'FR' }));
    expect(within(planning).getByText('consentement éclairé')).toBeInTheDocument();
    expect(within(planning).getByText('fibrillation auriculaire')).toBeInTheDocument();

    // Pre-call register cue module: local vault lock toggle.
    fireEvent.click(within(rail).getByRole('tab', { name: /Pre-call register cue/ }));
    expect(within(planning).getByText(/Hold a calm two-second pause/)).toBeInTheDocument();
    const vault = within(planning).getByRole('button', { name: /Local vault only/ });
    expect(vault).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(vault);
    expect(vault).toHaveAttribute('aria-pressed', 'false');
    expect(within(planning).getByText('Clears on close')).toBeInTheDocument();
  });

  it('mounts FaqStoryStack with seven promises, story ticks, chips, and next/back progression', () => {
    renderHome();
    const faq = document.getElementById('faq')!;
    expect(faq).not.toBeNull();
    expect(within(faq).getByRole('heading', { level: 2, name: /a few things,\s*made clear/i })).toBeInTheDocument();
    expect(within(faq).getByText('Questions · 7 answers')).toBeInTheDocument();
    expect(within(faq).queryByText(/05 \/ FAQ/)).not.toBeInTheDocument();

    // Seven story ticks; the first question starts open with its chip + proof.
    const ticks = within(faq).getByRole('tablist', { name: 'Jump to question' });
    expect(within(ticks).getAllByRole('tab')).toHaveLength(7);
    expect(within(ticks).getByRole('tab', { name: /Question 01/ })).toHaveAttribute('aria-selected', 'true');
    expect(within(faq).getByText('Promise I · Silence')).toBeInTheDocument();
    expect(within(faq).getByText('0 bytes audio')).toBeInTheDocument();
    expect(within(faq).getByText(/Zero audio capture/)).toBeInTheDocument();

    // Opening question 3 swaps the chapter and chip; question 1 collapses.
    fireEvent.click(within(faq).getByRole('button', { name: /How does VoxRelay protect patient confidentiality/ }));
    expect(within(faq).getByText('Promise III · Discretion')).toBeInTheDocument();
    expect(within(faq).getByText('quiet close ritual')).toBeInTheDocument();
    expect(within(faq).queryByText('Promise I · Silence')).not.toBeInTheDocument();
    expect(faq.querySelector('[data-faq-id="q3"]')?.className).toContain('is-open');

    // Next progression walks the story forward.
    fireEvent.click(within(faq).getByRole('button', { name: 'Next · 04 →' }));
    expect(within(faq).getByText('Promise IV · Scale')).toBeInTheDocument();

    // Tick jump lands on the last promise; Back returns to 01.
    fireEvent.click(within(ticks).getByRole('tab', { name: /Question 07/ }));
    expect(within(faq).getByText('Promise VII · Scripts')).toBeInTheDocument();
    expect(within(faq).getByText('bidirectional RTL')).toBeInTheDocument();
    expect(within(ticks).getByRole('tab', { name: /Question 07/ })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(within(faq).getByRole('button', { name: 'Back to 01 ↺' }));
    expect(within(faq).getByText('Promise I · Silence')).toBeInTheDocument();

    // Toggling the open question closes it.
    const first = within(faq).getByRole('button', { name: /Does VoxRelay record or transcribe/ });
    expect(first).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(first);
    expect(first).toHaveAttribute('aria-expanded', 'false');
    expect(within(faq).queryByText('Promise I · Silence')).not.toBeInTheDocument();
  });

  it('mounts HeidiCapabilityDrum and monumental horizon footer wordmark', () => {
    renderHome();
    const drum = document.getElementById('capabilities')!;
    expect(drum).not.toBeNull();
    expect(within(drum).getAllByRole('option')).toHaveLength(5);

    const legal = within(drum).getByRole('option', { name: 'Courtroom & legal prep' });
    fireEvent.click(legal);
    expect(legal).toHaveAttribute('aria-selected', 'true');

    expect(document.querySelector('[data-vr-footer-mark="true"] .vr-horizon-mark__word')?.textContent).toBe('VoxRelay');
  });

  it('does not mount the practice-notes shelf on the landing page', () => {
    renderHome();
    // The essays now live on the dedicated /notes route; the landing flows
    // from the capture stage straight through to the footer.
    expect(document.getElementById('field-notes')).toBeNull();
    expect(document.querySelector('.notes-grid')).toBeNull();
    expect(document.querySelectorAll('.purpose-no__row')).toHaveLength(5);
  });

  it('mounts BriefingsSanctuary with chapter tabs, glossary pins, distilled notes, quiet close, and schedule', () => {
    renderHome();
    const briefings = document.getElementById('briefings')!;
    expect(briefings).not.toBeNull();
    expect(within(briefings).getByRole('heading', { level: 2, name: /from first thought\s*to quiet close/i })).toBeInTheDocument();

    const dock = within(briefings).getByRole('tablist', { name: 'Briefing chapters' });
    for (const name of ['Glossaries', 'Quick notes', 'Quiet close', 'Quiet schedule']) {
      expect(within(dock).getByRole('tab', { name })).toBeInTheDocument();
    }
    // Quiet close is the default chapter (hero focus).
    expect(within(dock).getByRole('tab', { name: 'Quiet close' })).toHaveAttribute('aria-selected', 'true');
    expect(within(briefings).getByText('Post-call quiet close')).toBeInTheDocument();
    expect(within(briefings).getByRole('button', { name: /Run quiet close ritual/i })).toBeInTheDocument();

    // Glossaries: filter + pin toggle.
    fireEvent.click(within(dock).getByRole('tab', { name: 'Glossaries' }));
    fireEvent.change(within(briefings).getByLabelText('Filter glossary terms'), { target: { value: 'consent' } });
    expect(within(briefings).getByText('consentimiento informado')).toBeInTheDocument();
    fireEvent.change(within(briefings).getByLabelText('Filter glossary terms'), { target: { value: '' } });
    const pin = within(briefings).getAllByRole('button', { name: 'Pin' })[0];
    fireEvent.click(pin);
    expect(within(briefings).getAllByRole('button', { name: 'Pinned' }).length).toBeGreaterThanOrEqual(1);

    // Quick notes: prism pill surfaces the vault equivalent.
    fireEvent.click(within(dock).getByRole('tab', { name: 'Quick notes' }));
    expect(within(briefings).getByText('Structured bilingual call cues')).toBeInTheDocument();
    fireEvent.click(within(briefings).getByRole('button', { name: 'blood pressure' }));
    expect(within(briefings).getByText('presión arterial basal')).toBeInTheDocument();

    // Quiet schedule: extend the vocal pause.
    fireEvent.click(within(dock).getByRole('tab', { name: 'Quiet schedule' }));
    expect(within(briefings).getByText('20-minute quiet recovery pause')).toBeInTheDocument();
    fireEvent.click(within(briefings).getByRole('button', { name: /Extend vocal pause/i }));
    expect(within(briefings).getByText('30-minute quiet recovery pause')).toBeInTheDocument();
  });

  it('mounts MotionShowcase with 3 bokeh stages and interactive terms/highlight controls inside #desk-index', () => {
    // This file stubs matchMedia to reduced-motion globally; run this one in
    // motion mode so the interactive (non-resting) states are exercised.
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    try {
      renderHome();
      const desk = document.getElementById('desk-index')!;
      expect(desk).not.toBeNull();
      expect(within(desk).queryByRole('searchbox')).toBeNull();
      expect(within(desk).queryByRole('tablist')).toBeNull();
      // No legacy 4-card bento surfaces remain.
      expect(within(desk).queryByText('Pinned, not buried')).toBeNull();
      expect(within(desk).queryByText('Clean paper, no chrome')).not.toBeNull();
      // Three stages, each with its own Play/Pause control.
      expect(within(desk).getAllByRole('button', { name: /pause stage [123]/i })).toHaveLength(3);
      // Stage 2: linked terms reveal the glossary card docked below the brief.
      fireEvent.click(within(desk).getByRole('button', { name: 'informed consent' }));
      expect(within(desk).getByText('consentimiento informado')).toBeInTheDocument();
      fireEvent.click(within(desk).getByRole('button', { name: '+ Pin term' }));
      expect(within(desk).getByRole('button', { name: '✓ Pinned' })).toBeInTheDocument();
      fireEvent.click(within(desk).getByRole('button', { name: 'without prejudice' }));
      expect(within(desk).getByText('sous toutes réserves')).toBeInTheDocument();
      // Stage 3: Save cue reveals the saved state in the footer bar.
      fireEvent.click(within(desk).getByRole('button', { name: '+ Save cue' }));
      expect(within(desk).getByText('✓ Saved to desk cues')).toBeInTheDocument();
      // Stage 1: the checklist ticks off.
      const checklist = within(desk).getByRole('button', { name: /Confirm headset microphone level/ });
      fireEvent.click(checklist);
      expect(checklist).toHaveClass('ms-task-row--done');
    } finally {
      vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    }
  });

  it('enhances #showcase with accessible titles and the SVG motion layer', () => {
    renderHome();
    // Motion showcase replaces the legacy desk tabs in #desk-index
    const desk = document.getElementById('desk-index')!;
    expect(desk).not.toBeNull();
    expect(within(desk).queryByRole('tablist')).toBeNull();
    for (const title of ['Notes that keep up with the brief', 'Terms that point back', 'Clean paper, no chrome']) {
      expect(within(desk).getByRole('heading', { name: title })).toBeInTheDocument();
    }

    const showcase = document.getElementById('showcase')!;
    expect(within(showcase).getByRole('heading', { level: 2, name: /everything before the call,\s*in one quiet place\./i })).toBeInTheDocument();
    const stageTabs = within(showcase).getByRole('tablist', { name: 'Workspace modules' });
    expect(within(stageTabs).getAllByRole('tab')).toHaveLength(4);
    expect(showcase.querySelectorAll('.workspace-panel')).toHaveLength(0);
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

    // Desk Index (live search) leads, then the Bento cards row.
    const liveSearch = motionRoot.querySelector('#motion-live-search')!;
    const bento = motionRoot.querySelector('#motion-bento')!;
    expect(liveSearch.compareDocumentPosition(bento) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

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

    // Micro-typography lock-in: tabular status counter leads the status line,
    // and the controls dock keeps its single-glass / gliding-dash system in CSS.
    // (Preset is now Clinical Briefs, whose cards also number five.)
    const count = motionRoot.querySelector('.vxms-search__status-count');
    expect(count?.textContent).toBe('05');
    expect(motionRoot.querySelector('.vxms-search__status')?.textContent).toContain('entries · Local recall');
    const deskCss = readFileSync(join(process.cwd(), 'src/components/motion-showcase-sections.css'), 'utf-8');
    // Loaded-font stacks (no unloaded JetBrains/Inter references inside the cinema)
    expect(deskCss).toContain("--vxms-sans: 'DM Sans', 'Inter Tight'");
    expect(deskCss).toContain("--vxms-mono: 'IBM Plex Mono'");
    // Single glass track: inactive pills are borderless/transparent
    expect(deskCss).toContain('.vxms-search__ftag {');
    expect(deskCss).toMatch(/\.vxms-search__ftag \{[^}]*background: transparent;/);
    expect(deskCss).toMatch(/\.vxms-search__ftag \{[^}]*border: 1px solid transparent;/);
    expect(deskCss).toMatch(/\.vxms-search__ftag\.is-active \{[^}]*background: #ffffff;/);
    // Search pill height-matches the filter track (37px)
    expect(deskCss).toMatch(/\.vxms-search__input-wrap \{[^}]*height: 37px;/);
    // Tabular counter + quiet label hierarchy
    expect(deskCss).toMatch(/\.vxms-search__status \{[^}]*font-variant-numeric: tabular-nums;/);
    expect(deskCss).toMatch(/\.vxms-search__status-count \{[^}]*color: rgba\(255, 255, 255, 0\.96\);/);
    // Active mode dash glides (scaleX) instead of snapping via border-color
    expect(deskCss).toContain('.vxms-search__mode::after {');
    expect(deskCss).toMatch(/\.vxms-search__mode\.is-active::after \{[^}]*transform: scaleX\(1\);/);
    expect(deskCss).not.toContain('border-bottom-color: #ffffff');
    // Straight bottom edge into the white Bento canvas (no closing curve)
    expect(deskCss).not.toContain('.vxms-search::after');
    expect(deskCss).not.toMatch(/border-radius: 50% 50% 0 0 \/ 100% 100% 0 0;/);
  });
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('planning liquid glass surfaces', () => {
  it('pins the prismatic glass rail, bokeh viewport, and floating cards', () => {
    const css = readFileSync(join(process.cwd(), 'src/components/planning-stage.css'), 'utf-8');
    expect(css).toContain('grid-template-columns: 0.92fr 1.18fr;');
    expect(css).toContain('gap: 44px;');
    expect(css).toContain('.vrplan-rail-card.is-active');
    expect(css).toContain('linear-gradient(125deg, #6ec6ff, #b892ff, #ff8e72, #f7c86a, #6ec6ff) border-box');
    expect(css).toContain('.vrplan-bokeh-bg');
    expect(css).toContain('filter: blur(18px) saturate(118%) brightness(1.03);');
    expect(css).toContain('.vrplan-sheen.is-firing');
    expect(css).toContain('.vrplan-front-glass.is-prism-border');
    expect(css).toContain("font-family: 'Plus Jakarta Sans'");
    expect(css).toContain("font-family: 'Newsreader', Georgia, serif");
    expect(css).not.toContain('font-style: italic');
    expect(css).not.toContain('text-transform: uppercase');
    expect(css).not.toContain('JetBrains Mono');
    const tsx = readFileSync(join(process.cwd(), 'src/components/PlanningStage.tsx'), 'utf-8');
    expect(tsx).toContain('id="planning"');
    expect(tsx).toContain("from '../assets/workspace-stage/bokeh.webp'");
    expect(tsx).not.toContain('PlanningBento');
    expect(tsx).not.toContain('ep-scalloped-note');
  });
});
describe('faq editorial story stack surfaces', () => {
  it('pins the seamless full-bleed vessel, bokeh veil, vellum cards, and prismatic open state', () => {
    const css = readFileSync(join(process.cwd(), 'src/components/faq-story-stack.css'), 'utf-8');
    // Full-bleed geometry: no outer card corners, hairline top/bottom only.
    expect(css).toContain('width: 100%;');
    expect(css).toContain('padding: 56px 32px 68px;');
    expect(css).toContain('border-radius: 0;');
    expect(css).toContain('border-top: 1px solid rgba(21, 20, 19, 0.065);');
    expect(css).toContain('border-bottom: 1px solid rgba(21, 20, 19, 0.065);');
    expect(css).toContain('max-width: 1280px;');
    expect(css).toContain('padding: 36px 14px 44px;');
    // Sunlit bokeh under the feathered alabaster veil.
    expect(css).toContain('filter: blur(30px) saturate(108%) brightness(1.08);');
    expect(css).toContain('opacity: 0.42;');
    expect(css).toContain('rgba(250, 248, 243, 0.46) 14%');
    expect(css).toContain('rgba(247, 243, 236, 0.42) 52%');
    expect(css).toContain('#faf8f3 100%');
    // Vellum cards + optical zoom open state with prismatic border and rail.
    expect(css).toContain('background: rgba(255, 253, 249, 0.78);');
    expect(css).toContain('.vrfaq-stack.has-open .vrfaq-card:not(.is-open)');
    expect(css).toContain('opacity: 0.84;');
    expect(css).toContain('.vrfaq-card.is-open');
    expect(css).toContain('transform: scale(1.008);');
    expect(css).toContain('linear-gradient(125deg, #6ec6ff, #b892ff, #ff8e72, #f7c86a, #6ec6ff) border-box');
    expect(css).toContain('.vrfaq-card.is-open::after');
    // Story ticks: active tick widens with the prismatic gradient.
    expect(css).toContain('.vrfaq-tick.is-active');
    expect(css).toContain('width: 28px;');
    expect(css).toContain('linear-gradient(90deg, #6ec6ff, #b892ff, #ff8e72, #f7c86a)');
    // Typography discipline.
    expect(css).toContain("font-family: 'Plus Jakarta Sans'");
    expect(css).toContain("font-family: 'Newsreader', Georgia, serif");
    expect(css).not.toContain('font-style: italic');
    expect(css).not.toContain('text-transform: uppercase');
    expect(css).not.toContain('JetBrains Mono');
    expect(css).not.toContain('var(--vx-mono)');
    const tsx = readFileSync(join(process.cwd(), 'src/components/FaqStoryStack.tsx'), 'utf-8');
    expect(tsx).toContain('id="faq"');
    expect(tsx).toContain("from '../assets/workspace-stage/bokeh.webp'");
    expect(tsx).not.toContain('05 / FAQ');
    expect(tsx).not.toContain('Promise VIII');
  });
});

describe('card footers never inherit the horizon site-footer treatment', () => {
  it('keeps the horizon background on footer.paperx only, never a bare footer', () => {
    const css = readFileSync(join(process.cwd(), 'src/components/public-mymind.css'), 'utf-8');
    // The midnight horizon rule must be scoped to the site footer element only.
    expect(css).not.toMatch(/#landing-redesign-root\.vox-landing-redesign footer\s*\{/);
    expect(css).toMatch(/#landing-redesign-root\.vox-landing-redesign footer\.paperx\s*\{/);
    // The horizon photograph still belongs to the site footer itself.
    expect(css).toContain("url('/images/horizon-hills.webp')");
  });
});
describe('unified section background material (03 / Inside the workspace)', () => {
  it('paints every section wrapper with the #showcase reference material', () => {
    const files: Record<string, string> = {
      'heidi-drum.css': '.hd-stage',
      'motion-showcase.css': '.ms-root',
      'motion-showcase-sections.css': '.vxms-root',
    };
    for (const [file, selector] of Object.entries(files)) {
      const css = readFileSync(join(process.cwd(), `src/components/${file}`), 'utf-8');
      const block = css.slice(css.indexOf(`${selector} {`));
      expect(block.slice(0, block.indexOf('}') + 1), `${selector} in ${file}`).toContain('background: #FAF9F6;');
    }
    // The quiet editorial stages paint their own paper.
    for (const [file, selector] of Object.entries({ 'planning-stage.css': '.vrplan-root', 'catch-a-name.css': '.cn-capture' })) {
      const css = readFileSync(join(process.cwd(), `src/components/${file}`), 'utf-8');
      const block = css.slice(css.indexOf(`${selector} {`));
      expect(block.slice(0, block.indexOf('}') + 1), `${selector} in ${file}`).toContain(
        file === 'planning-stage.css' ? 'background: var(--vrplan-paper);' : 'background: #FAF8F3;',
      );
    }
    // Planning carries its own sunlit paper variable (#F7F4EE).
    const planning = readFileSync(join(process.cwd(), 'src/components/planning-stage.css'), 'utf-8');
    expect(planning).toContain('--vrplan-paper: #f7f4ee;');
    const briefings = readFileSync(join(process.cwd(), 'src/components/briefings-sanctuary.css'), 'utf-8');
    expect(briefings).toContain('background: #F4F2EE;');
    expect(briefings).toContain('--bs-paper: #FAF8F3;');
    expect(briefings).toContain('@keyframes vrbsPrismShift');
    const capture = readFileSync(join(process.cwd(), 'src/components/catch-a-name.css'), 'utf-8');
    for (const mood of ['#fcf3d6', '#eceffa', '#fae9dd', '#e4f0e7']) {
      expect(capture).toContain(mood);
    }
    expect(capture).toContain('.cn-hl-word');
    expect(capture).toContain('--cn-hl-gold: #fae682;');
    expect(capture).toContain('--cn-hl-blush: #f6d5c7;');
  });
});

describe('static landing sections share the reference material', () => {
  it('paints #purpose with solid paper; #faq is owned by the story-stack stage; #clear is one sheet surface', () => {
    const css = readFileSync(join(process.cwd(), 'src/components/public-mymind.css'), 'utf-8');
    const purposeBlock = css.slice(css.indexOf('#landing-redesign-root.vox-landing-redesign #purpose {'));
    expect(purposeBlock.slice(0, purposeBlock.indexOf('}') + 1)).toContain('background: #FAF9F6;');
    // The old dome-arch FAQ styles are gone; FaqStoryStack owns #faq now.
    expect(css).not.toContain('#landing-redesign-root.vox-landing-redesign #faq {');
    expect(css).not.toContain('vr-arc-breathe');
    expect(css).not.toContain('rgba(242, 238, 230, 0.72)');
    // Boundaries (#clear) is one sheet surface: no inner panel card, and
    // Public.tsx must not paint the solid paper over it inline.
    expect(css).not.toMatch(/#clear \{[^}]*background: #FAF9F6/);
    const html = readFileSync(join(process.cwd(), 'src/pages/landing-redesign-body.html'), 'utf-8');
    expect(html).toContain('#clear{background-color:#EEECE6;');
    expect(html).toContain('#clear .bounds{position:relative;border-radius:0;padding:0 52px 54px;background:transparent;border:none;box-shadow:none');
    expect(html).not.toContain('#clear .bounds{position:relative;overflow:hidden');
    const tsx = readFileSync(join(process.cwd(), 'src/pages/Public.tsx'), 'utf-8');
    expect(tsx).not.toContain("'#purpose, #showcase, #clear, #faq, .paper'");
    expect(tsx).not.toContain("'#clear .bounds'");
  });
  it('paints .paper sections with solid #FAF9F6 paper, not #f4f1ea tan', () => {
    const html = readFileSync(join(process.cwd(), 'src/pages/landing-redesign-body.html'), 'utf-8');
    expect(html).not.toContain('.vox-landing-redesign .paper{background:#f4f1ea}');
    expect(html).toContain('--paper:#FAF9F6;');
  });
});

describe('lucid glass material system (floating layers only)', () => {
  it('defines light and tinted glass tokens', () => {
    const css = readFileSync(join(process.cwd(), 'src/components/lucid-glass.css'), 'utf-8');
    expect(css).toContain('--glass-light-bg: rgba(255, 255, 255, 0.58);');
    expect(css).toContain('--glass-light-blur: blur(22px) saturate(185%);');
    expect(css).toContain('--glass-light-border: 1px solid rgba(255, 255, 255, 0.72);');
    expect(css).toContain('--glass-tint-bg: rgba(255, 255, 255, 0.16);');
    expect(css).toContain('--glass-tint-blur: blur(20px) saturate(170%);');
    expect(css).toContain('--glass-tint-border: 1px solid rgba(255, 255, 255, 0.34);');
    const main = readFileSync(join(process.cwd(), 'src/main.tsx'), 'utf-8');
    expect(main).toContain("import './components/lucid-glass.css';");
  });

  it('applies glass only to floating / overlapping layers', () => {
    const html = readFileSync(join(process.cwd(), 'src/pages/landing-redesign-body.html'), 'utf-8');
    // Nav pill is glass; paper stays solid. (The hero brief card is a plain
    // overlapping sheet, not glass; the old prep-win windows are removed.)
    expect(html).toContain('background:var(--glass-light-bg)');
    expect(html).not.toContain('prep-win--front data-theme');
    // The twilight hero is a portal slot; its glass CTAs live in hero-dawn.css.
    expect(html).toContain('data-vr-hero-slot="true"');
    expect(html).not.toContain('chip-inline chip-rose');
    const heroCss = readFileSync(join(process.cwd(), 'src/components/hero-dawn.css'), 'utf-8');
    expect(heroCss).toContain('.twilight-hero');
    expect(heroCss).toContain('backdrop-filter: blur(26px)');
    expect(html).toContain('rgba(244,181,141,.55)');
    const mymind = readFileSync(join(process.cwd(), 'src/components/public-mymind.css'), 'utf-8');
    expect(mymind).toContain('#landing-redesign-root.vox-landing-redesign .vr-inline-chip');
    expect(mymind).toContain('#landing-redesign-root.vox-landing-redesign .final .btn.lt:hover');
    const motion = readFileSync(join(process.cwd(), 'src/components/motion-showcase-sections.css'), 'utf-8');
    expect(motion).toContain('.vxms-search__input-wrap');
    // Active filter pill stays crisp white.
    expect(motion).toContain('.vxms-search__ftag.is-active');
    expect(motion.slice(motion.indexOf('.vxms-search__ftag.is-active'))).toContain('background: #ffffff;');
  });
});

describe('quiet editorial workspace spec alignment', () => {
  it('keeps Planning and Briefings after #purpose and before #showcase', () => {
    renderHome();
    const purpose = document.getElementById('purpose')!;
    const planning = document.getElementById('planning')!;
    const briefings = document.getElementById('briefings')!;
    const showcase = document.getElementById('showcase')!;
    expect(planning).not.toBeNull();
    expect(briefings).not.toBeNull();
    expect(Boolean(purpose.compareDocumentPosition(planning) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(Boolean(planning.compareDocumentPosition(briefings) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(Boolean(briefings.compareDocumentPosition(showcase) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  });

  it('switches the instant-recall glossary across ES, FR, and AR with RTL for Arabic', () => {
    renderHome();
    const planning = document.getElementById('planning')!;
    fireEvent.click(within(planning).getByRole('tab', { name: /Instant recall/ }));
    expect(within(planning).getByText('consentimiento informado')).toBeInTheDocument();
    fireEvent.click(within(planning).getByRole('tab', { name: 'FR' }));
    expect(within(planning).getByText('consentement éclairé')).toBeInTheDocument();
    fireEvent.click(within(planning).getByRole('tab', { name: 'AR' }));
    const ar = within(planning).getByText('الموافقة المستنيرة') as HTMLElement;
    expect(ar).toBeInTheDocument();
    expect(ar).toHaveAttribute('dir', 'rtl');
  });

  it('paints the planning liquid-glass stage and briefings stage on warm paper', () => {
    const planning = readFileSync(join(process.cwd(), 'src/components/planning-stage.css'), 'utf-8');
    expect(planning.slice(planning.indexOf('.vrplan-root {'))).toContain('--vrplan-paper: #f7f4ee;');
    // Plus Jakarta Sans body, upright Newsreader headings, sentence-case labels only.
    expect(planning).toContain("font-family: 'Plus Jakarta Sans'");
    expect(planning).toContain("font-family: 'Newsreader', Georgia, serif");
    expect(planning).not.toContain('text-transform: uppercase');
    const briefings = readFileSync(join(process.cwd(), 'src/components/briefings-sanctuary.css'), 'utf-8');
    expect(briefings.slice(briefings.indexOf('.vrbs-sanctuary {'))).toContain('background: #F4F2EE;');
    expect(briefings).toContain('--bs-paper: #FAF8F3;');
    // Plus Jakarta Sans + upright Newsreader only — sentence-case labels, no mono caps.
    expect(briefings).toContain("font-family: 'Plus Jakarta Sans'");
    expect(briefings).toContain("font-family: 'Newsreader', Georgia, serif");
    expect(briefings).not.toContain('JetBrains Mono');
    expect(briefings).not.toContain('text-transform: uppercase');
    const stageTsx = readFileSync(join(process.cwd(), 'src/components/BriefingsSanctuary.tsx'), 'utf-8');
    expect(stageTsx).not.toContain('eb-vu-needle');
    expect(stageTsx).toContain('vrbs-watercolor-art');
  });
});

describe('twilight hero (HeroDawn)', () => {
  it('renders the Twilight Studio headline, kicker, CTAs and free line', () => {
    renderHome();
    const hero = document.querySelector<HTMLElement>('.twilight-hero')!;
    expect(hero).not.toBeNull();
    expect(within(hero).getByRole('heading', { level: 1, name: /composed before ?the first word\./i })).toBeInTheDocument();
    expect(within(hero).getByText('Infrastructure for human interpreters')).toBeInTheDocument();
    expect(within(hero).getByText(/every term, brief, and sound check settled in quiet/i)).toBeInTheDocument();
    const primary = within(hero).getByRole('link', { name: /^create your workspace/i });
    expect(primary).toHaveAttribute('href', '/login?mode=signup&returnTo=/app');
    const secondary = within(hero).getByRole('link', { name: /^request organization access/i });
    expect(secondary).toHaveAttribute('href', '/contact?audience=organization');
    expect(within(hero).getByText('Free for interpreters. Human-led. No calls, no recordings.')).toBeInTheDocument();
  });

  it('renders the Twilight photograph and the four-stage illumination dock', () => {
    renderHome();
    const hero = document.querySelector<HTMLElement>('.twilight-hero')!;
    const photo = hero.querySelector<HTMLImageElement>('.hero-bg-layer img')!;
    expect(photo.getAttribute('src')).toBe('/images/hero/twilight-studio.webp');
    expect(photo.getAttribute('fetchpriority')).toBe('high');
    expect(hero.querySelector('.hero-dark-veil')).not.toBeNull();
    expect(hero.querySelector('.hero-light-bloom')).not.toBeNull();

    const dock = hero.querySelector<HTMLElement>('.glass-dock')!;
    const items = [...dock.querySelectorAll<HTMLButtonElement>('.check-pill')];
    expect(items.map((btn) => btn.textContent?.trim())).toEqual(['Terms', 'Brief', 'Microphone', 'Hours']);
    const sessions = [...dock.querySelectorAll<HTMLButtonElement>('.session-chip')];
    expect(sessions.map((btn) => btn.textContent?.trim())).toEqual([
      'Cardiology intake · 2:00',
      'Asylum hearing · 4:15',
      'Board briefing · 9:30',
    ]);
    // The test environment stubs prefers-reduced-motion, so the dock starts
    // settled at 4/4 full light (the reference's reduced-motion behaviour).
    expect(items.every((btn) => btn.getAttribute('aria-pressed') === 'true')).toBe(true);
    expect(hero.getAttribute('data-light-level')).toBe('4');
    expect(hero.querySelector('.dock-status')?.textContent).toBe("You're ready.");
    expect(hero.querySelector('.dock-light-meter')?.textContent).toContain('Full light · Ready');
    expect(hero.querySelector('.auto-toggle-btn')?.textContent).toBe('Auto: Off');

    // Switching session resets the light to pre-dawn quiet (0/4).
    fireEvent.click(sessions[1]);
    expect(sessions[1].getAttribute('aria-pressed')).toBe('true');
    expect(hero.getAttribute('data-light-level')).toBe('0');
    expect(hero.querySelector('.dock-status')?.textContent).toBe('Preparing session…');
    expect(hero.querySelector('.dock-light-meter')?.textContent).toContain('Pre-dawn quiet');

    // Toggling a check pill drives the light level immediately.
    fireEvent.click(items[0]);
    expect(items[0].getAttribute('aria-pressed')).toBe('true');
    expect(hero.getAttribute('data-light-level')).toBe('1');
    expect(hero.querySelector('.dock-status')?.textContent).toBe('1 of 4 settled.');

    fireEvent.click(items[0]);
    expect(hero.getAttribute('data-light-level')).toBe('0');
    expect(hero.querySelector('.dock-status')?.textContent).toBe('Preparing session…');
  });

  it('has no desk-stage hero: the old two-sheet layout is gone', () => {
    renderHome();
    expect(document.querySelector('#heroDeskStage')).toBeNull();
    expect(document.querySelectorAll('.hs-brief-card')).toHaveLength(0);
    expect(document.querySelectorAll('.hs-domain-btn')).toHaveLength(0);
    expect(document.querySelector('.stage .win')).toBeNull();
  });
});

describe('section 01 removed', () => {
  it('renders no #interpreters section and exactly one twilight hero', () => {
    renderHome();
    expect(document.getElementById('interpreters')).toBeNull();
    expect(document.querySelectorAll('.twilight-hero')).toHaveLength(1);
  });
});
