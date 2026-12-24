import '@fontsource/kalam/700.css';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { CraftFolioChapters } from '../components/CraftFolioChapters';
import { HeidiCapabilityDrum } from '../components/HeidiCapabilityDrum';
import { DeskShowcaseTabs } from '../components/DeskShowcaseTabs';
import { GlossaryCaptureStage } from '../components/GlossaryCaptureStage';
import { PromisePledgeStage } from '../components/PromisePledgeStage';
import { EditorialStoriesShelf } from '../components/EditorialStoriesShelf';
import { MotionShowcaseSections } from '../components/MotionShowcaseSections';
import { LandingEditorialMotion } from '../components/LandingEditorialMotion';
import privacyTypography from './PrivacyTypography.module.css';
import { StatusSnapshotIllustration, StatusWritingIllustration } from '../components/StatusWritingIllustration';
import { useLocale } from '../context/hooks';
import landingRedesignHtml from './landing-redesign-body.html?raw';
import {
  NotFoundIllustration,
} from '../components/EditorialIllustrations';
import { Button } from '../components/ui/Button';
import { Field, Input, Textarea } from '../components/ui/Field';
import { Badge, Skeleton } from '../components/ui/Primitives';
import { ContactRoleSelect } from '../components/ContactRoleSelect';
import { RequestAccessScene } from '../components/RequestAccessScene';
import { EditorialChapter, EditorialHero } from '../components/EditorialDesk';
import { EditorialMotionArtwork } from '../components/EditorialMotion';
import { BoundaryStudy, HandoffStudy } from '../components/SuppliedEditorialArt';
import { useEditorialReveals } from '../components/useEditorialReveals';




// Hero desk-stage data (ported from the reference concept: 5 domains x ES/FR/AR).
type HeroTerm = { src: string; dst: string; note: string; rtl?: boolean };
type HeroDomain = {
  tint: string;
  copy: string;
  pill: string;
  heading: string;
  checklist: { label: string; tag: string; done: boolean }[];
  terms: Record<'ES' | 'FR' | 'AR', HeroTerm[]>;
};

const HERO_DOMAINS: Record<string, HeroDomain> = {
  medical: {
    tint: '#EAEFE8',
    copy: 'Review case terminology, confirm assignment details and check your device before a clinical session. Accuracy and professional judgment remain yours.',
    pill: 'Clinical Brief',
    heading: 'Cardiology & Triage',
    checklist: [
      { label: 'Review informed consent', tag: 'Glossary', done: true },
      { label: 'Confirm HIPAA rules', tag: 'Privacy', done: true },
      { label: 'Run local mic check', tag: 'Audio', done: false },
      { label: 'Verify clinic time offset', tag: 'UTC', done: false },
    ],
    terms: {
      ES: [
        { src: 'Informed consent', dst: 'Consentimiento informado', note: 'Formal register (usted) · Verified before patient intake.' },
        { src: 'Outpatient referral', dst: 'Derivación ambulatoria', note: 'Clinic discharge phrasing · Confirmed with cardiology desk.' },
        { src: 'Acute chest pain', dst: 'Dolor torácico agudo', note: "High-priority triage cue · Pair with plain 'dolor fuerte en el pecho'." },
      ],
      FR: [
        { src: 'Informed consent', dst: 'Consentement éclairé', note: 'Formal register (vous) · Verified before patient intake.' },
        { src: 'Outpatient referral', dst: 'Orientation ambulatoire', note: 'Clinic discharge phrasing · Confirmed with cardiology desk.' },
        { src: 'Acute chest pain', dst: 'Douleur thoracique aiguë', note: 'High-priority triage cue · Direct clinical equivalent.' },
      ],
      AR: [
        { src: 'Informed consent', dst: 'الموافقة المستنيرة', note: 'Formal clinical register · Verified before patient intake.', rtl: true },
        { src: 'Outpatient referral', dst: 'إحالة للعيادة الخارجية', note: 'Clinic discharge phrasing · Confirmed with cardiology desk.', rtl: true },
        { src: 'Acute chest pain', dst: 'ألم حاد في الصدر', note: 'High-priority triage cue · Clear patient-facing phrasing.', rtl: true },
      ],
    },
  },
  legal: {
    tint: '#EFECE6',
    copy: 'Stage sworn oaths, exhibit indices, and procedural objections offline before stepping into chambers. Every nuance stays anchored to the record.',
    pill: 'Legal Brief',
    heading: 'Arraignment & Objections',
    checklist: [
      { label: 'Stage Exhibit B-14 index', tag: 'Exhibits', done: true },
      { label: 'Verify sworn oath phrasing', tag: 'Oath', done: true },
      { label: 'Check courtroom headset', tag: 'Audio', done: false },
      { label: 'Confirm consecutive mode', tag: 'Bench', done: false },
    ],
    terms: {
      ES: [
        { src: 'Hearsay objection', dst: 'Objeción por prueba de oídas', note: 'Courtroom standard · Deliver immediately on bench pause.' },
        { src: 'Sworn testimony', dst: 'Testimonio bajo juramento', note: 'Formal register (usted) · Verified against court glossary.' },
        { src: 'Motion for continuance', dst: 'Solicitud de aplazamiento', note: 'Procedural filing · Confirmed before calendar call.' },
      ],
      FR: [
        { src: 'Hearsay objection', dst: 'Objection pour ouï-dire', note: 'Courtroom standard · Deliver immediately on bench pause.' },
        { src: 'Sworn testimony', dst: 'Témoignage sous serment', note: 'Formal register (vous) · Verified against court glossary.' },
        { src: 'Motion for continuance', dst: 'Demande de renvoi', note: 'Procedural filing · Confirmed before calendar call.' },
      ],
      AR: [
        { src: 'Hearsay objection', dst: 'اعتراض شهادة سماعية', note: 'Courtroom standard · Verified against judicial glossary.', rtl: true },
        { src: 'Sworn testimony', dst: 'شهادة تحت القسم', note: 'Formal legal register · Confirmed before hearing.', rtl: true },
        { src: 'Motion for continuance', dst: 'طلب تأجيل الجلسة', note: 'Procedural filing · Staged for consecutive mode.', rtl: true },
      ],
    },
  },
  executive: {
    tint: '#E8EDF4',
    copy: 'Align quarterly terms, deal acronyms, and board speaker names privately on your desk before high-stakes negotiations begin.',
    pill: 'Executive Brief',
    heading: 'Board & M&A Review',
    checklist: [
      { label: 'Review Q4 financial acronyms', tag: 'Glossary', done: true },
      { label: 'Confirm NDA local-only lock', tag: 'Privacy', done: true },
      { label: 'Test direct-monitor gain', tag: 'Audio', done: false },
      { label: 'Sync Zurich ↔ New York', tag: 'UTC', done: false },
    ],
    terms: {
      ES: [
        { src: 'Binding term sheet', dst: 'Acuerdo vinculante', note: 'Board register · Verified with deal counsel notes.' },
        { src: 'Operating margin', dst: 'Margen operativo', note: 'Financial brief · Keep figures verbatim.' },
        { src: 'Earn-out milestone', dst: 'Hito de pago contingente', note: 'M&A phrasing · Staged for Q&A session.' },
      ],
      FR: [
        { src: 'Binding term sheet', dst: "Lettre d'intention ferme", note: 'Board register · Verified with deal counsel notes.' },
        { src: 'Operating margin', dst: 'Marge opérationnelle', note: 'Financial brief · Keep figures verbatim.' },
        { src: 'Earn-out milestone', dst: 'Clause de complément de prix', note: 'M&A phrasing · Staged for Q&A session.' },
      ],
      AR: [
        { src: 'Binding term sheet', dst: 'اتفاقية شروط ملزمة', note: 'Board register · Verified with deal counsel notes.', rtl: true },
        { src: 'Operating margin', dst: 'هامش التشغيل', note: 'Financial brief · Keep figures verbatim.', rtl: true },
        { src: 'Earn-out milestone', dst: 'دفعة مشروطة بالأداء', note: 'M&A phrasing · Staged for Q&A session.', rtl: true },
      ],
    },
  },
  community: {
    tint: '#F4ECE8',
    copy: 'Keep school, housing, and public-service terms clear and human so families feel understood without bureaucratic friction.',
    pill: 'Community Brief',
    heading: 'Housing & Family Intake',
    checklist: [
      { label: 'Stage tenant rights terms', tag: 'Glossary', done: true },
      { label: 'Verify plain-language cues', tag: 'Register', done: false },
      { label: 'Check local desk notes', tag: 'Privacy', done: true },
      { label: 'Confirm intake room slot', tag: 'Shift', done: false },
    ],
    terms: {
      ES: [
        { src: 'Lease renewal notice', dst: 'Aviso de renovación de contrato', note: 'Plain warm register · Keep phrasing accessible.' },
        { src: 'Utility assistance', dst: 'Ayuda para servicios básicos', note: 'Municipal intake · Verified local agency phrasing.' },
        { src: 'Guardian consent', dst: 'Autorización del tutor legal', note: 'School & family services · Confirmed before intake.' },
      ],
      FR: [
        { src: 'Lease renewal notice', dst: 'Avis de renouvellement de bail', note: 'Plain warm register · Keep phrasing accessible.' },
        { src: 'Utility assistance', dst: "Aide aux factures d'énergie", note: 'Municipal intake · Verified local agency phrasing.' },
        { src: 'Guardian consent', dst: 'Accord du représentant légal', note: 'School & family services · Confirmed before intake.' },
      ],
      AR: [
        { src: 'Lease renewal notice', dst: 'إشعار تجديد عقد الإيجار', note: 'Plain warm register · Keep phrasing accessible.', rtl: true },
        { src: 'Utility assistance', dst: 'مساعدة فواتير الخدمات', note: 'Municipal intake · Verified local agency phrasing.', rtl: true },
        { src: 'Guardian consent', dst: 'موافقة ولي الأمر', note: 'School & family services · Confirmed before intake.', rtl: true },
      ],
    },
  },
  conference: {
    tint: '#ECEAF3',
    copy: 'Prepare keynote terminology, panelist names, and relay handover cues cleanly inside your booth before the opening gavel.',
    pill: 'Booth Brief',
    heading: 'Climate Summit Keynote',
    checklist: [
      { label: 'Verify panelist pronunciations', tag: 'Names', done: true },
      { label: 'Stage relay handover cue', tag: 'Booth', done: true },
      { label: 'Confirm 48 kHz console feed', tag: 'Audio', done: false },
      { label: 'Pin keynote deck terms', tag: 'Glossary', done: false },
    ],
    terms: {
      ES: [
        { src: 'Grid decarbonization', dst: 'Descarbonización de la red', note: 'Simultaneous booth · Concise phrasing for fast delivery.' },
        { src: 'Carbon border tariff', dst: 'Arancel fronterizo al carbono', note: 'Policy keynote · Verified against EU summit glossary.' },
        { src: 'Just energy transition', dst: 'Transición energética justa', note: 'Opening plenary · Standard multilateral phrasing.' },
      ],
      FR: [
        { src: 'Grid decarbonization', dst: 'Décarbonation du réseau', note: 'Simultaneous booth · Concise phrasing for fast delivery.' },
        { src: 'Carbon border tariff', dst: 'Taxe carbone aux frontières', note: 'Policy keynote · Verified against EU summit glossary.' },
        { src: 'Just energy transition', dst: 'Transition énergétique juste', note: 'Opening plenary · Standard multilateral phrasing.' },
      ],
      AR: [
        { src: 'Grid decarbonization', dst: 'إزالة الكربون من الشبكة', note: 'Simultaneous booth · Concise phrasing for fast delivery.', rtl: true },
        { src: 'Carbon border tariff', dst: 'تعريفة الكربون الحدودية', note: 'Policy keynote · Verified against summit glossary.', rtl: true },
        { src: 'Just energy transition', dst: 'التحول العادل للطاقة', note: 'Opening plenary · Standard multilateral phrasing.', rtl: true },
      ],
    },
  },
};

export function HomePage() {
  return <LandingRedesign />;
}


function LandingRedesign() {
  // Landing typography (Instrument Serif / Instrument Sans / DM Mono) is
  // self-hosted: the families are imported from @fontsource in src/index.css,
  // so no runtime stylesheet is injected from a third-party origin (CSP:
  // style-src 'self').

  // Preview on hover, touch or scroll, while keeping native click and keyboard behavior.
  useEffect(() => {
    const workflow = document.querySelector<HTMLElement>('.vox-landing-redesign .workflow');
    if (!workflow) return;
    const labels = Array.from(workflow.querySelectorAll<HTMLLabelElement>('.workflow__step'));
    const list = workflow.querySelector<HTMLElement>('.workflow__list');
    const art = workflow.querySelector<HTMLElement>('.workflow__art');
    const selectLabel = (label: HTMLLabelElement | null) => {
      const input = label?.control;
      if (input instanceof HTMLInputElement && !input.checked) {
        input.checked = true;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    };
    const selectTarget = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !workflow.contains(event.target)) return;
      const label = event.target.closest<HTMLLabelElement>('.workflow__step');
      if (label) selectLabel(label);
    };
    let mousePosition: { x: number; y: number } | null = null;
    let keyboardActive = false;
    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && !keyboardActive) selectTarget(event);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      if (keyboardActive && !event.movementX && !event.movementY) return;
      keyboardActive = false;
      mousePosition = { x: event.clientX, y: event.clientY };
      selectTarget(event);
    };
    const onPointerLeave = () => { mousePosition = null; };
    const onKeyDown = (event: KeyboardEvent) => {
      mousePosition = null;
      if (event.target instanceof HTMLInputElement && workflow.contains(event.target)
        && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', ' '].includes(event.key)) {
        keyboardActive = true;
      } else if (['PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
        keyboardActive = false;
      }
    };
    const onUserScrollIntent = () => { keyboardActive = false; };
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || event.pointerType === 'pen') selectTarget(event);
    };
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        if (!list || keyboardActive) return;
        const workflowBounds = workflow.getBoundingClientRect();
        if (workflowBounds.bottom < 0 || workflowBounds.top > window.innerHeight) return;
        // The word under the cursor takes priority over the scroll reading line.
        const underMouse = mousePosition && document.elementFromPoint(mousePosition.x, mousePosition.y);
        const hoveredLabel = underMouse?.closest<HTMLLabelElement>('.workflow__step');
        if (hoveredLabel && workflow.contains(hoveredLabel)) {
          selectLabel(hoveredLabel);
          return;
        }
        const artBottom = art && getComputedStyle(art).getPropertyValue('--workflow-compact').trim() === '1'
          ? Math.min(window.innerHeight, 84 + art.offsetHeight) : 0;
        const line = artBottom + (window.innerHeight - artBottom) * 0.5;
        const bounds = list.getBoundingClientRect();
        if (line < bounds.top || line > bounds.bottom) return;
        const label = labels.find((item) => {
          const rect = item.getBoundingClientRect();
          return rect.top <= line && rect.bottom >= line;
        });
        if (label) selectLabel(label);
      });
    };
    workflow.addEventListener('pointerover', onPointerOver);
    workflow.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('pointerdown', onUserScrollIntent, { passive: true });
    window.addEventListener('wheel', onUserScrollIntent, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      workflow.removeEventListener('pointerover', onPointerOver);
      workflow.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerdown', onUserScrollIntent);
      window.removeEventListener('wheel', onUserScrollIntent);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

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
      const choice = root.querySelector<HTMLInputElement>(`#workspace-${key}`);
      if (choice) choice.checked = true;
    };
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, []);

  // Keep native tap/keyboard behavior, and add desktop hover and dismissal.
  useEffect(() => {
    const nav = document.querySelector<HTMLElement>('.vox-landing-redesign > nav');
    if (!nav) return;
    const details = Array.from(nav.querySelectorAll<HTMLDetailsElement>('.nav-choice, .nav-mobile'));
    const choices = Array.from(nav.querySelectorAll<HTMLDetailsElement>('.nav-choice'));
    const navWrap = nav.querySelector<HTMLElement>('.navw');
    let hoverOpened: HTMLDetailsElement | null = null;
    let closeTimer: number | undefined;
    const cancelClose = () => { if (closeTimer !== undefined) window.clearTimeout(closeTimer); closeTimer = undefined; };
    const onChoiceEnter = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      delete nav.dataset.pointerMode;
      cancelClose();
      const choice = event.currentTarget as HTMLDetailsElement;
      if (!choice.open) {
        details.forEach((item) => { if (item !== choice) item.open = false; });
        choice.open = true;
        hoverOpened = choice;
      }
    };
    const onNavLeave = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      cancelClose();
      closeTimer = window.setTimeout(() => {
        if (hoverOpened) hoverOpened.open = false;
        hoverOpened = null;
      }, 220);
    };
    const onNavEnter = (event: PointerEvent) => { if (event.pointerType === 'mouse') cancelClose(); };
    const onSummaryClick = (event: MouseEvent) => {
      if (event.detail === 0 || !(event.target instanceof Element)) return;
      const summary = event.target.closest('summary');
      const choice = summary?.parentElement;
      // A click following hover pins the panel instead of immediately closing it.
      if (choice && choice === hoverOpened) { event.preventDefault(); hoverOpened = null; }
    };
    choices.forEach((choice) => choice.addEventListener('pointerenter', onChoiceEnter));
    navWrap?.addEventListener('pointerenter', onNavEnter);
    navWrap?.addEventListener('pointerleave', onNavLeave);
    nav.addEventListener('click', onSummaryClick);
    const onToggle = (event: Event) => {
      const opened = event.target;
      if (!(opened instanceof HTMLDetailsElement) || !opened.open || !details.includes(opened)) return;
      details.forEach((item) => { if (item !== opened) item.open = false; });
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && nav.contains(event.target)) {
        if (event.pointerType === 'touch' || event.pointerType === 'pen') nav.dataset.pointerMode = 'touch';
        else if (event.pointerType === 'mouse') delete nav.dataset.pointerMode;
      }
      if (event.target instanceof Node && !nav.contains(event.target)) {
        details.forEach((item) => { item.open = false; });
        hoverOpened = null;
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const open = details.find((item) => item.open);
      if (open) { open.open = false; hoverOpened = null; open.querySelector<HTMLElement>('summary')?.focus(); }
    };
    nav.addEventListener('toggle', onToggle, true);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelClose();
      choices.forEach((choice) => choice.removeEventListener('pointerenter', onChoiceEnter));
      navWrap?.removeEventListener('pointerenter', onNavEnter);
      navWrap?.removeEventListener('pointerleave', onNavLeave);
      nav.removeEventListener('click', onSummaryClick);
      nav.removeEventListener('toggle', onToggle, true);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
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

    // Hero desk-stage: 5-domain switcher, EN<->ES/FR/AR brief, tactile sheets.
    const heroDesk = root.querySelector<HTMLElement>('#heroDeskStage');
    const heroDomainBar = root.querySelector<HTMLElement>('#heroDomainBar');
    const heroDomainPillBg = root.querySelector<HTMLElement>('#heroDomainPillBg');
    const heroDomainCopy = root.querySelector<HTMLElement>('#heroDomainCopy');
    const heroPrepSheet = root.querySelector<HTMLElement>('#heroPrepSheet');
    const heroPrepList = root.querySelector<HTMLElement>('#heroPrepList');
    const heroPrepProgress = root.querySelector<HTMLElement>('#heroPrepProgress');
    const heroBriefCard = root.querySelector<HTMLElement>('#heroBriefCard');
    const heroBriefPill = root.querySelector<HTMLElement>('#heroBriefPill');
    const heroBriefHeading = root.querySelector<HTMLElement>('#heroBriefHeading');
    const heroBriefTerms = root.querySelector<HTMLElement>('#heroBriefTerms');
    const heroBriefNoteText = root.querySelector<HTMLElement>('#heroBriefNoteText');
    const heroToastEl = root.querySelector<HTMLElement>('#heroToast');
    if (heroDesk && heroDomainBar && heroDomainPillBg && heroDomainCopy && heroPrepSheet && heroPrepList && heroPrepProgress && heroBriefCard && heroBriefPill && heroBriefHeading && heroBriefTerms && heroBriefNoteText && heroToastEl) {
      const domainBtns = Array.from(heroDomainBar.querySelectorAll<HTMLElement>('.hs-domain-btn'));
      const langBtns = Array.from(root.querySelectorAll<HTMLElement>('#heroLangSwitch .hs-lang-btn'));
      let activeDomain = 'medical';
      let activeLang: 'ES' | 'FR' | 'AR' = 'ES';
      let selectedTermIdx = 0;
      let toastTimer: number | undefined;
      // Mutable checklist copies so toggles persist per domain.
      const checklists: Record<string, { label: string; tag: string; done: boolean }[]> = {};
      for (const [key, domain] of Object.entries(HERO_DOMAINS)) {
        checklists[key] = domain.checklist.map((item) => ({ ...item }));
      }
      const showHeroToast = (msg: string) => {
        heroToastEl.textContent = msg;
        heroToastEl.classList.add('is-shown');
        if (toastTimer) window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => heroToastEl.classList.remove('is-shown'), 2200);
      };
      const positionDomainPill = () => {
        const activeBtn = domainBtns.find((b) => b.dataset.domain === activeDomain) ?? domainBtns[0];
        if (!activeBtn) return;
        const barRect = heroDomainBar.getBoundingClientRect();
        const r = activeBtn.getBoundingClientRect();
        heroDomainPillBg.style.width = `${r.width}px`;
        heroDomainPillBg.style.transform = `translateX(${r.left - barRect.left - 4}px)`;
      };
      const focusSheet = (which: 'prep' | 'brief') => {
        heroPrepSheet.classList.toggle('is-front', which === 'prep');
        heroBriefCard.classList.toggle('is-front', which === 'brief');
      };
      const renderHero = () => {
        const domain = HERO_DOMAINS[activeDomain];
        heroDesk.style.setProperty('--stage-tint', domain.tint);
        heroDomainCopy.textContent = domain.copy;
        heroBriefPill.textContent = domain.pill;
        heroBriefHeading.textContent = domain.heading;
        const checklist = checklists[activeDomain];
        heroPrepList.innerHTML = '';
        let doneCount = 0;
        checklist.forEach((item) => {
          if (item.done) doneCount += 1;
          const row = document.createElement('button');
          row.type = 'button';
          row.className = `hs-prep-row${item.done ? ' is-done' : ''}`;
          row.setAttribute('aria-pressed', String(item.done));
          row.innerHTML = `
            <span class="hs-prep-left">
              <span class="hs-chk-box" aria-hidden="true"><svg viewBox="0 0 16 16"><polyline points="3.2 8.4 6.6 11.6 12.8 4.6"/></svg></span>
              <span class="hs-prep-txt"></span>
            </span>
            <span class="hs-prep-tag"></span>`;
          row.querySelector('.hs-prep-txt')!.textContent = item.label;
          row.querySelector('.hs-prep-tag')!.textContent = item.tag;
          row.addEventListener('click', (e) => {
            e.stopPropagation();
            item.done = !item.done;
            focusSheet('prep');
            renderHero();
          });
          heroPrepList.appendChild(row);
        });
        heroPrepProgress.textContent = `${doneCount} of ${checklist.length} settled`;
        const list = domain.terms[activeLang] ?? domain.terms.ES;
        if (selectedTermIdx >= list.length) selectedTermIdx = 0;
        heroBriefTerms.innerHTML = '';
        list.forEach((term, idx) => {
          const row = document.createElement('button');
          row.type = 'button';
          row.className = `hs-term-row${idx === selectedTermIdx ? ' is-selected' : ''}`;
          row.setAttribute('aria-pressed', String(idx === selectedTermIdx));
          const src = document.createElement('span');
          src.className = 'hs-term-src';
          src.textContent = term.src;
          const dst = document.createElement('span');
          dst.className = 'hs-term-dst';
          if (term.rtl) dst.dir = 'rtl';
          dst.textContent = term.dst;
          row.append(src, dst);
          row.addEventListener('click', (e) => {
            e.stopPropagation();
            selectedTermIdx = idx;
            focusSheet('brief');
            renderHero();
          });
          heroBriefTerms.appendChild(row);
        });
        heroBriefNoteText.textContent = list[selectedTermIdx].note;
      };
      const setDomain = (dom: string) => {
        activeDomain = dom;
        selectedTermIdx = 0;
        domainBtns.forEach((b) => {
          const on = b.dataset.domain === dom;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        positionDomainPill();
        focusSheet('brief');
        renderHero();
      };
      const onDomainClick = (e: Event) => setDomain((e.currentTarget as HTMLElement).dataset.domain ?? 'medical');
      domainBtns.forEach((b) => b.addEventListener('click', onDomainClick));
      const onLangClick = (e: Event) => {
        const btn = e.currentTarget as HTMLElement;
        e.stopPropagation();
        activeLang = (btn.dataset.lang as 'ES' | 'FR' | 'AR') ?? 'ES';
        langBtns.forEach((x) => x.classList.toggle('is-active', x === btn));
        renderHero();
      };
      langBtns.forEach((b) => b.addEventListener('click', onLangClick));
      heroPrepSheet.addEventListener('click', () => focusSheet('prep'));
      heroBriefCard.addEventListener('click', () => focusSheet('brief'));
      root.querySelectorAll<HTMLElement>('.hs-pillar').forEach((pillar) => {
        pillar.addEventListener('click', () => {
          focusSheet((pillar.dataset.focus as 'prep' | 'brief') ?? 'brief');
          showHeroToast(`${pillar.textContent.trim()} · active on your local desk`);
        });
      });
      const onDeskPointerMove = (e: PointerEvent) => {
        if (reduceMotion?.matches) return;
        const r = heroDesk.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        heroPrepSheet.style.transform = `translate3d(${(nx * -8).toFixed(1)}px, ${(ny * -7).toFixed(1)}px, 0)`;
        heroBriefCard.style.transform = `translate3d(${(nx * 10).toFixed(1)}px, ${(ny * 8).toFixed(1)}px, 0)`;
      };
      const onDeskPointerLeave = () => {
        heroPrepSheet.style.transform = '';
        heroBriefCard.style.transform = '';
      };
      heroDesk.addEventListener('pointermove', onDeskPointerMove);
      heroDesk.addEventListener('pointerleave', onDeskPointerLeave);
      window.addEventListener('resize', positionDomainPill);
      renderHero();
      requestAnimationFrame(positionDomainPill);
      cleanups.push(() => {
        domainBtns.forEach((b) => b.removeEventListener('click', onDomainClick));
        langBtns.forEach((b) => b.removeEventListener('click', onLangClick));
        heroDesk.removeEventListener('pointermove', onDeskPointerMove);
        heroDesk.removeEventListener('pointerleave', onDeskPointerLeave);
        window.removeEventListener('resize', positionDomainPill);
        if (toastTimer) window.clearTimeout(toastTimer);
      });
    }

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

    // Append additional landing FAQ items (05–07) without editing raw landing HTML.
    const faqList = root.querySelector<HTMLElement>('#faq .qs');
    if (faqList && !faqList.querySelector('[data-vr-extra-faq]')) {
      const extraFaqs = [
        {
          num: '05',
          q: 'Is VoxRelay free for interpreters, and how do organizations get access?',
          a: 'Personal workspaces are free for independent interpreters. Clinics and language teams request organization access through the contact form so access and confidentiality rules can be configured around their workflow.',
        },
        {
          num: '06',
          q: 'Where are my glossaries and notes stored, and can I export them?',
          a: 'Microphone and device checks run strictly in your browser with no audio uploaded. You can export your glossaries and assignment records, inspect active device sessions, sign out everywhere, or remove records cleanly from workspace settings.',
        },
        {
          num: '07',
          q: 'Does VoxRelay support right-to-left and non-Latin scripts?',
          a: 'Yes. VoxRelay supports side-by-side Latin and non-Latin typography — including English, French, Spanish, German, Arabic (RTL), and Bengali — with English and Arabic interface switching built into the workspace.',
        },
      ];
      const appended: HTMLElement[] = [];
      extraFaqs.forEach(({ num, q, a }) => {
        const row = document.createElement('div');
        row.className = 'q';
        row.dataset.vrExtraFaq = num;

        const btn = document.createElement('button');
        btn.setAttribute('aria-expanded', 'false');

        const n = document.createElement('span');
        n.className = 'mono';
        n.textContent = num;

        const qt = document.createElement('span');
        qt.className = 'qt';
        qt.textContent = q;

        const icon = document.createElement('i');
        btn.append(n, qt, icon);

        const ans = document.createElement('div');
        ans.className = 'a';
        const inner = document.createElement('div');
        const p = document.createElement('p');
        p.textContent = a;
        inner.append(p);
        ans.append(inner);

        row.append(btn, ans);
        faqList.append(row);
        appended.push(row);
      });
      cleanups.push(() => {
        appended.forEach((node) => node.remove());
      });
    }

    // FAQ accordion
    root.querySelectorAll<HTMLButtonElement>('.q button').forEach((b) => {
      const onClick = () => {
        const parent = b.parentElement;
        if (!parent) return;
        const o = parent.classList.toggle('open');
        b.setAttribute('aria-expanded', o ? 'true' : 'false');
      };
      b.addEventListener('click', onClick);
      cleanups.push(() => b.removeEventListener('click', onClick));
    });

    // Scroll reveal
    const reduce = reduceMotion && reduceMotion.matches;
    if (!reduce && typeof IntersectionObserver === 'function') {
      const io = new IntersectionObserver((es) => {
        es.forEach((e) => { if (e.isIntersecting) { (e.target as HTMLElement).classList.add('on'); io.unobserve(e.target); } });
      }, { threshold: 0.12 });
      root.querySelectorAll('section h2,section .mono,.three>div,.fc,.pane,.q,.fg>div,.two>div').forEach((el) => {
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
  const [pledgeSlot, setPledgeSlot] = useState<HTMLElement | null>(null);
  const [storiesSlot, setStoriesSlot] = useState<HTMLElement | null>(null);
  const [motionSlot, setMotionSlot] = useState<HTMLElement | null>(null);
  const [footerMarkSlot, setFooterMarkSlot] = useState<HTMLElement | null>(null);

  // Mount progressive, non-breaking editorial enhancements (CraftFolioChapters,
  // HeidiCapabilityDrum, hero inline category chips, reading spotlight,
  // GlossaryCaptureStage, PromisePledgeStage, and monumental horizon footer
  // wordmark) without mutating landing-redesign-body.html.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const cleanups: Array<() => void> = [];

    // Reference material (03 / Inside the workspace): white wash over #fcfcfd.
    // Painted inline so the section backgrounds match even if a stylesheet
    // copy is stale — inline style outranks every cascade rule. Cards keep
    // their own colours; only section wrappers get this treatment.
    const SECTION_MATERIAL = '#FAF9F6';
    root.querySelectorAll<HTMLElement>('#purpose, #interpreters, #showcase, #clear, #faq, .paper').forEach((el) => {
      el.style.background = SECTION_MATERIAL;
      el.style.backgroundColor = SECTION_MATERIAL;
    });
    root.querySelectorAll<HTMLElement>('#clear .bounds').forEach((el) => {
      el.style.background = SECTION_MATERIAL;
      el.style.backgroundColor = SECTION_MATERIAL;
    });

    // CraftFolioChapters sits below #purpose (the belief statement) and above
    // 01 / Session preparation — the chapters demonstrate the thesis, they do
    // not precede it.
    const purpose = root.querySelector<HTMLElement>('#purpose');
    if (purpose) {
      const existingCraft = root.querySelector<HTMLElement>('[data-vr-craft-slot="true"]');
      const crSlot = existingCraft ?? document.createElement('div');
      crSlot.dataset.vrCraftSlot = 'true';
      if (!existingCraft) {
        purpose.insertAdjacentElement('afterend', crSlot);
      }
      setCraftSlot(crSlot);
      cleanups.push(() => {
        crSlot.remove();
        setCraftSlot(null);
      });
    }

    const showcase = root.querySelector<HTMLElement>('#showcase');
    if (showcase) {
      // Prep Brief Studio + Live Recall sit mid-page, right after #showcase,
      // so visitors meet them without scrolling to the foot of the page.
      const existingMotion = root.querySelector<HTMLElement>('[data-vr-motion-slot="true"]');
      const mSlot = existingMotion ?? document.createElement('div');
      mSlot.dataset.vrMotionSlot = 'true';
      if (!existingMotion) {
        showcase.insertAdjacentElement('afterend', mSlot);
      }
      setMotionSlot(mSlot);
      cleanups.push(() => {
        mSlot.remove();
        setMotionSlot(null);
      });

      const existingDrum = root.querySelector<HTMLElement>('[data-vr-drum-slot="true"]');
      const dSlot = existingDrum ?? document.createElement('div');
      dSlot.dataset.vrDrumSlot = 'true';
      if (!existingDrum) {
        mSlot.insertAdjacentElement('afterend', dSlot);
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

    const clearSection = root.querySelector<HTMLElement>('#clear');
    if (clearSection) {
      const existingPledge = root.querySelector<HTMLElement>('[data-vr-pledge-slot="true"]');
      const pSlot = existingPledge ?? document.createElement('div');
      pSlot.dataset.vrPledgeSlot = 'true';
      if (!existingPledge) {
        clearSection.insertAdjacentElement('afterend', pSlot);
      }
      setPledgeSlot(pSlot);
      cleanups.push(() => {
        pSlot.remove();
        setPledgeSlot(null);
      });

      const existingStories = root.querySelector<HTMLElement>('[data-vr-stories-slot="true"]');
      const stSlot = existingStories ?? document.createElement('div');
      stSlot.dataset.vrStoriesSlot = 'true';
      if (!existingStories) {
        pSlot.insertAdjacentElement('afterend', stSlot);
      }
      setStoriesSlot(stSlot);
      cleanups.push(() => {
        stSlot.remove();
        setStoriesSlot(null);
      });
    }

    // Inject quiet architectural studio atmosphere into #top.hero (zero edits to raw HTML).
    const heroEl = root.querySelector<HTMLElement>('#top.hero');
    if (heroEl && !heroEl.querySelector('.vr-hero-studio')) {
      const studio = document.createElement('div');
      studio.className = 'vr-hero-studio';
      studio.setAttribute('aria-hidden', 'true');
      studio.innerHTML = [
        '<div class="vr-hero-studio__dots"></div>',
        '<div class="vr-hero-studio__spot"></div>',
        '<svg class="vr-hero-studio__geo" viewBox="0 0 1440 760" preserveAspectRatio="xMidYMid slice" fill="none" focusable="false">',
        '  <g stroke="rgba(15,23,42,0.05)" stroke-width="1">',
        '    <circle cx="720" cy="300" r="240" />',
        '    <circle cx="720" cy="300" r="360" stroke-dasharray="3 9" />',
        '    <circle cx="720" cy="300" r="490" />',
        '    <circle cx="720" cy="300" r="640" stroke="rgba(15,23,42,0.032)" />',
        '    <line x1="160" y1="300" x2="1280" y2="300" stroke="rgba(15,23,42,0.036)" />',
        '    <line x1="720" y1="40" x2="720" y2="560" stroke="rgba(15,23,42,0.036)" />',
        '  </g>',
        '  <g class="vr-hero-studio__ticks" stroke="rgba(15,23,42,0.16)" stroke-width="1">',
        '    <line x1="355" y1="300" x2="365" y2="300" />',
        '    <line x1="1075" y1="300" x2="1085" y2="300" />',
        '    <line x1="720" y1="55" x2="720" y2="65" />',
        '    <line x1="720" y1="535" x2="720" y2="545" />',
        '  </g>',
        '  <g class="vr-hero-studio__orbit">',
        '    <circle cx="1080" cy="300" r="3.2" fill="#c44d2d" />',
        '    <circle cx="1080" cy="300" r="9" fill="none" stroke="rgba(196,77,45,0.28)" stroke-width="1" />',
        '  </g>',
        '  <g class="vr-hero-studio__waves" stroke-linecap="round">',
        '    <path class="vr-hero-wave vr-hero-wave--a" d="M-40 538 C200 500, 420 572, 720 538 C1020 504, 1240 568, 1480 538" stroke="rgba(15,23,42,0.068)" stroke-width="1.1" />',
        '    <path class="vr-hero-wave vr-hero-wave--b" d="M-40 546 C220 582, 460 510, 720 546 C980 582, 1220 512, 1480 546" stroke="rgba(196,77,45,0.18)" stroke-width="1.1" />',
        '  </g>',
        '</svg>',
        '<div class="vr-cosmos-orbit">',
        '  <span class="vr-orb vr-orb--fg vr-orb--1"><span class="vr-orb__float"><img src="/images/opening-prep-room.jpg" alt="" decoding="async" /></span></span>',
        '  <span class="vr-orb vr-orb--fg vr-orb--2"><span class="vr-orb__float"><img src="/images/editorial-ink/listen.webp" alt="" decoding="async" /></span></span>',
        '  <span class="vr-orb vr-orb--fg vr-orb--3"><span class="vr-orb__float"><img src="/images/horizon-hills.jpg" alt="" decoding="async" /></span></span>',
        '  <span class="vr-orb vr-orb--fg vr-orb--4"><span class="vr-orb__float"><img src="/images/editorial-pages/interpreter-desk.webp" alt="" decoding="async" /></span></span>',
        '  <span class="vr-orb vr-orb--fg vr-orb--5"><span class="vr-orb__float"><img src="/images/editorial-ink/prepare.webp" alt="" decoding="async" /></span></span>',
        '  <span class="vr-orb vr-orb--fg vr-orb--6"><span class="vr-orb__float"><img src="/images/editorial-pages/chapter-prepare.webp" alt="" decoding="async" /></span></span>',
        '  <span class="vr-orb vr-orb--bg vr-orb--7"><span class="vr-orb__float"><img src="/images/session-preparation/legal-editorial.webp" alt="" decoding="async" /></span></span>',
        '  <span class="vr-orb vr-orb--bg vr-orb--8"><span class="vr-orb__float"><img src="/images/session-preparation/medical-editorial.webp" alt="" decoding="async" /></span></span>',
        '  <span class="vr-orb vr-orb--bg vr-orb--9"><span class="vr-orb__float"><img src="/images/editorial-ink/two-perspectives.webp" alt="" decoding="async" /></span></span>',
        '  <span class="vr-orb vr-orb--bg vr-orb--10"><span class="vr-orb__float"><img src="/images/editorial-ink/working-together.webp" alt="" decoding="async" /></span></span>',
        '</div>',
      ].join('');
      heroEl.prepend(studio);

      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      let raf = 0;
      const onMove = (e: PointerEvent) => {
        if (reduced || e.pointerType !== 'mouse' || raf) return;
        const { clientX, clientY } = e;
        raf = window.requestAnimationFrame(() => {
          raf = 0;
          const r = heroEl.getBoundingClientRect();
          if (!r.width || !r.height) return;
          const rx = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
          const ry = Math.max(0, Math.min(1, (clientY - r.top) / r.height));
          studio.style.setProperty('--hx', `${(rx * 100).toFixed(1)}%`);
          studio.style.setProperty('--hy', `${(ry * 100).toFixed(1)}%`);
          studio.style.setProperty('--nx', ((rx - 0.5) * 2).toFixed(3));
          studio.style.setProperty('--ny', ((ry - 0.5) * 2).toFixed(3));
        });
      };
      const onLeave = () => {
        studio.style.setProperty('--hx', '50%');
        studio.style.setProperty('--hy', '36%');
        studio.style.setProperty('--nx', '0');
        studio.style.setProperty('--ny', '0');
      };
      heroEl.addEventListener('pointermove', onMove, { passive: true });
      heroEl.addEventListener('pointerleave', onLeave);
      cleanups.push(() => {
        if (raf) window.cancelAnimationFrame(raf);
        heroEl.removeEventListener('pointermove', onMove);
        heroEl.removeEventListener('pointerleave', onLeave);
        studio.remove();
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
      {craftSlot ? createPortal(<CraftFolioChapters />, craftSlot) : null}
      {drumSlot ? createPortal(<HeidiCapabilityDrum />, drumSlot) : null}
      {deskSlot ? createPortal(<DeskShowcaseTabs />, deskSlot) : null}
      {captureSlot ? createPortal(<GlossaryCaptureStage />, captureSlot) : null}
      {pledgeSlot ? createPortal(<PromisePledgeStage />, pledgeSlot) : null}
      {storiesSlot ? createPortal(<EditorialStoriesShelf />, storiesSlot) : null}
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

export function InterpretersPage() {
  const motionRoot = useEditorialReveals();
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  const exploreItems = isAr
    ? [
        { title: 'فحص الجهاز', description: 'تحقق من الميكروفون ومكبر الصوت محليًا قبل الجلسة.', to: '/login?returnTo=/app/device-check' },
        { title: 'التحضير ومسرد العينة', description: 'راجع المصطلحات وسياق الجلسة قبل البدء.', to: '/login?returnTo=/app/terminology' },
        { title: 'أدلة العمل', description: 'ملاحظات عملية حول التحضير والمصطلحات وحدود المنصة.', to: '/how-it-works' },
        { title: 'مساحة عمل المترجم', description: 'اطّلع على المكتب الذي ستستخدمه للمهام والتحضير.', to: '/app' },
        { title: 'مركز الثقة', description: 'كيف يتعامل VoxRelay مع الخصوصية والحدود والذكاء الاصطناعي.', to: '/privacy' },
      ]
    : [
        { title: 'Device check', description: 'Check your microphone and speaker locally before a session.', to: '/login?returnTo=/app/device-check' },
        { title: 'Prep & sample glossary', description: 'Review terms and session context before you go live.', to: '/login?returnTo=/app/terminology' },
        { title: 'Field guides', description: 'Practical notes on preparation, terminology, and platform boundaries.', to: '/how-it-works' },
        { title: 'Your interpreting workspace', description: 'See the desk you’ll use for assignments and preparation.', to: '/app' },
        { title: 'Trust center', description: 'How VoxRelay handles privacy, boundaries, and AI.', to: '/privacy' },
      ];

  return (
    <div ref={motionRoot} className="pub-page public-page--interpreters">
      <section className="page-header-band">
        <div className="pub-container hero-split-enterprise">
          <div>
            <p className="eyebrow">{isAr ? 'للمترجمين' : 'For interpreters'}</p>
            <h1 className="page-display">
              {isAr ? 'مكتب منضبط لممارسة مستقلة' : 'A disciplined desk for independent practice'}
            </h1>
            <p className="editorial-prose">
              {isAr
                ? 'احتفظ بأزواج اللغات، وفحوص الجاهزية، ومسارد CSV ثنائية اللغة، وسجلات الفوترة في مساحة عمل واحدة واضحة.'
                : 'Keep language pairs, readiness checks, bilingual CSV glossaries, and billing records organized in one predictable workspace.'}
            </p>
            <div className="hero-cta-row">
              <Link to="/contact" className="cta-primary-pill">
                {isAr ? 'طلب حساب مترجم' : 'Request interpreter access'}
              </Link>
            </div>
          </div>
          <div className="hero-illustration-wrap">
            <EditorialHero kind="interpreter" />
          </div>
        </div>
      </section>

      <section className="band-vellum reliability-section">
        <div className="pub-container split-editorial-rows">
          <div className="split-editorial-lead">
            <p className="eyebrow">{isAr ? 'مصمم للعمل اليومي' : 'Built for the work'}</p>
            <h2 className="section-display">{isAr ? 'موثوقية يومية' : 'Built for daily reliability'}</h2>
            <figure className="section-ink-study" aria-hidden="true">
              <EditorialMotionArtwork src="/images/editorial-ink/interpreter-at-work.webp" layers="study-interpreter"
                paths={['M202 175c26-23 55-36 87-40', 'M217 202c21-17 44-25 70-28']} lazy />
              <figcaption><span>THE PRACTICE / 01</span><span>VOXRELAY</span></figcaption>
            </figure>
          </div>
          <div className="ruled-statement-list editorial-reveal">
            <div className="ruled-statement-row">
              <div>
                <h3>{isAr ? 'استيراد تقويم .ics بنقرة' : 'Clean .ics calendar intake'}</h3>
                <p>{isAr ? 'يعالج المنطقة الزمنية ويحسب الدقائق تلقائياً.' : 'Converts timestamps to UTC + your local zone automatically.'}</p>
              </div>
            </div>
            <div className="ruled-statement-row">
              <div>
                <h3>{isAr ? 'فحص الصوت قبل الدخول' : 'Browser microphone verification'}</h3>
                <p>{isAr ? 'يعمل محلياً عبر Web Audio API دون حفظ أي ملف.' : 'Measures real-time microphone RMS locally without recording.'}</p>
              </div>
            </div>
            <div className="ruled-statement-row">
              <div>
                <h3>{isAr ? 'تصدير UTF-16 المتوافق مع Excel' : 'UTF-16 Excel-safe glossary export'}</h3>
                <p>{isAr ? 'تظهر الحروف العربية بدقة تامة عند فتح الملف في Excel.' : 'Preserves Arabic diacritics and right-to-left strings cleanly.'}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="band-paper">
        <div className="pub-container">
          <div className="split-editorial-rows">
            <div className="split-editorial-lead">
              <p className="eyebrow">{isAr ? 'قبل تسجيل الدخول' : 'Before you sign in'}</p>
              <h2 className="section-display">{isAr ? 'استكشف قبل أن تبدأ' : 'Explore before you sign in'}</h2>
              <p className="editorial-prose" style={{ marginTop: 12 }}>
                {isAr
                  ? 'أدوات عامة ومعاينات تساعدك على فهم مساحة العمل قبل إنشاء حساب.'
                  : 'Public tools and previews to understand the workspace before you create an account.'}
              </p>
            </div>
            <div className="explore-tools-list">
              {exploreItems.map((item, index) => (
                <Link key={item.title} to={item.to} className="explore-tool-row">
                  <span className="explore-tool-index" aria-hidden="true">0{index + 1}</span>
                  <span className="explore-tool-name">{item.title}</span>
                  <span className="explore-tool-desc">{item.description}</span>
                </Link>
              ))}
              <div className="explore-tool-cta">
                <Link to="/login?mode=signup&returnTo=/app" className="cta-primary-pill">
                  {isAr ? 'أنشئ مساحة عملك' : 'Create your workspace'}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function OrganizationsPage() {
  const motionRoot = useEditorialReveals();
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  return (
    <div ref={motionRoot} className="pub-page public-page--organizations">
      <section className="page-header-band">
        <div className="pub-container hero-split-enterprise">
          <div>
            <p className="eyebrow">{isAr ? 'للمؤسسات وفرق التنسيق' : 'For organizations'}</p>
            <h1 className="page-display">
              {isAr ? 'إشراف منضبط يحترم خصوصية المريض' : 'Operational visibility without clinical overreach'}
            </h1>
            <p className="editorial-prose">
              {isAr
                ? 'أدر طلبات الانضمام، الصلاحيات، وسجلات التدقيق الموقّتة مع بقاء الملاحظات الشخصية للمترجم خاصة.'
                : 'Coordinate access approvals, role boundaries, support SLAs, and append-only audit trails while keeping interpreters’ private preparation notes strictly personal.'}
            </p>
            <div className="hero-cta-row">
              <Link to="/contact" className="cta-primary-pill">
                {isAr ? 'طلب وصول للمؤسسة' : 'Request organization access'}
              </Link>
            </div>
          </div>
          <div className="hero-illustration-wrap">
            <EditorialHero kind="organization" />
          </div>
        </div>
      </section>

      <section className="band-vellum trust-section">
        <div className="pub-container organization-boundaries">
          <div className="organization-boundaries__intro">
            <p className="eyebrow">{isAr ? 'تنسيق بعناية' : 'THE SHAPE OF TRUST'}</p>
            <h2>{isAr ? 'مساحة للعمل معاً، بحدود واضحة.' : <>A clearer way<br />to work <em>together.</em></>}</h2>
            <figure className="section-ink-study" aria-hidden="true">
              <EditorialMotionArtwork src="/images/editorial-ink/working-together.webp" layers="study-organization"
                paths={['M470 210c39-12 75-15 108-11', 'M482 235c26-7 52-8 77-5']} lazy />
              <figcaption><span>THE PRACTICE / 02</span><span>VOXRELAY</span></figcaption>
            </figure>
          </div>
          <div className="index-grid-4 editorial-reveal">
          <div className="index-cell">
            <span className="index-kicker">{isAr ? 'الصلاحيات' : 'RBAC'}</span>
            <h3>{isAr ? 'أربعة أدوار واضحة' : 'Scoped roles'}</h3>
            <p>{isAr ? 'مترجم، منسق مؤسسة، موظف دعم، ومدير منصة.' : 'Interpreter, org admin, support agent, and platform admin.'}</p>
          </div>
          <div className="index-cell">
            <span className="index-kicker">{isAr ? 'الخصوصية' : 'Isolation'}</span>
            <h3>{isAr ? 'عزل الملاحظات الشخصية' : 'Note isolation'}</h3>
            <p>{isAr ? 'المديرون يرون الحالة والمدة دون الملاحظات الخاصة.' : 'Org admins see scheduling status, never personal prep notes.'}</p>
          </div>
          <div className="index-cell">
            <span className="index-kicker">{isAr ? 'الدعوات' : 'Onboarding'}</span>
            <h3>{isAr ? 'طابور موافقة موثق' : 'Reviewed queue'}</h3>
            <p>{isAr ? 'دعوات لمرة واحدة وتوثيق في صندوق البريد الصادر.' : 'Admin approval queue generating single-use invite links.'}</p>
          </div>
          <div className="index-cell">
            <span className="index-kicker">{isAr ? 'التدقيق' : 'Audit'}</span>
            <h3>{isAr ? 'سجل أحداث قابل للتصدير' : 'Append-only log'}</h3>
            <p>{isAr ? 'تتبع تسجيل الدخول والموافقات والتغييرات الحساسة.' : 'Records approvals, sign-ins, and deletions transparently.'}</p>
          </div>
          </div>
        </div>
      </section>

      <section className="perspectives-section" aria-labelledby="perspectives-heading">
        <div className="pub-container perspectives-inner">
          <div className="perspectives-intro">
            <div className="perspectives-heading editorial-reveal">
              <p className="eyebrow">{isAr ? 'من يرى ماذا' : 'WHO SEES WHAT'}</p>
              <h2 id="perspectives-heading">{isAr ? <>عمل مختلف.<br /><em>رؤية أوضح.</em></> : <>Different work.<br /><em>A clearer view.</em></>}</h2>
              <p>{isAr ? 'نظرة صريحة على ما تعرضه مساحتا العمل اليوم، دون افتراض أكثر مما تتيحه النسخة التجريبية.' : 'An honest look at what each workspace shows today, without assuming more than the current preview supports.'}</p>
            </div>
            <figure className="perspectives-art" aria-hidden="true">
              <HandoffStudy />
              <figcaption><span>THE HANDOFF</span><span>VOXRELAY / 03</span></figcaption>
            </figure>
          </div>

          <div className="perspectives-roles editorial-reveal">
            <article className="perspectives-role">
              <span className="perspectives-role__number">01 / {isAr ? 'المترجم' : 'INTERPRETER'}</span>
              <h3>{isAr ? 'ملاحظاتك في هذا المتصفح' : 'Your notes, in this browser'}</h3>
              <p>{isAr ? 'تُحفظ الملاحظات في هذا المتصفح، وقد يراها من يستخدم ملف المتصفح نفسه. استخدم نصاً تجريبياً فقط ولا تدخل معلومات حساسة.' : 'The notes pad saves to this browser. Others using the same browser profile may be able to read it. Use sample text only; do not enter sensitive information.'}</p>
            </article>
            <article className="perspectives-role">
              <span className="perspectives-role__number">02 / {isAr ? 'المؤسسة' : 'ORGANIZATION'}</span>
              <h3>{isAr ? 'عرض تنسيق تجريبي' : 'A sample coordination view'}</h3>
              <p>{isAr ? 'تعرض مساحة المؤسسة أمثلة للمهام والتوافر، وليست سجلات فريق مباشرة. لا تُحفظ التغييرات في النسخة التجريبية.' : 'The organization workspace shows example assignments and availability, not live team records. Changes in this preview are not saved.'}</p>
            </article>
          </div>
          <div className="perspectives-note">
            <p>{isAr ? 'لا تعرض هذه النسخة صلاحيات المؤسسة المباشرة.' : 'Live organization permissions are not shown in this preview.'}</p>
            <Link to="/contact?audience=organization">{isAr ? 'اسأل عن الوصول' : 'Ask about access'} <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </section>
    </div>
  );
}

// A shared filter lets the artwork's ink gently change shape without moving the panel or its text.
function SketchInkFilter() {
  const svgRef = useRef<SVGSVGElement>(null);
  const noiseRef = useRef<SVGFETurbulenceElement>(null);

  useEffect(() => {
    const root = svgRef.current?.parentElement;
    if (!root) return;
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const targets = root.querySelectorAll('.trust-panel__art, .status-cover, .status-snapshot');
    const visible = new Set<Element>();
    let seed = 1;
    let timer: number | undefined;
    let isVisible = typeof IntersectionObserver === 'undefined';
    const update = () => {
      if (timer !== undefined) window.clearInterval(timer);
      timer = undefined;
      if (media?.matches || document.hidden || !isVisible) {
        noiseRef.current?.setAttribute('seed', '1');
        return;
      }
      timer = window.setInterval(() => {
        seed = seed % 4 + 1;
        noiseRef.current?.setAttribute('seed', String(seed));
      }, 160);
    };
    const observer = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((entries) => {
          entries.forEach((entry) => entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target));
          isVisible = visible.size > 0;
          update();
        })
      : null;
    targets.forEach((target) => observer?.observe(target));
    media?.addEventListener?.('change', update);
    document.addEventListener('visibilitychange', update);
    update();
    return () => {
      if (timer !== undefined) window.clearInterval(timer);
      observer?.disconnect();
      media?.removeEventListener?.('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  return (
    <svg ref={svgRef} className="sketch-filter-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <filter id="sketch-ink" x="-3%" y="-3%" width="106%" height="106%">
          <feTurbulence ref={noiseRef} type="turbulence" baseFrequency="0.025" numOctaves="2" seed="1" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" />
        </filter>
      </defs>
    </svg>
  );
}

function AssistantIdeaOverlay() {
  const ref = useRef<SVGSVGElement>(null);

  // The reveal is pure CSS driven by [data-visible='true']; the observer writes
  // that attribute directly instead of round-tripping through React state.
  useEffect(() => {
    const target = ref.current;
    if (!target) return;
    const setVisible = (next: boolean) => target.setAttribute('data-visible', String(next));
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    setVisible(false);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting && entry.intersectionRatio >= 0.3), { threshold: 0.3 });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return (
    <svg ref={ref} data-visible="false" className="trust-panel__idea" viewBox="0 0 800 646" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <image href="/images/privacy-assistance-idea-blank.webp" width="800" height="646" />
      <g className="trust-panel__idea-mark" fill="none" stroke="#27392f" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path className="trust-panel__idea-stroke" pathLength="1" d="M227 154c-17 0-28 12-28 27 0 11 5 17 12 24 4 4 5 8 5 13h22c0-5 2-9 6-13 7-7 12-13 12-24 0-15-12-27-29-27Z" />
        <path className="trust-panel__idea-stroke trust-panel__idea-stroke--dot" pathLength="1" d="M217 226h20m-17 9h14" />
        <path className="trust-panel__idea-stroke trust-panel__idea-stroke--clay" pathLength="1" d="m217 184 10 10 10-10m-10 10v23" stroke="#b3674d" strokeWidth="4" />
      </g>
    </svg>
  );
}

function TrustIllustration({ src, variant, label, title, lazy = false, className = '', animateIdea = false, boundaryLabel }: {
  src: string;
  variant: 'hero' | 'section' | 'faq';
  label: string;
  title: string;
  lazy?: boolean;
  className?: string;
  animateIdea?: boolean;
  boundaryLabel?: string;
}) {
  return (
    <figure className={`trust-panel trust-panel--${variant} ${boundaryLabel ? 'trust-panel--boundary' : ''} ${className}`}>
      <div className="trust-panel__art" aria-hidden={boundaryLabel ? undefined : true}>
        {boundaryLabel ? <BoundaryStudy label={boundaryLabel} /> : <img className="trust-art" src={src} alt="" loading={lazy ? 'lazy' : 'eager'} />}
        {animateIdea && <AssistantIdeaOverlay />}
      </div>
      <figcaption className="trust-panel__caption">
        <span>{label}</span>
        <strong>{title}</strong>
      </figcaption>
    </figure>
  );
}

export function PrivacyPage() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  return (
    <div className={`pub-page public-page--privacy ${privacyTypography.page}`}>
      <SketchInkFilter />
      <section className="page-header-band">
        <div className="pub-container hero-split-enterprise">
          <div>
            <p className="eyebrow">{isAr ? 'ميثاق الخصوصية' : 'Privacy charter'}</p>
            <h1 className="page-display">
              {isAr ? 'البيانات التي لا نجمعها هي خط الدفاع الأول' : 'What we refuse to store is our primary safeguard'}
            </h1>
            <p className="editorial-prose">
              {isAr
                ? 'صُممت بنية VOXRELAY لتستبعد الصوت المباشر والتفريغ النصي وبيانات المرضى من الأساس.'
                : 'Privacy in interpreting is architectural, not a checkbox. VOXRELAY excludes live speech, transcripts, and patient identities by design.'}
            </p>
          </div>
          <div className="hero-illustration-wrap">
            <TrustIllustration variant="hero" src="/images/privacy-overview-art.webp" label={isAr ? 'ميثاق الخصوصية' : 'PRIVACY CHARTER'} title={isAr ? 'الخصوصية من الأساس.' : 'Privacy, by design.'} />
          </div>
        </div>
      </section>

      <section className="band-vellum">
        <div className="pub-container essay-layout">
          <aside className="essay-toc" aria-label={isAr ? 'فهرس المقال' : 'Essay contents'}>
            <p className="eyebrow">{isAr ? 'المحتويات' : 'Sections'}</p>
            <a href="#zero-capture"><span className="privacy-toc-number">01</span>{' '}<span>{isAr ? 'عدم تسجيل الصوت' : 'Zero audio capture'}</span></a>
            <a href="#ics-hygiene"><span className="privacy-toc-number">02</span>{' '}<span>{isAr ? 'تقليص بيانات المواعيد' : 'Timing-only scheduling'}</span></a>
            <a href="#pii-redaction"><span className="privacy-toc-number">03</span>{' '}<span>{isAr ? 'تنقيح المساعد المعرفي' : 'Assistant PII redaction'}</span></a>
            <a href="#export-delete"><span className="privacy-toc-number">04</span>{' '}<span>{isAr ? 'التصدير والحذف' : 'Export & erasure'}</span></a>
            <a href="#cookies-sessions"><span className="privacy-toc-number">05</span>{' '}<span>{isAr ? 'ملفات تعريف الارتباط والجلسات' : 'Cookies & sessions'}</span></a>
          </aside>

          <article className="essay-body">
            <section id="zero-capture" className="essay-section">
              <h2>{isAr ? '01 · لا تسجيل صوتي ولا تفريغ نصي' : '01 · Zero audio capture and zero transcription'}</h2>
              <p className="editorial-prose">
                {isAr
                  ? 'يعمل فحص الميكروفون عبر Web Audio API محلياً داخل المتصفح لقراءة مستوى الصوت فقط. لا توجد أي واجهة برمجية لرفع الصوت أو تخزينه أو تحويله إلى نص.'
                  : 'The pre-session device check runs locally inside your browser using Web Audio API RMS metering. No audio buffers are recorded, uploaded, transcribed, or sent to any external speech endpoint.'}
              </p>
              <blockquote className="editorial-pullquote">
                {isAr
                  ? '«أفضل وسيلة لحماية سرية الجلسة الطبية هي ألا يمر صوتها عبر خوادمنا مطلقاً.»'
                  : '“The cleanest safeguard for confidential interpreting is ensuring live session speech never touches our servers.”'}
              </blockquote>
              <TrustIllustration variant="section" src="/images/privacy-platform-art.webp" label={isAr ? 'حدود المنصة' : 'PLATFORM BOUNDARIES'} title={isAr ? 'حدود واضحة.' : 'A clear boundary.'} boundaryLabel={isAr ? 'حرّك الرسم التوضيحي للحدود' : 'Animate the boundary illustration'} lazy />
            </section>

            <section id="ics-hygiene" className="essay-section">
              <h2>{isAr ? '02 · تقليص بيانات التقويم' : '02 · Timing-only calendar intake'}</h2>
              <p className="editorial-prose">
                {isAr
                  ? 'عند استيراد ملف .ics، يلتقط المحلل حقلي DTSTART و DTEND لحساب الوقت والمدة بالدقائق فقط، ويتجاهل الحقول الوصفية وأسماء الحضور.'
                  : 'When importing an .ics file, the parser extracts only DTSTART and DTEND to derive UTC/local timing and duration. Event titles, locations, attendee emails, and clinical descriptions are ignored.'}
              </p>
            </section>

            <section id="pii-redaction" className="essay-section">
              <h2>{isAr ? '03 · تنقيح البيانات الشخصية في المساعد' : '03 · PII redaction in the Work Assistant'}</h2>
              <p className="editorial-prose">
                {isAr
                  ? 'يقوم المساعد تلقائياً بتنقيح البريد الإلكتروني وأرقام الهواتف والمعرّفات قبل توليد الإجابة الموثقة، ويرفض أي طلب لترجمة محادثات حية أو تقديم استشارة طبية أو قانونية.'
                  : 'Every question sent to /api/assistant passes a regex redaction filter stripping emails, phone numbers, and government ID patterns before response synthesis, and hard-blocks live translation or clinical/legal advice.'}
              </p>
              <TrustIllustration variant="section" className="trust-panel--assistant" animateIdea src="/images/privacy-thoughtful-assistance.webp" label={isAr ? 'حدود المساعد' : 'ASSISTANT BOUNDARIES'} title={isAr ? 'مساعدة مدروسة.' : 'Thoughtful assistance.'} lazy />
            </section>

            <section id="export-delete" className="essay-section">
              <h2>{isAr ? '04 · حق التصدير والحذف الكامل' : '04 · Full user export and erasure'}</h2>
              <p className="editorial-prose">
                {isAr
                  ? 'يمكنك تصدير مساردك وجداولك وإغلاق حسابك أو إبطال جلساتك النشطة من صفحة الإعدادات.'
                  : 'Operators can export glossaries and assignment records, inspect active device sessions, sign out everywhere, or remove records cleanly from workspace settings.'}
              </p>
            </section>

            <section id="cookies-sessions" className="essay-section">
              <h2>{isAr ? '05 · ملفات تعريف الارتباط والجلسات' : '05 · Cookies & sessions'}</h2>
              <p className="editorial-prose">
                {isAr
                  ? 'يستخدم VOXRELAY ملفات تعريف ارتباط أساسية للمصادقة فقط عند الحاجة. لا نستخدم ملفات تعريف ارتباط للتحليلات أو الإعلان أو التسويق.'
                  : 'VOXRELAY uses only the cookies needed for authentication and session security. We do not use analytics, advertising, or marketing cookies.'}
              </p>
              <p className="editorial-prose">
                {isAr
                  ? 'ملف جلسة محلي (voxrelay_session) هو ملف HttpOnly يملكه الخادم. عند تفعيل Supabase، قد تُستخدم ملفات تعريف ارتباط مصادقة يديرها المتصفح بواسطة @supabase/ssr؛ وهي ليست HttpOnly لأن عميل المتصفح يحتاج إليها، لكنها تستخدم SameSite=Lax وSecure في الإنتاج ومسار /.'
                  : 'The local workspace session cookie (voxrelay_session) is server-owned and HttpOnly. When Supabase Auth is configured, Supabase browser-managed auth cookies may be used by @supabase/ssr; these are not HttpOnly because the browser client must read/update them, but they are configured with SameSite=Lax, Secure in production, and Path=/.'}
              </p>
              <p className="editorial-prose">
                {isAr
                  ? 'خيار "تذكرني على هذا الجهاز" في تسجيل الدخول يتحكم في استمرار الجلسة: بدون تحديده تكون ملفات المصادقة جلسة متصفح وتنتهي عند إغلاق المتصفح (مع حد خادم أقصى يوم واحد للجلسة المحلية). عند تحديده تستمر الجلسة حتى 30 يوماً كحد أقصى للمتصفح، مع الالتزام بسياسات انتهاء صلاحية Supabase refresh token.'
                  : 'The "Remember me on this device" sign-in option controls persistence: unchecked uses browser-session auth cookies that end when the browser session closes (local server session capped at 1 day). Checked keeps auth persistence for up to 30 days in the browser, while Supabase refresh-token expiry and project security policies remain authoritative.'}
              </p>
              <p className="editorial-prose">
                {isAr
                  ? 'لا تُخزن كلمات المرور أو بيانات المرضى أو الهوية السريرية في ملفات تعريف الارتباط. يمكنك إدارة التفضيلات أو مسح ملفات تعريف الارتباط الاختيارية من الإعدادات > Cookie management، كما يمكنك تسجيل الخروج أو إبطال الجلسات لمسح جلسات المصادقة.'
                  : 'Passwords, patient data, clinical content, and unnecessary identifiers are never stored in cookies. You can manage cookie preferences and clear optional cookies from Settings > Cookie management, and sign out or revoke sessions to clear auth sessions.'}
              </p>
            </section>
          </article>
        </div>
      </section>
    </div>
  );
}


export function FaqPage({ onOpenAssistant }: { onOpenAssistant?: (q?: string) => void }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  const items = isAr
    ? [
        {
          q: 'ماذا يمكنني أن أجهّز في VoxRelay؟',
          a: 'يمكنك تنظيم مواعيد العمل، ومراجعة المسرد الخاص بك، وإجراء فحص محلي للجهاز قبل الجلسة، والاحتفاظ بملاحظات تشغيلية غير سريرية. VoxRelay مساحة تحضير وتنسيق — وليست مكانًا لتخزين سجلات المرضى أو محتوى الجلسات.',
        },
        {
          q: 'هل يوفر VoxRelay وظائف ترجمة أو يستضيف المكالمات؟',
          a: 'لا. VoxRelay لا يوفر سوقًا للوظائف ولا يستضيف مكالمات الترجمة. هو مساحة عمل للمترجم المستقل أو المؤسسة لتنظيم التحضير والتنسيق والدعم التشغيلي.',
        },
        {
          q: 'هل يمكنني استخدامه بمفردي أو مع فريق؟',
          a: 'نعم. يمكن للمترجم المستقل استخدام مساحة عمل شخصية، ويمكن للمؤسسات طلب مساحة للتنسيق والإشراف التشغيلي ضمن حدود واضحة.',
        },
        {
          q: 'هل يستبدل VoxRelay المترجم؟',
          a: 'لا. VoxRelay مبني لدعم عمل المترجم البشري، لا لاستبداله. القرار اللغوي والمهني يبقى للإنسان دائمًا.',
        },
        {
          q: 'هل يسجل VoxRelay محادثاتي؟',
          a: 'لا. VoxRelay لا يسجل محادثات الترجمة. فحص الميكروفون يعمل محليًا على جهازك للتحقق من الإشارة فقط، ولا يرفع صوت الجلسة.',
        },
        {
          q: 'هل VoxRelay مجاني للمترجمين، وكيف تنضم المؤسسات؟',
          a: 'مساحة العمل الشخصية مجانية للمترجمين المستقلين. أما العيادات وفرق اللغة فتطلب الوصول المؤسسي عبر صفحة التواصل لضبط الصلاحيات وقواعد السرية بما يناسب عملها.',
        },
        {
          q: 'أين تُخزَّن مساردي وملاحظاتي، وهل يمكنني تصديرها؟',
          a: 'يعمل فحص الميكروفون والجهاز محليًا داخل المتصفح دون رفع أي صوت. ويمكنك تصدير مساردك وسجلات مهامك ومراجعة الجلسات النشطة أو تسجيل الخروج من كل الأجهزة أو حذف السجلات من إعدادات مساحة العمل.',
        },
        {
          q: 'هل يدعم VoxRelay اللغات التي تُكتب من اليمين إلى اليسار والخطوط غير اللاتينية؟',
          a: 'نعم. يدعم VoxRelay العرض جنبًا إلى جنب للخطوط اللاتينية وغير اللاتينية — بما يشمل الإنجليزية والفرنسية والإسبانية والألمانية والعربية (RTL) والبنغالية — مع تبديل واجهة الاستخدام بين الإنجليزية والعربية.',
        },
      ]
    : [
        {
          q: 'What can I prepare in VoxRelay?',
          a: 'You can organize timing-only schedule blocks, review your own glossary, run a local device check before a session, and keep non-clinical operational notes. VoxRelay is a preparation and coordination workspace — not a place for patient records or session content.',
        },
        {
          q: 'Does VoxRelay provide interpreting jobs or host calls?',
          a: 'No. VoxRelay does not provide an interpreting job marketplace and does not host interpreting calls. It is a workspace for independent interpreters and organizations to handle preparation, coordination, and operational support.',
        },
        {
          q: 'Can I use it on my own or with a team?',
          a: 'Yes. An independent interpreter can use a personal workspace, and organizations can request access for coordination and operational oversight within clear boundaries.',
        },
        {
          q: 'Does VoxRelay replace the interpreter?',
          a: 'No. VoxRelay is built to support human interpreting work, not replace it. Language judgment and professional responsibility remain with the interpreter.',
        },
        {
          q: 'Does VoxRelay record my conversations?',
          a: 'No. VoxRelay does not record interpreting conversations. The microphone check runs locally on your device to confirm signal only, and it does not upload session audio.',
        },
        {
          q: 'Is VoxRelay free for interpreters, and how do organizations get access?',
          a: 'Personal workspaces are free for independent interpreters. Clinics and language teams request organization access through the contact form so access and confidentiality rules can be configured around their workflow.',
        },
        {
          q: 'Where are my glossaries and notes stored, and can I export them?',
          a: 'Microphone and device checks run strictly in your browser with no audio uploaded. You can export your glossaries and assignment records, inspect active device sessions, sign out everywhere, or remove records cleanly from workspace settings.',
        },
        {
          q: 'Does VoxRelay support right-to-left and non-Latin scripts?',
          a: 'Yes. VoxRelay supports side-by-side Latin and non-Latin typography — including English, French, Spanish, German, Arabic (RTL), and Bengali — with English and Arabic interface switching built into the workspace.',
        },
      ];

  return (
    <div className="pub-page public-page--faq">
      <SketchInkFilter />
      <section className="faq-index">
        <div className="pub-container faq-index__grid">
          <div className="faq-index__intro">
            <p className="eyebrow">{isAr ? 'الأسئلة الشائعة' : 'Frequently asked questions'}</p>
            <h1 className="page-display">{isAr ? <>قليل من <em>الوضوح</em>.</> : <>A little <em>clarity</em>.</>}</h1>
            <p className="editorial-prose">{isAr ? 'الأساسيات، قبل أن تبدأ.' : 'The essentials, before you get started.'}</p>
            <TrustIllustration variant="faq" src="/images/faq-art.webp" label={isAr ? 'الأسئلة الشائعة' : 'FREQUENTLY ASKED'} title={isAr ? 'إجابات واضحة.' : 'Questions, answered.'} />
            <div className="faq-index__note" aria-hidden="true"><span>✳</span><small>VOXRELAY<br />FIELD NOTES / 08</small></div>
          </div>
          <div className="faq-index__content">
            <div className="faq-index__label"><span>{isAr ? 'الأسئلة' : 'THE QUESTIONS'}</span><span>01 — 08</span></div>
            <div className="faq-editorial">
              {items.map((item, index) => (
                <details key={item.q} className="faq-editorial-row">
                  <summary className="faq-editorial-summary">
                    <span className="faq-index__number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                    <span className="faq-editorial-question">{item.q}</span>
                    <span className="faq-index__toggle" aria-hidden="true"></span>
                  </summary>
                  <div className="faq-editorial-answer"><p className="editorial-prose">{item.a}</p></div>
                </details>
              ))}
            </div>
            <div className="faq-index__help">
              <Link to="/contact" className="editorial-inline-link">{isAr ? 'تواصل معنا' : 'Contact us'}</Link>
              {onOpenAssistant && <button type="button" className="editorial-inline-link" onClick={() => onOpenAssistant(isAr ? 'كيف يمكنني البدء؟' : 'How do I get started?')}>{isAr ? 'اسأل المساعد' : 'Ask the assistant'}</button>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}


export function StatusPage() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const [statusData, setStatusData] = useState<{
    ok: boolean;
    storageMode: string;
    directDatabaseAccess: string;
    aiProviderEnabled: boolean;
    checkedAt: string;
  } | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchStatus = useCallback(async () => {
    const t0 = performance.now();
    try {
      const r = await fetch('/api/status', { cache: 'no-store' });
      const d = await r.json();
      setStatusData(d);
      setLatencyMs(Math.max(1, Math.round(performance.now() - t0)));
    } catch {
      setStatusData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void fetchStatus();
    }, 0);
    return () => window.clearTimeout(id);
  }, [fetchStatus]);

  return (
    <div className="pub-page public-page--status">
      <section className="status-masthead">
        <div className="pub-container">
          <div className="status-masthead__index">
            <span>{isAr ? 'فحص الخدمة' : 'SERVICE CHECK'}</span>
            <span>{isAr ? 'حالة المنصة' : 'VOXRELAY / STATUS'}</span>
          </div>
          <div className="status-cover">
            <StatusWritingIllustration />
            <div className="status-cover__copy">
              <p className="status-kicker">{isAr ? 'حالة النظام الحية' : 'Live diagnostics'}</p>
              <h1>{isAr ? 'حالة المنصة والجاهزية' : <>System<br />status</>}</h1>
            </div>
          </div>
          <div className="status-masthead__grid">
            <div className="status-masthead__copy">
              <p>{isAr ? 'نظرة على نتائج فحص الخدمة الحالية.' : 'A current view of the service checks.'}</p>
            </div>
            <div className="status-snapshot" aria-live="polite" aria-atomic="true">
              <StatusSnapshotIllustration />
              <div className="status-snapshot__top"><span>{isAr ? 'لقطة مباشرة' : 'CURRENT SNAPSHOT'}</span></div>
              <div className="status-snapshot__body">
                <span className={`status-indicator ${loading ? 'is-checking' : statusData?.ok ? 'is-operational' : 'is-unavailable'}`} aria-hidden="true"><span /></span>
                <div>
                  <span className="status-snapshot__label">{isAr ? 'صحة واجهة البرمجة' : 'API health'}</span>
                  <strong>{loading ? (isAr ? 'جارٍ الفحص' : 'Checking') : statusData ? (statusData.ok ? (isAr ? 'متصل' : 'Operational') : (isAr ? 'متعثر' : 'Degraded')) : (isAr ? 'غير متاح' : 'Unavailable')}</strong>
                </div>
              </div>
              <p>{loading ? (isAr ? 'جارٍ فحص الخدمة الآن.' : 'Checking the service now.') : statusData ? (isAr ? 'نتيجة آخر فحص للخدمة.' : 'Result of the latest service check.') : (isAr ? 'تعذر الوصول إلى فحص الحالة.' : 'Unable to reach the status check.')}</p>
            </div>
          </div>
          <div className="status-masthead__bottom">
            <span>{isAr ? 'عرض حالة الخدمة' : 'SERVICE OVERVIEW'}</span>
            <button type="button" className="status-refresh" onClick={() => { setLoading(true); void fetchStatus(); }}>
              <span aria-hidden="true">↻</span>
              {isAr ? 'إعادة فحص الآن' : 'Run live re-check'}
              {!loading && statusData && latencyMs !== null ? ` · ${latencyMs} ms` : ''}
            </button>
          </div>
        </div>
      </section>

      <section className="status-detail-section">
        <div className="pub-container status-detail-grid">
          <div className="status-detail-intro">
            <p className="status-kicker">{isAr ? 'تفاصيل الفحص' : 'THE DETAILS'}</p>
            <h2>{isAr ? 'فحوص الخدمة' : 'Service checks'}</h2>
            <p>{isAr ? 'تعكس هذه النتائج أحدث فحص، وليست سجلاً لتاريخ تشغيل الخدمة.' : 'These results reflect the latest check, not a history of uptime.'}</p>
          </div>
          <div className="status-results">
            <div className="status-results__heading"><span>{isAr ? 'مكونات الخدمة' : 'SERVICE COMPONENTS'}</span><span>{isAr ? 'آخر نتيجة' : 'LATEST RESULT'}</span></div>
            {loading ? (
              <div className="status-skeletons" role="status" aria-label={isAr ? 'جارٍ فحص الحالة' : 'Checking status'}>
                <Skeleton height="44px" /><Skeleton height="44px" /><Skeleton height="44px" />
              </div>
            ) : statusData ? (
              <dl className="status-ledger">
                <div className="status-result-row"><dt>{isAr ? 'صحة واجهة البرمجة (/api/health)' : 'API Health (/api/health)'}</dt><dd><Badge tone={statusData.ok ? 'sage' : 'danger'}>{statusData.ok ? (isAr ? 'متصل' : 'Operational') : (isAr ? 'متعثر' : 'Degraded')}</Badge></dd></div>
                <div className="status-result-row"><dt>{isAr ? 'محرك التخزين الفعلي' : 'Persistence backend'}</dt><dd><code>{statusData.storageMode}</code></dd></div>
                <div className="status-result-row"><dt>{isAr ? 'عزل قاعدة البيانات المباشرة' : 'Public DB RLS lock'}</dt><dd><code>{statusData.directDatabaseAccess}</code></dd></div>
                <div className="status-result-row"><dt>{isAr ? 'محرك المساعد المعرفي' : 'Assistant engine'}</dt><dd><code>{statusData.aiProviderEnabled ? 'Anthropic + Grounded KB' : 'Grounded KB + Research'}</code></dd></div>
                <div className="status-result-row"><dt>{isAr ? 'وقت الفحص (UTC)' : 'Checked at (UTC)'}</dt><dd><code>{statusData.checkedAt}</code></dd></div>
              </dl>
            ) : (
              <p className="status-error" role="status">{isAr ? 'تعذر الوصول إلى نقطة فحص الحالة.' : 'Unable to reach /api/status.'}</p>
            )}
          </div>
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
