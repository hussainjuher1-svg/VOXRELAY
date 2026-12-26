import '@fontsource/kalam/700.css';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { PlanningStage } from '../components/PlanningStage';
import { BriefingsSanctuary } from '../components/BriefingsSanctuary';
import { WorkspaceStage } from '../components/WorkspaceStage';
import { FaqStoryStack } from '../components/FaqStoryStack';
import { BeforeConversation } from '../components/BeforeConversation';
import { HeidiCapabilityDrum } from '../components/HeidiCapabilityDrum';
import { MotionShowcase } from '../components/MotionShowcase';
import { CatchANameStage } from '../components/CatchANameStage';

import { MotionShowcaseSections } from '../components/MotionShowcaseSections';
import { LandingEditorialMotion } from '../components/LandingEditorialMotion';
import HeroDawn from '../components/HeroDawn';
import { useLocale } from '../context/hooks';
import landingRedesignHtml from './landing-redesign-body.html?raw';
import {
  NotFoundIllustration,
} from '../components/EditorialIllustrations';
import { Button } from '../components/ui/Button';
import { Field, Input, Textarea } from '../components/ui/Field';
import { Badge } from '../components/ui/Primitives';
import { ContactRoleSelect } from '../components/ContactRoleSelect';
import { RequestAccessScene } from '../components/RequestAccessScene';
import { EditorialChapter, EditorialHero } from '../components/EditorialDesk';
import { useEditorialReveals } from '../components/useEditorialReveals';




export function HomePage() {
  return <LandingRedesign />;
}


function LandingRedesign() {
  // Landing typography (Instrument Serif / Instrument Sans / DM Mono) is
  // self-hosted: the families are imported from @fontsource in src/index.css,
  // so no runtime stylesheet is injected from a third-party origin (CSP:
  // style-src 'self').

  // The hero cards link to the corresponding real showcase control.
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.vox-landing-redesign');
    if (!root) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest<HTMLAnchorElement>('a[data-workspace-feature]');
      if (!link || !root.contains(link)) return;
      const key = link.dataset.workspaceFeature;
      if (!key || !['terms', 'device', 'assignments', 'availability'].includes(key)) return;
      const tabKey = key === 'terms' ? 'terminology' : key;
      window.dispatchEvent(new CustomEvent('voxrelay:workspace-tab', { detail: { tab: tabKey } }));
    };
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, []);

  // Navbar "Pause motion" toggles the Planning bento's choreographed cursor.
  useEffect(() => {
    const btns = Array.from(
      document.querySelectorAll<HTMLButtonElement>('#motionToggle, #motionToggleMobile'),
    );
    if (btns.length === 0) return;
    let paused = false;
    const onClick = () => {
      paused = !paused;
      btns.forEach((b) => {
        b.textContent = paused ? 'Resume motion' : 'Pause motion';
      });
      window.dispatchEvent(new CustomEvent('voxrelay:motion-pause', { detail: { paused } }));
    };
    btns.forEach((b) => b.addEventListener('click', onClick));
    return () => btns.forEach((b) => b.removeEventListener('click', onClick));
  }, []);

  // #purpose NO-row arcs: arm the staggered draw-in only when the list is
  // offscreen; rows already in view (or reduced motion) stay visible.
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.vox-landing-redesign');
    const list = root?.querySelector<HTMLElement>('.purpose-no');
    if (!list || typeof IntersectionObserver === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    // Arm pending and let the observer reveal (it fires at once if onscreen).
    list.classList.add('purpose-no--pending');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            list.classList.remove('purpose-no--pending');
            list.classList.add('purpose-no--in');
            observer.disconnect();
          }
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.vox-landing-redesign');
    if (!root) return;
    const cleanups: Array<() => void> = [];

    // Marquee languages
    const tr = root.querySelector<HTMLElement>('#tr');
    if (tr && !tr.dataset.ready) {
      const L = ['English','Français','Español','Deutsch','العربية','日本語','Português','Italiano','中文','Kiswahili'];
      const h = L.map((x) => `<span>${x}</span>`).join('');
      tr.innerHTML = h + h;
      tr.dataset.ready = 'true';
    }

    // Keep landing showcase language pairs international
    root.querySelectorAll<HTMLElement>('.chip2').forEach((chip) => {
      if (chip.textContent?.includes('Bengali')) {
        chip.textContent = chip.textContent.replace('Bengali', 'German');
      }
    });

    const reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    // Give the organization illustration the same subtle hand-drawn ink treatment.
    const orgArt = root.querySelector<SVGSVGElement>('#organizations .dd2');
    const orgNoise = orgArt?.querySelector<SVGFETurbulenceElement>('.landing-org-noise');
    if (orgArt && orgNoise) {
      let seed = 1;
      let timer: number | undefined;
      let visible = typeof IntersectionObserver === 'undefined';
      const update = () => {
        if (timer !== undefined) window.clearInterval(timer);
        timer = undefined;
        if (reduceMotion?.matches || document.hidden || !visible) {
          orgNoise.setAttribute('seed', '1');
          return;
        }
        timer = window.setInterval(() => {
          seed = seed % 4 + 1;
          orgNoise.setAttribute('seed', String(seed));
        }, 160);
      };
      const observer = typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); })
        : null;
      observer?.observe(orgArt);
      reduceMotion?.addEventListener?.('change', update);
      document.addEventListener('visibilitychange', update);
      update();
      cleanups.push(() => {
        if (timer !== undefined) window.clearInterval(timer);
        observer?.disconnect();
        reduceMotion?.removeEventListener?.('change', update);
        document.removeEventListener('visibilitychange', update);
      });
    }

    // Scroll reveal
    const reduce = reduceMotion && reduceMotion.matches;
    if (!reduce && typeof IntersectionObserver === 'function') {
      const io = new IntersectionObserver((es) => {
        es.forEach((e) => { if (e.isIntersecting) { (e.target as HTMLElement).classList.add('on'); io.unobserve(e.target); } });
      }, { threshold: 0.12 });
      root.querySelectorAll('section h2,section .mono,.three>div,.fc,.pane,.fg>div,.two>div').forEach((el) => {
        el.classList.add('rv');
        io.observe(el);
      });
      cleanups.push(() => io.disconnect());
    }

    return () => { cleanups.forEach((fn) => fn()); };
  }, []);

  const rootRef = useRef<HTMLDivElement>(null);
  const [craftSlot, setCraftSlot] = useState<HTMLElement | null>(null);
  const [drumSlot, setDrumSlot] = useState<HTMLElement | null>(null);
  const [deskSlot, setDeskSlot] = useState<HTMLElement | null>(null);
  const [captureSlot, setCaptureSlot] = useState<HTMLElement | null>(null);
  const [workspaceSlot, setWorkspaceSlot] = useState<HTMLElement | null>(null);
  const [faqSlot, setFaqSlot] = useState<HTMLElement | null>(null);
  const [beforeSlot, setBeforeSlot] = useState<HTMLElement | null>(null);

  const [motionSlot, setMotionSlot] = useState<HTMLElement | null>(null);
  const [heroSlot, setHeroSlot] = useState<HTMLElement | null>(null);
  const [footerMarkSlot, setFooterMarkSlot] = useState<HTMLElement | null>(null);

  // Mount progressive, non-breaking editorial enhancements (PlanningStage, BriefingsSanctuary,
  // WorkspaceStage, HeidiCapabilityDrum, hero inline category chips, reading spotlight,
  // CatchANameStage, and monumental horizon footer wordmark) without
  // mutating landing-redesign-body.html.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const cleanups: Array<() => void> = [];

    // Reference material (03 / Inside the workspace): white wash over #fcfcfd.
    // Painted inline so the section backgrounds match even if a stylesheet
    // copy is stale — inline style outranks every cascade rule. Cards keep
    // their own colours; only section wrappers get this treatment.
    // Twilight hero (HeroDawn) replaces the static hero markup.
    const heroSlotEl = root.querySelector<HTMLElement>('[data-vr-hero-slot="true"]');
    if (heroSlotEl) setHeroSlot(heroSlotEl);

    // #clear is excluded: Boundaries carries its own lucid-glass canvas
    // (#EEECE6 + ambient washes) defined in landing-redesign-body.html.
    // #showcase is excluded too: WorkspaceStage owns its alabaster canvas.
    const SECTION_MATERIAL = '#FAF9F6';
    root.querySelectorAll<HTMLElement>('#purpose, .paper').forEach((el) => {
      el.style.background = SECTION_MATERIAL;
      el.style.backgroundColor = SECTION_MATERIAL;
    });

    // Translucent atmosphere washes for the inline-painted sections above
    // (the inline shorthand would otherwise reset background-image away).
    // Portal sections (.vrplan-root, .vrbs-sanctuary, …) carry their own
    // washes in landing-atmosphere.css; colours stay in step with it.
    const SECTION_WASHES: Record<string, string> = {
      purpose:
        'radial-gradient(46% 40% at 10% 6%, rgba(158,178,232,0.23), transparent 70%),' +
        'radial-gradient(44% 38% at 92% 18%, rgba(246,198,150,0.2), transparent 70%),' +
        'radial-gradient(52% 44% at 50% 108%, rgba(164,196,178,0.18), transparent 70%)',
    };
    root.querySelectorAll<HTMLElement>('#purpose').forEach((el) => {
      const wash = SECTION_WASHES[el.id];
      if (wash) el.style.backgroundImage = wash;
    });

    // Page order: #purpose (the belief statement) → Desk Index / cards row
    // (motion showcase) → PlanningStage + BriefingsSanctuary → #showcase
    // (WorkspaceStage) → demos.
    // The three featured sections lead in that exact sequence; all other
    // sections keep their relative positions.
    const purpose = root.querySelector<HTMLElement>('#purpose');
    if (purpose) {
      const existingMotion = root.querySelector<HTMLElement>('[data-vr-motion-slot="true"]');
      const mSlot = existingMotion ?? document.createElement('div');
      mSlot.dataset.vrMotionSlot = 'true';
      if (!existingMotion) {
        purpose.insertAdjacentElement('afterend', mSlot);
      }
      setMotionSlot(mSlot);
      cleanups.push(() => {
        mSlot.remove();
        setMotionSlot(null);
      });

      const existingCraft = root.querySelector<HTMLElement>('[data-vr-craft-slot="true"]');
      const crSlot = existingCraft ?? document.createElement('div');
      crSlot.dataset.vrCraftSlot = 'true';
      if (!existingCraft) {
        mSlot.insertAdjacentElement('afterend', crSlot);
      }
      setCraftSlot(crSlot);
      cleanups.push(() => {
        crSlot.remove();
        setCraftSlot(null);
      });
    }

    const showcase = root.querySelector<HTMLElement>('#showcase');
    if (showcase) {
      const workspaceHost = root.querySelector<HTMLElement>('[data-vr-workspace-slot="true"]');
      if (workspaceHost) {
        setWorkspaceSlot(workspaceHost);
        cleanups.push(() => setWorkspaceSlot(null));
      }

      const faqHost = root.querySelector<HTMLElement>('[data-vr-faq-slot="true"]');
      if (faqHost) {
        setFaqSlot(faqHost);
        cleanups.push(() => setFaqSlot(null));
      }

      const beforeHost = root.querySelector<HTMLElement>('[data-vr-before-slot="true"]');
      if (beforeHost) {
        setBeforeSlot(beforeHost);
        cleanups.push(() => setBeforeSlot(null));
      }

      const existingDrum = root.querySelector<HTMLElement>('[data-vr-drum-slot="true"]');
      const dSlot = existingDrum ?? document.createElement('div');
      dSlot.dataset.vrDrumSlot = 'true';
      if (!existingDrum) {
        showcase.insertAdjacentElement('afterend', dSlot);
      }
      setDrumSlot(dSlot);
      cleanups.push(() => {
        dSlot.remove();
        setDrumSlot(null);
      });

      const existingDesk = root.querySelector<HTMLElement>('[data-vr-desk-slot="true"]');
      const dkSlot = existingDesk ?? document.createElement('div');
      dkSlot.dataset.vrDeskSlot = 'true';
      if (!existingDesk) {
        dSlot.insertAdjacentElement('afterend', dkSlot);
      }
      setDeskSlot(dkSlot);
      cleanups.push(() => {
        dkSlot.remove();
        setDeskSlot(null);
      });

      const existingCapture = root.querySelector<HTMLElement>('[data-vr-capture-slot="true"]');
      const cSlot = existingCapture ?? document.createElement('div');
      cSlot.dataset.vrCaptureSlot = 'true';
      if (!existingCapture) {
        dkSlot.insertAdjacentElement('afterend', cSlot);
      }
      setCaptureSlot(cSlot);
      cleanups.push(() => {
        cSlot.remove();
        setCaptureSlot(null);
      });
    }

    const footerEl = root.querySelector<HTMLElement>('footer');
    const footerInner = footerEl?.querySelector<HTMLElement>('.in');
    const footerLegal = footerInner?.querySelector<HTMLElement>('.legal');
    if (footerInner && footerLegal) {
      const existingFm = root.querySelector<HTMLElement>('[data-vr-footer-mark="true"]');
      const fmSlot = existingFm ?? document.createElement('div');
      fmSlot.dataset.vrFooterMark = 'true';
      fmSlot.className = 'vr-horizon-mark';
      fmSlot.setAttribute('aria-hidden', 'true');
      if (!existingFm) {
        footerInner.insertBefore(fmSlot, footerLegal);
      }
      setFooterMarkSlot(fmSlot);
      cleanups.push(() => {
        fmSlot.remove();
        setFooterMarkSlot(null);
      });
    }

    // Harmonize .final horizon mark symmetry, add celestial depth layer & pointer atmosphere (zero raw HTML edits).
    const finalEl = root.querySelector<HTMLElement>('.final');
    const endSvg = root.querySelector<SVGSVGElement>('.final .vr-end-mark__svg');
    if (finalEl && !finalEl.querySelector('.vr-final-atmo')) {
      const atmo = document.createElement('div');
      atmo.className = 'vr-final-atmo';
      atmo.setAttribute('aria-hidden', 'true');
      const starCoords: ReadonlyArray<readonly [number, number, number, string, string]> = [
        [4, 10, 0.7, '0.2s', ''], [7, 22, 0.6, '2.1s', 'cool'], [9, 28, 1.1, '1.4s', 'warm'], [12, 16, 0.65, '3.3s', ''],
        [13, 8, 0.8, '2.6s', ''], [17, 21, 1.55, '0.9s', 'glint'], [19, 13, 0.6, '4.2s', ''], [21, 36, 0.7, '3.1s', ''],
        [24, 26, 0.65, '1.2s', 'warm'], [25, 12, 1.0, '1.9s', ''], [29, 27, 0.8, '4.0s', 'warm'], [32, 19, 0.6, '2.7s', ''],
        [34, 9, 1.2, '0.4s', 'cool'], [38, 31, 0.65, '2.2s', ''], [41, 6, 0.7, '1.5s', ''], [43, 16, 0.9, '3.5s', ''],
        [47, 7, 1.45, '1.1s', 'glint'], [50, 14, 0.6, '4.4s', 'warm'], [52, 24, 0.75, '2.9s', ''], [55, 8, 0.6, '2.0s', 'cool'],
        [56, 11, 1.0, '0.6s', 'warm'], [59, 28, 0.6, '3.0s', ''], [61, 19, 0.8, '3.8s', ''], [65, 6, 1.25, '1.7s', 'cool'],
        [68, 17, 0.65, '0.8s', ''], [70, 29, 0.7, '2.4s', ''], [74, 13, 1.6, '3.2s', 'glint'], [77, 7, 0.6, '4.1s', 'warm'],
        [79, 24, 0.85, '0.9s', ''], [83, 9, 1.1, '2.1s', 'warm'], [86, 26, 0.6, '1.8s', 'cool'], [88, 19, 0.75, '3.6s', ''],
        [92, 11, 1.4, '1.3s', 'glint'], [95, 29, 0.8, '2.8s', ''], [97, 16, 0.65, '3.9s', ''], [6, 39, 0.75, '1.1s', 'warm'],
        [8, 46, 0.8, '1.6s', ''], [15, 52, 0.65, '3.9s', 'cool'], [23, 44, 0.9, '0.5s', ''], [31, 48, 0.7, '2.5s', 'warm'],
        [69, 46, 0.75, '1.8s', ''], [77, 50, 0.95, '3.4s', 'cool'], [85, 43, 1.4, '0.7s', 'glint'], [93, 49, 0.7, '2.9s', ''],
        [96, 39, 0.7, '2.3s', 'warm'], [2, 31, 0.6, '3.7s', ''],
      ];
      const starsHtml = starCoords
        .map(([x, y, s, d, kind]) => {
          const cls = kind ? ` class="vr-star--${kind}"` : '';
          const size = kind === 'glint' ? 3.2 : Number((s * 2).toFixed(1));
          return `<i${cls} style="left:${x}%;top:${y}%;width:${size}px;height:${size}px;animation-delay:${d}"></i>`;
        })
        .join('');
      const celestialSvg = [
        '<svg class="vr-final-celestial" viewBox="0 0 1440 760" preserveAspectRatio="xMidYMax slice" fill="none">',
        '<g stroke="#f1ece1" stroke-linecap="round">',
        '<circle cx="720" cy="860" r="390" stroke-opacity="0.085" stroke-width="0.9"/>',
        '<circle cx="720" cy="860" r="540" stroke-opacity="0.07" stroke-width="0.85" stroke-dasharray="2 10"/>',
        '<circle cx="720" cy="860" r="695" stroke-opacity="0.05" stroke-width="0.8"/>',
        '<circle cx="720" cy="860" r="850" stroke-opacity="0.035" stroke-width="0.7" stroke-dasharray="1 18"/>',
        '<line x1="720" y1="48" x2="720" y2="620" stroke-opacity="0.06" stroke-dasharray="2 14"/>',
        '<line x1="255" y1="315" x2="540" y2="640" stroke-opacity="0.038"/>',
        '<line x1="1185" y1="315" x2="900" y2="640" stroke-opacity="0.038"/>',
        '<line x1="420" y1="150" x2="618" y2="575" stroke-opacity="0.032"/>',
        '<line x1="1020" y1="150" x2="822" y2="575" stroke-opacity="0.032"/>',
        // Whisper astronomical constellation threads linking high-altitude stars
        '<polyline points="188,61 245,160 360,91 490,68" stroke="#f5e6c4" stroke-opacity="0.085" stroke-width="0.65" stroke-dasharray="1 5"/>',
        '<polyline points="936,46 1066,99 1195,68 1325,84" stroke="#cfe2f5" stroke-opacity="0.085" stroke-width="0.65" stroke-dasharray="1 5"/>',
        '<circle cx="720" cy="320" r="2.4" fill="#f3e3c2" fill-opacity="0.28" stroke="none"/>',
        '<circle cx="486" cy="400" r="1.9" fill="#e2e8f0" fill-opacity="0.22" stroke="none"/>',
        '<circle cx="954" cy="400" r="1.9" fill="#e2e8f0" fill-opacity="0.22" stroke="none"/>',
        '<circle cx="245" cy="160" r="1.8" fill="#f5e6c4" fill-opacity="0.26" stroke="none"/>',
        '<circle cx="1066" cy="99" r="1.8" fill="#cfe2f5" fill-opacity="0.24" stroke="none"/>',
        '</g></svg>',
      ].join('');
      atmo.innerHTML = [
        '<div class="vr-final-aurora"></div>',
        celestialSvg,
        `<div class="vr-final-stars">${starsHtml}</div>`,
        '<div class="vr-final-shoot"></div>',
        '<div class="vr-final-beam"></div>',
        '<div class="vr-final-mist"></div>',
        '<div class="vr-final-alpenglow"></div>',
        '<div class="vr-final-coords"><div><span>01 — 07 Scripts</span><b>EN · AR · ES · ZH · HI · JA · HE</b></div><div><span>Observatory Index</span><b>Human-led · Local desk</b></div></div>',
        '<div class="vr-final-cursor"></div>',
      ].join('');
      finalEl.prepend(atmo);

      const finalIn = finalEl.querySelector<HTMLElement>('.in');
      const finalH2 = finalIn?.querySelector<HTMLElement>('h2');
      const finalBtn = finalIn?.querySelector<HTMLElement>('a.btn');
      let kickerEl: HTMLElement | null = null;
      let metaEl: HTMLElement | null = null;
      let threadEl: HTMLElement | null = null;

      if (finalIn && finalH2 && !finalIn.querySelector('.vr-final-kicker')) {
        kickerEl = document.createElement('p');
        kickerEl.className = 'vr-final-kicker';
        kickerEl.setAttribute('aria-hidden', 'true');
        kickerEl.innerHTML = '<span></span><i class="vr-final-kicker-pip"></i>06 / BEGIN<i class="vr-final-kicker-pip"></i><span></span>';
        finalIn.insertBefore(kickerEl, finalH2);
      }
      if (finalIn && finalBtn && !finalIn.querySelector('.vr-final-meta')) {
        metaEl = document.createElement('p');
        metaEl.className = 'vr-final-meta';
        metaEl.textContent = 'Free for interpreters · No recordings · Local desk';
        finalBtn.insertAdjacentElement('afterend', metaEl);

        threadEl = document.createElement('div');
        threadEl.className = 'vr-final-thread';
        threadEl.setAttribute('aria-hidden', 'true');
        metaEl.insertAdjacentElement('afterend', threadEl);
      }

      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      let fRaf = 0;
      const onFinalMove = (e: PointerEvent) => {
        if (reduced || e.pointerType !== 'mouse' || fRaf) return;
        const { clientX, clientY } = e;
        fRaf = window.requestAnimationFrame(() => {
          fRaf = 0;
          const r = finalEl.getBoundingClientRect();
          if (!r.width || !r.height) return;
          const rx = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
          const ry = Math.max(0, Math.min(1, (clientY - r.top) / r.height));
          finalEl.style.setProperty('--fx', `${(rx * 100).toFixed(1)}%`);
          finalEl.style.setProperty('--fy', `${(ry * 100).toFixed(1)}%`);
          finalEl.style.setProperty('--fnx', ((rx - 0.5) * 2).toFixed(3));
          finalEl.style.setProperty('--fny', ((ry - 0.5) * 2).toFixed(3));
        });
      };
      const onFinalLeave = () => {
        finalEl.style.setProperty('--fx', '50%');
        finalEl.style.setProperty('--fy', '68%');
        finalEl.style.setProperty('--fnx', '0');
        finalEl.style.setProperty('--fny', '0');
      };
      finalEl.addEventListener('pointermove', onFinalMove, { passive: true });
      finalEl.addEventListener('pointerleave', onFinalLeave);

      cleanups.push(() => {
        if (fRaf) window.cancelAnimationFrame(fRaf);
        finalEl.removeEventListener('pointermove', onFinalMove);
        finalEl.removeEventListener('pointerleave', onFinalLeave);
        atmo.remove();
        kickerEl?.remove();
        metaEl?.remove();
        threadEl?.remove();
      });
    }

    if (endSvg) {
      const saved: Array<{ el: Element; attr: string; prev: string | null }> = [];
      const setAttr = (el: Element | null, attr: string, value: string) => {
        if (!el) return;
        saved.push({ el, attr, prev: el.getAttribute(attr) });
        el.setAttribute(attr, value);
      };

      const glyphLayout: Record<string, { x: string; y: string; size: string; op: string }> = {
        A: { x: '352', y: '186', size: '25', op: '0.62' },
        'अ': { x: '458', y: '146', size: '27', op: '0.58' },
        'あ': { x: '518', y: '238', size: '25', op: '0.56' },
        'ع': { x: '600', y: '231', size: '48', op: '1' },
        'ñ': { x: '682', y: '238', size: '25', op: '0.56' },
        '文': { x: '742', y: '146', size: '27', op: '0.58' },
        'א': { x: '848', y: '186', size: '25', op: '0.62' },
      };

      endSvg.querySelectorAll<SVGTextElement>('.vr-glyph').forEach((node) => {
        const ch = node.textContent?.trim() ?? '';
        const spec = glyphLayout[ch];
        if (!spec) return;
        setAttr(node, 'x', spec.x);
        setAttr(node, 'y', spec.y);
        setAttr(node, 'font-size', spec.size);
        setAttr(node, 'text-anchor', 'middle');
        setAttr(node, 'fill-opacity', spec.op);
      });

      const axisLine = endSvg.querySelector<SVGLineElement>('.vr-light');
      setAttr(axisLine, 'y1', '128');
      setAttr(axisLine, 'y2', '292');
      setAttr(axisLine, 'stroke', '#f3e6c8');
      setAttr(axisLine, 'stroke-opacity', '0.32');
      setAttr(axisLine, 'stroke-dasharray', '2 8');

      const centerDot = endSvg.querySelector<SVGCircleElement>('.vr-center-dot');
      setAttr(centerDot, 'r', '3.1');

      const arcStops = endSvg.querySelectorAll('#vrArc stop');
      if (arcStops.length >= 2) {
        setAttr(arcStops[0], 'stop-color', '#f8fafc');
        setAttr(arcStops[0], 'stop-opacity', '0.02');
        setAttr(arcStops[1], 'stop-color', '#f8fafc');
        setAttr(arcStops[1], 'stop-opacity', '0.62');
      }

      const caption = endSvg.querySelector<SVGTextElement>('.vr-caption');
      setAttr(caption, 'y', '324');
      setAttr(caption, 'letter-spacing', '6');

      const svgNS = 'http://www.w3.org/2000/svg';
      let extraGroup: SVGGElement | null = null;
      if (!endSvg.querySelector('.vr-astrolabe-extra')) {
        extraGroup = document.createElementNS(svgNS, 'g');
        extraGroup.setAttribute('class', 'vr-astrolabe-extra');
        extraGroup.setAttribute('fill', 'none');

        const addEl = (tag: string, attrs: Record<string, string>) => {
          const el = document.createElementNS(svgNS, tag);
          Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
          extraGroup!.appendChild(el);
        };

        // Grand celestial meridian frame spanning the ridge valley
        addEl('path', {
          d: 'M224 292 A376 376 0 0 1 976 292',
          stroke: '#f8fafc',
          'stroke-opacity': '0.13',
          'stroke-width': '0.85',
        });
        // Fine engraved vernier outer degree arc
        addEl('path', {
          class: 'vr-astro-vernier',
          d: 'M268 292 A332 332 0 0 1 932 292',
          stroke: '#f3e3c2',
          'stroke-opacity': '0.24',
          'stroke-width': '1',
          'stroke-dasharray': '1 14',
          'stroke-linecap': 'round',
        });
        // Clip rotating dial ring cleanly at the horizon line (y=292) so it never crosses the caption
        const clipPath = document.createElementNS(svgNS, 'clipPath');
        clipPath.setAttribute('id', 'vrAstroHorizonClip');
        const clipRect = document.createElementNS(svgNS, 'rect');
        clipRect.setAttribute('x', '0');
        clipRect.setAttribute('y', '0');
        clipRect.setAttribute('width', '1200');
        clipRect.setAttribute('height', '292');
        clipPath.appendChild(clipRect);
        extraGroup.appendChild(clipPath);

        // Slow counter-rotating celestial dial ring (clipped above horizon)
        const orbitWrap = document.createElementNS(svgNS, 'g');
        orbitWrap.setAttribute('clip-path', 'url(#vrAstroHorizonClip)');
        const orbitCircle = document.createElementNS(svgNS, 'circle');
        orbitCircle.setAttribute('class', 'vr-astro-orbit-slow');
        orbitCircle.setAttribute('cx', '600');
        orbitCircle.setAttribute('cy', '292');
        orbitCircle.setAttribute('r', '286');
        orbitCircle.setAttribute('stroke', '#f5e6c4');
        orbitCircle.setAttribute('stroke-opacity', '0.16');
        orbitCircle.setAttribute('stroke-width', '0.85');
        orbitCircle.setAttribute('stroke-dasharray', '3 18');
        orbitWrap.appendChild(orbitCircle);
        extraGroup.appendChild(orbitWrap);
        // Fine precision degree-tick compass echoing the inner sanctuary dome
        addEl('path', {
          d: 'M430 292 A170 170 0 0 1 770 292',
          stroke: '#f7ebd0',
          'stroke-opacity': '0.38',
          'stroke-width': '1.25',
          'stroke-dasharray': '1 10',
          'stroke-linecap': 'round',
        });
        // Warm backlit sanctuary disc behind the central Arabic glyph
        addEl('circle', {
          class: 'vr-astro-sanctuary',
          cx: '600',
          cy: '218',
          r: '68',
          fill: '#f0d295',
          'fill-opacity': '0.11',
          stroke: 'none',
        });
        // Quiet sanctuary halo ring around central Arabic glyph
        addEl('circle', {
          class: 'vr-astro-halo',
          cx: '600',
          cy: '218',
          r: '48',
          stroke: '#f3e6c8',
          'stroke-opacity': '0.34',
          'stroke-width': '0.9',
        });
        addEl('circle', {
          cx: '600',
          cy: '218',
          r: '56',
          stroke: '#f3e6c8',
          'stroke-opacity': '0.14',
          'stroke-width': '0.7',
          'stroke-dasharray': '1 6',
        });
        // Acoustic ripple rings pulsing delicately outward from the apex beacon
        addEl('circle', {
          class: 'vr-astro-pulse',
          cx: '600',
          cy: '124',
          r: '9',
          stroke: '#f7ebd0',
          'stroke-width': '0.9',
        });
        addEl('circle', {
          class: 'vr-astro-pulse vr-astro-pulse--delayed',
          cx: '600',
          cy: '124',
          r: '9',
          stroke: '#f7ebd0',
          'stroke-width': '0.9',
        });
        // Breathing terracotta resonance node rings
        addEl('circle', {
          class: 'vr-node-ring',
          cx: '472',
          cy: '72',
          r: '9',
          stroke: '#e07d5d',
          'stroke-opacity': '0.46',
          'stroke-width': '0.9',
        });
        addEl('circle', {
          class: 'vr-node-ring vr-node-ring--r',
          cx: '728',
          cy: '72',
          r: '9',
          stroke: '#e07d5d',
          'stroke-opacity': '0.46',
          'stroke-width': '0.9',
        });
        // Subtle cardinal azimuth degree annotations flanking the outer dial
        const degreeMarks: ReadonlyArray<readonly [string, string, string]> = [
          ['294', '283', '270°'],
          ['392', '98', '315°'],
          ['808', '98', '045°'],
          ['906', '283', '090°'],
        ];
        degreeMarks.forEach(([x, y, label]) => {
          const t = document.createElementNS(svgNS, 'text');
          t.setAttribute('x', x);
          t.setAttribute('y', y);
          t.setAttribute('class', 'vr-astro-deg');
          t.setAttribute('text-anchor', 'middle');
          t.textContent = label;
          extraGroup!.appendChild(t);
        });
        // Crisp luminous horizon reflection streak beneath center axis
        addEl('line', {
          class: 'vr-astro-horizon-beam',
          x1: '430',
          y1: '292',
          x2: '770',
          y2: '292',
          stroke: '#f7ebd0',
          'stroke-width': '1.6',
          'stroke-linecap': 'round',
        });
        // Fine observatory meridian tick marks flanking the ridge silhouette
        const tickAngles = [-68, -52, -36, -20, 20, 36, 52, 68];
        tickAngles.forEach((deg) => {
          const rad = (deg * Math.PI) / 180;
          const r1 = 228;
          const r2 = deg % 36 === 0 ? 242 : 236;
          const x1 = (600 + Math.sin(rad) * r1).toFixed(1);
          const y1 = (292 - Math.cos(rad) * r1).toFixed(1);
          const x2 = (600 + Math.sin(rad) * r2).toFixed(1);
          const y2 = (292 - Math.cos(rad) * r2).toFixed(1);
          addEl('line', {
            x1,
            y1,
            x2,
            y2,
            stroke: '#f3e3c2',
            'stroke-opacity': deg % 36 === 0 ? '0.38' : '0.20',
            'stroke-width': deg % 36 === 0 ? '1.1' : '0.8',
            'stroke-linecap': 'round',
          });
        });
        // Apex beacon collar framing the vertical thread down from the CTA
        addEl('circle', {
          cx: '600',
          cy: '124',
          r: '13',
          stroke: '#f3e3c2',
          'stroke-opacity': '0.18',
          'stroke-width': '0.75',
        });

        const anchorRef = endSvg.querySelector('.vr-arcs');
        endSvg.insertBefore(extraGroup, anchorRef ?? endSvg.firstChild);
      }

      cleanups.push(() => {
        extraGroup?.remove();
        for (let i = saved.length - 1; i >= 0; i -= 1) {
          const { el, attr, prev } = saved[i];
          if (prev === null) el.removeAttribute(attr);
          else el.setAttribute(attr, prev);
        }
      });
    }

    // Wrap the core human-led promise in #purpose with a smooth, non-sticking marker sweep.
    const purposeProse = root.querySelector<HTMLElement>('#purpose .stg .sp');
    if (purposeProse && !purposeProse.dataset.vrSpotlightReady) {
      const originalHtml = purposeProse.innerHTML;
      const needle = 'Nothing is recorded. Nothing replaces your judgment.';
      if (purposeProse.textContent?.includes(needle)) {
        purposeProse.innerHTML = originalHtml.replace(
          needle,
          `<mark class="vr-spotlight">${needle}</mark>`,
        );
        purposeProse.classList.add('vr-spotlight-prose');
        purposeProse.dataset.vrSpotlightReady = 'true';
        const markEl = purposeProse.querySelector<HTMLElement>('.vr-spotlight');
        let inView = false;
        const setActive = (active: boolean) => {
          inView = active;
          if (markEl) markEl.dataset.vrActive = String(active && !document.hidden);
        };
        const io = typeof IntersectionObserver === 'undefined'
          ? null
          : new IntersectionObserver(
              ([entry]) => setActive(entry.isIntersecting),
              { threshold: 0.35 },
            );
        if (io) {
          io.observe(purposeProse);
        } else {
          setActive(true);
        }
        const onVis = () => {
          if (markEl) markEl.dataset.vrActive = String(inView && !document.hidden);
        };
        document.addEventListener('visibilitychange', onVis);
        cleanups.push(() => {
          io?.disconnect();
          document.removeEventListener('visibilitychange', onVis);
          purposeProse.innerHTML = originalHtml;
          purposeProse.classList.remove('vr-spotlight-prose');
          delete purposeProse.dataset.vrSpotlightReady;
        });
      }
    }

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, []);

  return (
    <>
      <div
        ref={rootRef}
        id="landing-redesign-root"
        className="vox-landing-redesign"
        dangerouslySetInnerHTML={{ __html: landingRedesignHtml }}
      />
      <LandingEditorialMotion rootRef={rootRef} />
      {heroSlot ? createPortal(<HeroDawn />, heroSlot) : null}
      {craftSlot ? (
        createPortal(
          <>
            <PlanningStage />
            <BriefingsSanctuary />
          </>,
          craftSlot,
        )
      ) : null}
      {workspaceSlot ? createPortal(<WorkspaceStage />, workspaceSlot) : null}
      {faqSlot ? createPortal(<FaqStoryStack />, faqSlot) : null}
      {beforeSlot ? createPortal(<BeforeConversation />, beforeSlot) : null}
      {drumSlot ? createPortal(<HeidiCapabilityDrum />, drumSlot) : null}
      {deskSlot ? createPortal(<MotionShowcase />, deskSlot) : null}
      {captureSlot ? createPortal(<CatchANameStage />, captureSlot) : null}

      {motionSlot ? createPortal(<MotionShowcaseSections />, motionSlot) : null}
      {footerMarkSlot
        ? createPortal(
            <>
              <svg className="vr-horizon-mark__emblem" viewBox="0 0 80 80" fill="none">
                <circle cx="40" cy="40" r="34" stroke="#f3e6c8" strokeWidth="4.2" />
                <path d="M22 40c5-12 11-12 18 0s13 12 18 0" stroke="#f3e6c8" strokeWidth="4.5" strokeLinecap="round" />
                <circle cx="57" cy="23" r="4.8" fill="#f3e6c8" />
              </svg>
              <span className="vr-horizon-mark__word">VoxRelay</span>
            </>,
            footerMarkSlot,
          )
        : null}
    </>
  );
}

export function HowItWorksPage() {
  const motionRoot = useEditorialReveals();
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  const chapters = [
    {
      num: '01',
      title: isAr ? 'الفصل الأول: التحضير قبل الجلسة' : 'Chapter 01: Prepare before the call',
      lead: isAr
        ? 'استورد جدولك بالتوقيت المحلي والعالمي، تحقق من الميكروفون، وراجع المسرد.'
        : 'Import timing-only .ics blocks, run a local microphone signal check, and review domain terminology before joining.',
      bullets: isAr
        ? ['قراءة DTSTART و DTEND فقط', 'تجاهل عناوين الاجتماعات وأسماء المرضى', 'قائمة تحقق متدرجة للجاهزية']
        : ['Reads DTSTART and DTEND only', 'Discards event titles and attendee names', 'Structured pre-session readiness checklist'],

    },
    {
      num: '02',
      title: isAr ? 'الفصل الثاني: التركيز أثناء الجلسة' : 'Chapter 02: Hold the session',
      lead: isAr
        ? 'شاشة تركيز داكنة تعرض المؤقت والمصطلحات المرتبطة بالجلسة فقط — دون أي تسجيل.'
        : 'Use a low-glare dark focus surface showing session timing and linked glossary terms—zero transcription, zero audio capture.',
      bullets: isAr
        ? ['واجهة منخفضة السطوع مريحة للعين', 'وصول سريع للمسرد عبر Cmd+K', 'حماية T3: العمل البشري الحصري']
        : ['Low-glare dark session view', 'Instant Cmd+K glossary lookup', 'Strict T3 human-only runtime seal'],

    },
    {
      num: '03',
      title: isAr ? 'الفصل الثالث: المتابعة والفوترة' : 'Chapter 03: Close and log cleanly',
      lead: isAr
        ? 'سجل المدة الفعلية والرسوم والملاحظات التشغيلية دون تخزين أي تفاصيل سريرية.'
        : 'Record completed duration, billing totals, and non-clinical operational handoffs without patient identifiers.',
      bullets: isAr
        ? ['حساب المدة والتعرفة بدقة جدولية', 'ربط تذاكر الدعم البشري عند الحاجة', 'تصدير بياناتك أو حذفها بالكامل']
        : ['Tabular duration and fee summaries', 'Human support escalation thread', 'Full user-controlled export and deletion'],

    },
  ];

  return (
    <div ref={motionRoot} className="pub-page public-page--workflow">
      <section className="page-header-band">
        <div className="pub-container public-intro">
          <div className="public-intro__copy">
          <p className="eyebrow">{isAr ? 'فصول سير العمل' : 'Workflow'}</p>
          <h1 className="page-display">
            {isAr ? 'ثلاث مراحل تحترم تركيز المترجم' : 'Three operational stages around every session'}
          </h1>
          <p className="editorial-prose">
            {isAr
              ? 'صُممت كل مرحلة لتعمل مع أي منصة اتصال مرئية أو هاتفية دون لمس القناة الصوتية.'
              : 'Each stage supports what happens before and after your video or telephone interpreting session without touching the audio stream.'}
          </p>
          </div>
          <EditorialHero kind="workflow" />
        </div>
      </section>

      <section className="band-vellum">
        <div className="pub-container chapters-stack">
          {chapters.map((ch) => (
            <article key={ch.num} className="chapter-row">
              <div className="chapter-copy editorial-reveal">
                <span className="chapter-num">{ch.num}</span>
                <h2>{ch.title}</h2>
                <p className="editorial-prose">{ch.lead}</p>
                <ul className="editorial-checklist">
                  {ch.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
              <EditorialChapter number={ch.num as '01' | '02' | '03'} />
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ContactPage() {
  const [searchParams] = useSearchParams();
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [audience, setAudience] = useState(() => searchParams.get('audience') === 'organization' ? 'organization' : 'interpreter');
  const [organization, setOrganization] = useState('');
  const [country, setCountry] = useState('');
  const [languages, setLanguages] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedId, setSubmittedId] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          audience,
          organization,
          country,
          languages,
          message,
          website,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || (isAr ? 'تحقق من البيانات المدخلة.' : 'Please check your submission.'));
      } else {
        setSubmittedId(data.id || 'queued');
      }
    } catch {
      setError(isAr ? 'تعذر إرسال الطلب حالياً.' : 'Unable to submit request right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="pub-page public-page--contact">
      <section className="page-header-band contact-masthead">
        <div className="pub-container public-intro">
          <div className="public-intro__copy">
          <p className="eyebrow">{isAr ? 'طلب الوصول' : 'Request access'}</p>
          <h1 className="page-display">
            {isAr ? 'ابدأ مساحة عمل VOXRELAY الخاصة بك' : <>Request <em>access</em><br />{' '}to VOXRELAY</>}
          </h1>
          <p className="editorial-prose">
            {isAr
              ? 'يراجع فريقنا الطلبات ويصدر رابط دعوة لمرة واحدة مع تأكيد بريدي مباشر.'
              : 'Every request enters our review queue. Approved operators receive a single-use invite link and confirmation notice.'}
          </p>
          </div>
          <RequestAccessScene isAr={isAr} />
        </div>
      </section>

      <section className="band-vellum contact-form-band">
        <div className="pub-container contact-form-layout">
          <aside className="contact-form-intro">
            <p className="contact-form-intro__index">01 / {isAr ? 'طلبك' : 'YOUR REQUEST'}</p>
            <h2>{isAr ? 'أخبرنا عن عملك.' : <>A little about <em>your work.</em></>}</h2>
            <p>{isAr ? 'يرجى عدم إدراج بيانات المرضى أو أي معلومات تعريفية حساسة.' : 'Please leave out patient identifiers and other sensitive details.'}</p>
            <p className="contact-form-intro__required">{isAr ? 'الحقول المحددة بنجمة مطلوبة.' : 'Fields marked with * are required.'}</p>
          </aside>
          <div className="contact-form-content">
          {submittedId ? (
            <div className="editorial-card editorial-card--success" role="status">
              <Badge tone="sage">{isAr ? 'تم استلام الطلب' : 'Request queued'}</Badge>
              <h2>{isAr ? 'شكراً لتواصلك مع VOXRELAY' : 'Access request recorded'}</h2>
              <p className="editorial-prose">
                {isAr
                  ? 'تم تسجيل طلبك في طابور المراجعة وتجهيز رسالة التأكيد. رقم المرجع:'
                  : 'Your request has been saved in the review queue and your confirmation email is queued. Reference ID:'}
              </p>
              <code className="ref-code">{submittedId}</code>
              <div className="hero-cta-row">
                <Link to="/status" className="cta-secondary-pill">
                  {isAr ? 'عرض حالة النظام' : 'View system status'}
                </Link>
              </div>
            </div>
          ) : (
            <form className="editorial-form" onSubmit={handleSubmit}>
              {error && (
                <div className="form-alert--error" role="alert">
                  {error}
                </div>
              )}

              <div className="form-two-col">
                <Field label={isAr ? 'الاسم الكامل' : 'Full name'} htmlFor="contact-name" required>
                  <Input
                    id="contact-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    placeholder={isAr ? 'مثال: سارة المنصور' : 'e.g. Nadia Al-Mansoor'}
                  />
                </Field>
                <Field label={isAr ? 'البريد الإلكتروني للعمل' : 'Work email'} htmlFor="contact-email" required>
                  <Input
                    id="contact-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="name@organization.org"
                  />
                </Field>
              </div>

              <div className="form-two-col">
                <Field label={isAr ? 'الفئة / الدور' : 'Role'} htmlFor="contact-audience">
                  <ContactRoleSelect value={audience} onValueChange={setAudience} isAr={isAr} />
                </Field>
                <Field label={isAr ? 'أزواج اللغات' : 'Language pairs'} htmlFor="contact-langs">
                  <Input
                    id="contact-langs"
                    value={languages}
                    onChange={(e) => setLanguages(e.target.value)}
                    placeholder="EN ↔ AR"
                  />
                </Field>
              </div>

              <div className="form-two-col">
                <Field label={isAr ? 'المؤسسة (اختياري)' : 'Organization (optional)'} htmlFor="contact-org">
                  <Input
                    id="contact-org"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                  />
                </Field>
                <Field label={isAr ? 'البلد / المنطقة' : 'Country / region'} htmlFor="contact-country">
                  <Input
                    id="contact-country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  />
                </Field>
              </div>

              <Field label={isAr ? 'نبذة عن احتياج العمل' : 'Workflow notes'} htmlFor="contact-msg" required>
                <Textarea
                  id="contact-msg"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    isAr
                      ? 'اذكر متطلبات التحضير أو عدد المترجمين دون إدراج بيانات مرضى...'
                      : 'Describe scheduling or glossary needs without patient identifiers...'
                  }
                />
              </Field>

              <div className="hp-field" aria-hidden="true">
                <label htmlFor="contact-website">Website</label>
                <input
                  id="contact-website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div className="form-submit-row">
                <Button type="submit" size="lg" loading={submitting}>
                  {isAr ? 'إرسال طلب الوصول' : 'Submit access request'}
                </Button>
              </div>
            </form>
          )}
          </div>
        </div>
      </section>
    </div>
  );
}

export function NotFoundPage() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  return (
    <div className="pub-page">
      <section className="page-header-band">
        <div className="pub-container narrow-measure center-stack">
          <NotFoundIllustration />
          <p className="eyebrow">404</p>
          <h1 className="page-display">
            {isAr ? 'هذه الصفحة غير موجودة في الفهرس' : 'This page is not in the index'}
          </h1>
          <p className="editorial-prose">
            {isAr
              ? 'ربما تغيّر الرابط أو أُغلق. يمكنك العودة إلى الصفحة الرئيسية أو استعراض الأسئلة.'
              : 'The address may have moved. Return to the home ledger or open the command palette with Cmd+K.'}
          </p>
          <div className="hero-cta-row">
            <Link to="/" className="cta-primary-pill">
              {isAr ? 'العودة للرئيسية' : 'Back to home'}
            </Link>
            <Link to="/faq" className="cta-secondary-pill">
              {isAr ? 'الأسئلة الشائعة' : 'Open FAQ'}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
