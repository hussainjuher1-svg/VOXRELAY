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

  it('keeps the home frame order: hero, purpose, craft chapters, 01, 02, 03, motion, demos, 04, pledge, stories, FAQ', () => {
    renderHome();
    const order = ['[data-vr-hero-slot="true"]', '#purpose', '[data-vr-craft-slot="true"]', '#organizations', '#showcase', '[data-vr-motion-slot="true"]', '[data-vr-drum-slot="true"]', '[data-vr-desk-slot="true"]', '[data-vr-capture-slot="true"]', '#clear', '[data-vr-pledge-slot="true"]', '[data-vr-stories-slot="true"]', '#faq'];
    const els = order.map((sel) => document.querySelector(sel));
    els.forEach((el, i) => expect(el, `missing ${order[i]}`).not.toBeNull());
    // Each landmark must appear strictly after the previous one in document order.
    for (let i = 1; i < els.length; i += 1) {
      const rel = els[i]!.compareDocumentPosition(els[i - 1]!);
      expect(rel & Node.DOCUMENT_POSITION_PRECEDING, `${order[i - 1]} -> ${order[i]} (rel=${rel})`).toBeTruthy();
    }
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

    // The duplicated stacks and macOS-dot windows are gone; the 2x2 tactile
    // cards carry the content instead.
    expect(craft.querySelector('.cf-windows')).toBeNull();
    expect(craft.querySelector('.cf-sage-stack')).toBeNull();
    expect(craft.querySelector('.cf-deck-grid')).toBeNull();
    expect(craft.querySelector('.cf-badge-grid')).toBeNull();

    const prepBtn = within(craft).getByRole('button', { name: /Confirm audio channel/i });
    // Reference initial state: first and third checks start settled.
    expect(prepBtn).toHaveAttribute('aria-pressed', 'true');
    expect(prepBtn.className).toContain('is-done');
    fireEvent.click(prepBtn);
    expect(prepBtn).toHaveAttribute('aria-pressed', 'false');
    expect(prepBtn.className).not.toContain('is-done');

    const frPill = craft.querySelectorAll('.cf-pillbar .cf-pill')[1] as HTMLButtonElement;
    fireEvent.click(frPill);
    expect(frPill).toHaveAttribute('aria-pressed', 'true');
    expect(within(craft).getByText('tension artérielle')).toBeInTheDocument();

    expect(within(craft).getByRole('button', { name: /\.ics timing print/i })).toBeInTheDocument();
    expect(craft.querySelector('.cf-orbit__ring')).not.toBeNull();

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

  it('mounts the "Every script, settled" section as a 2x2 tactile grid with footers at the bottom', () => {
    renderHome();
    const sage = document.getElementById('folio-sage')!;
    expect(sage).not.toBeNull();
    const heading = within(sage).getByRole('heading', { level: 2, name: /every script, settled\s*before you speak/i });
    expect(heading).toBeInTheDocument();
    // Two masked headline lines, first ink, second muted.
    expect(sage.querySelectorAll('.cf-cards-line')).toHaveLength(2);
    expect(sage.querySelector('.cf-cards-line__inner--muted')?.textContent).toBe('before you speak.');
    // Four tactile cards, each with a footer title at the bottom.
    for (const title of ['Frictionless session prep', 'Eight scripts, settled locally', 'Terminology in plain sight', 'Every desk tool, one orbit']) {
      expect(within(sage).getByRole('heading', { level: 3, name: title })).toBeInTheDocument();
    }
    expect(sage.querySelectorAll('.cf-card__foot')).toHaveLength(4);
    // No legacy top-of-card heads remain.
    expect(sage.querySelector('.cf-card__head')).toBeNull();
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

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('craft-folio pastel card backgrounds', () => {
  it('pins solid pastel backgrounds for all four tactile cards', () => {
    const css = readFileSync(join(process.cwd(), 'src/components/craft-folio.css'), 'utf-8');
    expect(css).toContain('.cf-card--cream { background-color: #F5F2EA; }');
    expect(css).toContain('.cf-card--mist { background-color: #E9EEF6; }');
    expect(css).toContain('.cf-card--sage { background-color: #E0ECD9; }');
    expect(css).toContain('.cf-card--blush { background-color: #F5ECEF; }');
    // The horizon photograph belongs only to the final CTA, never to a card.
    expect(css).not.toContain('horizon-hills');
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

  it('resets card-footer backgrounds with higher specificity', () => {
    const css = readFileSync(join(process.cwd(), 'src/components/craft-folio.css'), 'utf-8');
    expect(css).toContain('#landing-redesign-root.vox-landing-redesign .cf-card__foot');
    expect(css).toContain('background-image: none;');
  });
});

describe('unified section background material (03 / Inside the workspace)', () => {
  it('paints every section wrapper with the #showcase reference material', () => {
    const files: Record<string, string> = {
      'heidi-drum.css': '.hd-stage',
      'motion-showcase.css': '.ms-root',
      'public-stages.css': '.vr-capture',
      'motion-showcase-sections.css': '.vxms-root',
      'editorial-stories.css': '.es-section',
      'craft-folio.css': '.cf-wrap',
    };
    for (const [file, selector] of Object.entries(files)) {
      const css = readFileSync(join(process.cwd(), `src/components/${file}`), 'utf-8');
      const block = css.slice(css.indexOf(`${selector} {`));
      expect(block.slice(0, block.indexOf('}') + 1), `${selector} in ${file}`).toContain('background: #FAF9F6;');
    }
    const stages = readFileSync(join(process.cwd(), 'src/components/public-stages.css'), 'utf-8');
    const pledge = stages.slice(stages.indexOf('.vr-pledge {'));
    expect(pledge.slice(0, pledge.indexOf('}') + 1)).toContain('background: #FAF9F6;');
    // Card colours stay as designed — only section backgrounds unify.
    const folio = readFileSync(join(process.cwd(), 'src/components/craft-folio.css'), 'utf-8');
    expect(folio).toContain('.cf-card--cream { background-color: #F5F2EA; }');
    expect(folio).toContain('.cf-card--mist { background-color: #E9EEF6; }');
    expect(folio).toContain('.cf-card--sage { background-color: #E0ECD9; }');
    expect(folio).toContain('.cf-card--blush { background-color: #F5ECEF; }');
  });
});

describe('static landing sections share the reference material', () => {
  it('paints #clear, #purpose and #faq with solid paper', () => {
    const css = readFileSync(join(process.cwd(), 'src/components/public-mymind.css'), 'utf-8');
    for (const selector of ['#clear {', '#purpose {', '#faq {', '#clear .bounds {']) {
      const block = css.slice(css.indexOf(`#landing-redesign-root.vox-landing-redesign ${selector}`));
      expect(block.slice(0, block.indexOf('}') + 1), selector).toContain('background: #FAF9F6;');
    }
    expect(css).not.toContain('rgba(242, 238, 230, 0.72)');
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

describe('tactile 2x2 grid spec alignment', () => {
  it('positions the "Every script" grid directly under the intro, above the linen folio', () => {
    renderHome();
    const sage = document.getElementById('folio-sage')!;
    const linen = document.getElementById('folio-linen')!;
    expect(sage).not.toBeNull();
    expect(linen).not.toBeNull();
    expect(Boolean(sage.compareDocumentPosition(linen) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  });

  it('renders four bilingual pairings per script, with RTL for Arabic', () => {
    renderHome();
    const craft = document.querySelector('[data-vr-craft-slot="true"]')!;
    const pills = craft.querySelectorAll('.cf-pillbar .cf-pill');
    fireEvent.click(pills[3] as HTMLButtonElement); // JA
    expect(within(craft).getByText('バイタルサイン')).toBeInTheDocument();
    fireEvent.click(pills[2] as HTMLButtonElement); // AR
    expect(within(craft).getByText('العلامات الحيوية')).toBeInTheDocument();
    const dd = within(craft).getByText('العلامات الحيوية') as HTMLElement;
    expect(dd).toHaveAttribute('dir', 'rtl');
  });

  it('shows a bottom toast when a Card 2 object is hovered or clicked', () => {
    renderHome();
    const craft = document.querySelector('[data-vr-craft-slot="true"]')!;
    expect(craft.querySelector('.cf-obj-toast')).toBeNull();
    const book = within(craft).getByRole('button', { name: /Interpreter booth monograph/i });
    fireEvent.mouseEnter(book);
    expect(within(craft).getByText('Booth monograph — VOX')).toBeInTheDocument();
    fireEvent.mouseLeave(book);
    expect(craft.querySelector('.cf-obj-toast')).toBeNull();
    fireEvent.click(book);
    expect(within(craft).getByText('Booth monograph — VOX')).toBeInTheDocument();
  });

  it('pins 350px tear sheet, -3px card lift, 2.2% grain, frosted print labels', () => {
    const css = readFileSync(join(process.cwd(), 'src/components/craft-folio.css'), 'utf-8');
    expect(css).toContain('width: min(100%, 350px);');
    expect(css).toContain('.cf-card:hover');
    expect(css).toContain('transform: translateY(-3px);');
    expect(css).toContain('.cf-cards-section::before');
    expect(css).toContain('opacity: 0.022;');
    expect(css).toContain("baseFrequency='0.88'");
    expect(css).toContain('.cf-print:hover .cf-print__caption');
    expect(css).toContain('backdrop-filter: blur(10px) saturate(160%);');
    expect(css).toContain('@import \'@fontsource/noto-naskh-arabic/400.css\';');
    expect(css).toContain('@import \'@fontsource/noto-serif-jp/500.css\';');
    const tsx = readFileSync(join(process.cwd(), 'src/components/CraftFolioChapters.tsx'), 'utf-8');
    expect(tsx).toContain('cf-obj-toast');
    expect(tsx).toContain('OBJECT_TOASTS');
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
