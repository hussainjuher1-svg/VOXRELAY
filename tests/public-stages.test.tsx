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

  it('mounts PlanningBento with a honey calendar, clay checklist, lavender glossary, and sage vault toggle', async () => {
    renderHome();
    const planning = document.getElementById('planning')!;
    expect(planning).not.toBeNull();
    expect(within(planning).getByRole('heading', { level: 2, name: /preparation that doesn.t\s*feel like work/i })).toBeInTheDocument();

    // Honey calendar: five day tabs, Tuesday pre-selected with its session.
    const week = within(planning).getByRole('tablist', { name: 'Select day' });
    expect(within(week).getAllByRole('tab')).toHaveLength(5);
    expect(within(week).getByRole('tab', { name: /Tue\s*24/ })).toHaveAttribute('aria-selected', 'true');
    expect(within(planning).getByText('St. Jude Cardiology intake')).toBeInTheDocument();
    fireEvent.click(within(week).getByRole('tab', { name: /Wed\s*25/ }));
    // Day preview crossfades over 150ms before the new session lands.
    expect(await within(planning).findByText('Oncology follow-up consult')).toBeInTheDocument();

    // Clay checklist: first two rows start settled; toggling works.
    const first = within(planning).getByRole('button', { name: /Headset microphone level/ });
    expect(first).toHaveAttribute('aria-pressed', 'true');
    expect(first.className).toContain('ep-check-row--done');
    fireEvent.click(first);
    expect(first).toHaveAttribute('aria-pressed', 'false');
    expect(within(planning).getByText(/1 of 4 ready/)).toBeInTheDocument();
    const third = within(planning).getByRole('button', { name: /Local-only room confirmed/ });
    fireEvent.click(third);
    expect(third).toHaveAttribute('aria-pressed', 'true');

    // Lavender glossary: ES default, FR toggle shows its terms.
    expect(within(planning).getByText('consentimiento informado')).toBeInTheDocument();
    fireEvent.click(within(planning).getByRole('tab', { name: 'FR' }));
    expect(within(planning).getByText('consentement éclairé')).toBeInTheDocument();
    expect(within(planning).getByText('sous toutes réserves')).toBeInTheDocument();

    // Sage reminders vault toggle.
    const vault = within(planning).getByRole('button', { name: /Local vault only/ });
    expect(vault).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(vault);
    expect(vault).toHaveAttribute('aria-pressed', 'false');
    expect(within(planning).getByRole('button', { name: /Reminders paused/ })).toBeInTheDocument();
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

  it('does not mount the practice-notes shelf on the landing page', () => {
    renderHome();
    // The essays now live on the dedicated /notes route; the landing flows
    // from the capture stage straight through to the footer.
    expect(document.getElementById('field-notes')).toBeNull();
    expect(document.querySelector('.notes-grid')).toBeNull();
    expect(document.querySelectorAll('.purpose-no__row')).toHaveLength(5);
  });

  it('mounts BriefingsStage with a mode dock, glossary pins, notes cues, VU check, and schedule', () => {
    renderHome();
    const briefings = document.getElementById('briefings')!;
    expect(briefings).not.toBeNull();
    expect(within(briefings).getByRole('heading', { level: 2, name: /from first thought\s*to quiet close/i })).toBeInTheDocument();

    const dock = within(briefings).getByRole('tablist', { name: 'Briefing workspace views' });
    for (const name of ['Glossaries', 'Quick notes', 'Mic check', 'Quiet schedule']) {
      expect(within(dock).getByRole('tab', { name })).toBeInTheDocument();
    }
    expect(within(dock).getByRole('tab', { name: 'Glossaries' })).toHaveAttribute('aria-selected', 'true');
    expect(briefings.querySelector('img.eb-art-figure')).toHaveAttribute('src', '/images/briefings-ink.jpg');

    // Glossaries: filter + pin toggle.
    fireEvent.change(within(briefings).getByLabelText('Filter glossary'), { target: { value: 'consent' } });
    expect(within(briefings).getByText('consentimiento informado')).toBeInTheDocument();
    fireEvent.change(within(briefings).getByLabelText('Filter glossary'), { target: { value: '' } });
    const pin = within(briefings).getAllByRole('button', { name: 'Pin' })[0];
    fireEvent.click(pin);
    expect(within(briefings).getAllByRole('button', { name: 'Pinned' }).length).toBeGreaterThanOrEqual(1);

    // Quick notes: cue chip appends and the live word count grows.
    fireEvent.click(within(dock).getByRole('tab', { name: 'Quick notes' }));
    fireEvent.click(within(briefings).getByRole('button', { name: '+ Dosage pause' }));
    const pad = within(briefings).getByLabelText('Local scratchpad') as HTMLTextAreaElement;
    expect(pad.value).toContain('Pause 2s before medication dosage.');
    expect(within(briefings).getByText(/words · 0 bytes uploaded/)).toBeInTheDocument();

    // Mic check: analog VU needle gauge only — no equalizer bars.
    fireEvent.click(within(dock).getByRole('tab', { name: 'Mic check' }));
    expect(within(briefings).getByRole('button', { name: 'Run 2s check' })).toBeInTheDocument();
    expect(briefings.querySelector('.eb-vu-needle')).not.toBeNull();
    expect(briefings.querySelectorAll('.eb-eq-bar')).toHaveLength(0);
    fireEvent.click(within(briefings).getByRole('button', { name: 'Run 2s check' }));
    expect(within(briefings).getByText(/Calibrated · -16 dB optimal/)).toBeInTheDocument();

    // Quiet schedule: expandable rows and UTC/local switch.
    fireEvent.click(within(dock).getByRole('tab', { name: 'Quiet schedule' }));
    const row = within(briefings).getByText('St. Jude Cardiology intake').closest('.eb-sched-row')!;
    fireEvent.click(row);
    expect(row).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(within(briefings).getByRole('button', { name: /Switch to local time/ }));
    expect(within(briefings).getByText(/20:00/)).toBeInTheDocument();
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
    // Closing bottom arc merging into the white Bento canvas
    expect(deskCss).toMatch(/\.vxms-search::after \{[^}]*border-radius: 50% 50% 0 0 \/ 100% 100% 0 0;/);
    expect(deskCss).toMatch(/\.vxms-search::after \{[^}]*background: #ffffff;/);
  });
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('planning bento pastel tile surfaces', () => {
  it('pins a distinct pastel gradient for each of the four tiles', () => {
    const css = readFileSync(join(process.cwd(), 'src/components/planning-bento.css'), 'utf-8');
    expect(css).toContain('.ep-tile--honey {');
    expect(css).toContain('linear-gradient(155deg, #fcf3d9 0%, #f5e2a8 54%, #eed386 100%)');
    expect(css).toContain('linear-gradient(145deg, #f7e5d8 0%, #f0d2bf 100%)');
    expect(css).toContain('linear-gradient(150deg, #eeeffa 0%, #e1e3f6 100%)');
    expect(css).toContain('linear-gradient(135deg, #e2efe5 0%, #cfe3d5 100%)');
    // No dark coffee, brown, or obsidian card backgrounds anywhere.
    expect(css).not.toContain('horizon-hills');
    const tsx = readFileSync(join(process.cwd(), 'src/components/PlanningBento.tsx'), 'utf-8');
    expect(tsx).toContain('id="planning"');
    expect(tsx).not.toContain('background: #1');
  });
});
describe('card footers never inherit the horizon site-footer treatment', () => {
  it('keeps the horizon background on footer.paperx only, never a bare footer', () => {
    const css = readFileSync(join(process.cwd(), 'src/components/public-mymind.css'), 'utf-8');
    // The midnight horizon rule must be scoped to the site footer element only.
    expect(css).not.toMatch(/#landing-redesign-root\.vox-landing-redesign footer\s*\{/);
    expect(css).toMatch(/#landing-redesign-root\.vox-landing-redesign footer\.paperx\s*\{/);
    // The horizon photograph still belongs to the site footer itself.
    expect(css).toContain("url('/images/horizon-hills.jpg')");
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
    // The quiet editorial stages paint their own alabaster paper (#FAF8F3).
    for (const [file, selector] of Object.entries({ 'planning-bento.css': '.ep-planning', 'briefings-stage.css': '.eb-briefings', 'catch-a-name.css': '.cn-capture' })) {
      const css = readFileSync(join(process.cwd(), `src/components/${file}`), 'utf-8');
      const block = css.slice(css.indexOf(`${selector} {`));
      expect(block.slice(0, block.indexOf('}') + 1), `${selector} in ${file}`).toContain('background: #FAF8F3;');
    }
    // Tile colours stay as designed — only section backgrounds unify.
    const planning = readFileSync(join(process.cwd(), 'src/components/planning-bento.css'), 'utf-8');
    expect(planning).toContain('linear-gradient(155deg, #fcf3d9 0%, #f5e2a8 54%, #eed386 100%)');
    expect(planning).toContain('linear-gradient(145deg, #f7e5d8 0%, #f0d2bf 100%)');
    expect(planning).toContain('linear-gradient(150deg, #eeeffa 0%, #e1e3f6 100%)');
    expect(planning).toContain('linear-gradient(135deg, #e2efe5 0%, #cfe3d5 100%)');
    const briefings = readFileSync(join(process.cwd(), 'src/components/briefings-stage.css'), 'utf-8');
    expect(briefings).toContain('linear-gradient(145deg, #eef2fa 0%, #f5f1e9 100%)');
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
  it('paints #purpose and #faq with solid paper; #clear keeps its lucid canvas', () => {
    const css = readFileSync(join(process.cwd(), 'src/components/public-mymind.css'), 'utf-8');
    for (const selector of ['#purpose {', '#faq {']) {
      const block = css.slice(css.indexOf(`#landing-redesign-root.vox-landing-redesign ${selector}`));
      expect(block.slice(0, block.indexOf('}') + 1), selector).toContain('background: #FAF9F6;');
    }
    expect(css).not.toContain('rgba(242, 238, 230, 0.72)');
    // Boundaries (#clear) no longer takes the paper material: the lucid-glass
    // canvas lives in the landing base styles, and Public.tsx must not paint
    // the solid paper over it inline.
    expect(css).not.toMatch(/#clear \{[^}]*background: #FAF9F6/);
    const html = readFileSync(join(process.cwd(), 'src/pages/landing-redesign-body.html'), 'utf-8');
    expect(html).toContain('#clear{background-color:#EEECE6;');
    expect(html).toContain('backdrop-filter:blur(28px) saturate(150%)');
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
    expect(heroCss).toContain('.vx .btn {');
    expect(heroCss).toContain('backdrop-filter: blur(18px)');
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

  it('switches the lavender glossary across ES, FR, and AR with RTL for Arabic', () => {
    renderHome();
    const planning = document.getElementById('planning')!;
    expect(within(planning).getByText('consentimiento informado')).toBeInTheDocument();
    fireEvent.click(within(planning).getByRole('tab', { name: 'FR' }));
    expect(within(planning).getByText('consentement éclairé')).toBeInTheDocument();
    fireEvent.click(within(planning).getByRole('tab', { name: 'AR' }));
    const ar = within(planning).getByText('الموافقة المستنيرة') as HTMLElement;
    expect(ar).toBeInTheDocument();
    expect(ar).toHaveAttribute('dir', 'rtl');
  });

  it('paints the planning bento and briefings stage on alabaster paper', () => {
    const planning = readFileSync(join(process.cwd(), 'src/components/planning-bento.css'), 'utf-8');
    expect(planning.slice(planning.indexOf('.ep-planning {'))).toContain('background: #FAF8F3;');
    // Newsreader headings, DM Sans body, sentence-case labels only.
    expect(planning).toContain("--ep-serif: 'Newsreader', Georgia, serif;");
    expect(planning).toContain("--ep-sans: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;");
    expect(planning).not.toContain('text-transform: uppercase');
    const briefings = readFileSync(join(process.cwd(), 'src/components/briefings-stage.css'), 'utf-8');
    expect(briefings.slice(briefings.indexOf('.eb-briefings {'))).toContain('background: #FAF8F3;');
    expect(briefings).toContain("--eb-serif: 'Newsreader', Georgia, serif;");
    expect(briefings).toContain("--eb-sans: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;");
    expect(briefings).not.toContain('text-transform: uppercase');
    // Mic check is a precision analog VU needle gauge — no equalizer bars.
    expect(briefings).toContain('.eb-vu-needle');
    expect(briefings).not.toContain('.eb-eq-bar');
    const stageTsx = readFileSync(join(process.cwd(), 'src/components/BriefingsStage.tsx'), 'utf-8');
    expect(stageTsx).toContain('eb-vu-needle');
    expect(stageTsx).not.toContain('eb-eq-bar');
  });
});

describe('twilight hero (HeroDawn)', () => {
  it('renders the sunrise headline, rotating word, CTAs and free line', () => {
    renderHome();
    const hero = document.querySelector<HTMLElement>('.vx')!;
    expect(hero).not.toBeNull();
    expect(within(hero).getByRole('heading', { level: 1, name: /be ready before ?the first word/i })).toBeInTheDocument();
    expect(hero.querySelector('.sub .word')?.textContent).toBe('languages');
    expect(within(hero).getByText('Human-led. Never AI-replaced.')).toBeInTheDocument();
    expect(within(hero).getByText(/infrastructure for the humans between/i)).toBeInTheDocument();
    const primary = within(hero).getByRole('link', { name: /^create your workspace/i });
    expect(primary).toHaveAttribute('href', '/login?mode=signup&returnTo=/app');
    const secondary = within(hero).getByRole('link', { name: /^request organization access/i });
    expect(secondary).toHaveAttribute('href', '/contact?audience=organization');
    expect(within(hero).getByText('Free for interpreters. No calls. No recordings.')).toBeInTheDocument();
  });

  it('renders the dawn scene layers and the four-check readiness bar', () => {
    renderHome();
    const hero = document.querySelector<HTMLElement>('.vx')!;
    expect(hero.querySelectorAll('.l.day, .l.stars, .l.sun')).toHaveLength(3);
    expect(hero.querySelectorAll('img.rg')).toHaveLength(3);
    expect([...hero.querySelectorAll('img.rg')].map((img) => img.getAttribute('src'))).toEqual([
      '/images/hero-dawn/ridge-back.webp',
      '/images/hero-dawn/ridge-mid.webp',
      '/images/hero-dawn/ridge-front.webp',
    ]);
    expect(hero.querySelector('img.mist')?.getAttribute('src')).toBe('/images/hero-dawn/mist.webp');
    expect(hero.querySelector('img.rg[alt="An interpreter in headphones standing on a hill at first light"]')).not.toBeNull();

    const bar = hero.querySelector<HTMLElement>('.bar')!;
    const items = [...bar.querySelectorAll<HTMLButtonElement>('.it')];
    expect(items.map((btn) => btn.textContent?.trim())).toEqual(['✓Terms', '✓Brief', '✓Microphone', '✓Hours']);
    expect(bar.querySelector('.st small')?.textContent).toBe('Example: cardiology intake, 2:00');
    // The test environment stubs prefers-reduced-motion, so the bar starts
    // settled at 4/4 (the reference's reduced-motion behaviour).
    expect(items.every((btn) => btn.getAttribute('aria-pressed') === 'true')).toBe(true);
    expect(hero.style.getPropertyValue('--k')).toBe('1');
    expect(hero.classList.contains('ready')).toBe(true);
    expect(bar.querySelector('.st b')?.textContent).toBe("You're ready.");

    // Toggling a check drives --k and the readiness label back down.
    fireEvent.click(items[0]);
    expect(items[0].getAttribute('aria-pressed')).toBe('false');
    expect(hero.style.getPropertyValue('--k')).toBe('0.75');
    expect(hero.classList.contains('ready')).toBe(false);
    expect(bar.querySelector('.st b')?.textContent).toBe('1 thing to go');

    fireEvent.click(items[0]);
    expect(hero.style.getPropertyValue('--k')).toBe('1');
    expect(hero.classList.contains('ready')).toBe(true);
    expect(bar.querySelector('.st b')?.textContent).toBe("You're ready.");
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
    expect(document.querySelectorAll('.vx')).toHaveLength(1);
  });
});
