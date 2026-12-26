import { useCallback, useEffect, useRef, useState } from 'react';
import './before-conversation.css';

// The four bespoke 35mm plates extracted from the Final Version 1
// reference HTML (byte-identical), served statically from public/.
const prepareImg = '/images/before/prepare.webp';
const checkImg = '/images/before/check.webp';
const coordinateImg = '/images/before/coordinate.webp';
const debriefImg = '/images/before/debrief.webp';

/* ==========================================================================
   Before the conversation — Sunlit Diptych (Final Version 1) ported from
   voxrelay_before_the_conversation_final_version_1.html.

   Native sticky-scroll runway (300vh desktop) that steps 01 Prepare →
   02 Check → 03 Coordinate → 04 Debrief as you scroll, with an always-on
   5.2s auto-transition when idle. Clicking a row or the Auto pill remains
   as an optional override. Replaces the old radio-input workflow with
   line-art SVG doodles. Motion honours the navbar Pause motion event
   and prefers-reduced-motion.
   ========================================================================== */

const CYCLE_MS = 5200;

interface BeforeStep {
  id: string;
  num: string;
  title: string;
  desc: string;
  metric: string;
  img: string;
  alt: string;
}

const STEPS: BeforeStep[] = [
  {
    id: 'prepare',
    num: '01',
    title: 'Prepare',
    desc: 'Private glossaries by language pair and briefings for every assignment.',
    metric: 'ES ↔ EN · 24 terms staged',
    img: prepareImg,
    alt: 'Cinematic 35mm amber-and-teal slow-shutter photograph of an open linen notebook with brass fountain pen and terracotta ribbon',
  },
  {
    id: 'check',
    num: '02',
    title: 'Check',
    desc: 'A local microphone and speaker test in your browser. Nothing is recorded.',
    metric: '48 kHz · Local loopback only',
    img: checkImg,
    alt: 'Cinematic 35mm amber-and-teal slow-shutter photograph of a studio condenser microphone and over-ear headphones',
  },
  {
    id: 'coordinate',
    num: '03',
    title: 'Coordinate',
    desc: 'Availability and confidentiality rules your whole team can see.',
    metric: '3 teams · Rules aligned',
    img: coordinateImg,
    alt: 'Cinematic 35mm amber-and-teal slow-shutter photograph of layered cream vellum cards and brass compass',
  },
  {
    id: 'debrief',
    num: '04',
    title: 'Debrief',
    desc: 'Private session notes and handoff summaries, kept only where you choose.',
    metric: '1-click wipe · Exportable anytime',
    img: debriefImg,
    alt: 'Cinematic 35mm amber-and-teal slow-shutter photograph of a wax-sealed ivory folio beside a ceramic teacup',
  },
];

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

export function BeforeConversation() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [motionPaused, setMotionPaused] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const runwayRef = useRef<HTMLElement | null>(null);
  const toastTimer = useRef<number | null>(null);
  const reduced = useReducedMotion();
  const paused = !autoPlay || motionPaused || reduced;

  // Preload all four 35mm plates on mount so scroll/auto transitions
  // never flicker waiting on a freshly requested photograph.
  useEffect(() => {
    if (typeof Image === 'undefined') return;
    STEPS.forEach((s) => {
      const img = new Image();
      img.src = s.img;
    });
  }, []);

  useEffect(() => {
    const onMotionEvent = (event: Event) => {
      const nextPaused = (event as CustomEvent<{ paused: boolean }>).detail?.paused ?? false;
      setMotionPaused(nextPaused);
    };
    window.addEventListener('voxrelay:motion-pause', onMotionEvent);
    return () => window.removeEventListener('voxrelay:motion-pause', onMotionEvent);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2000);
  };

  // Always-on auto-transition: glide 01 → 04 → 01 while idle.
  useEffect(() => {
    if (paused) return;
    const id = window.setTimeout(() => {
      setActiveIdx((idx) => (idx + 1) % STEPS.length);
    }, CYCLE_MS);
    return () => window.clearTimeout(id);
  }, [paused, activeIdx]);

  // Native sticky scroll stepping (rAF-throttled passive listener).
  const syncFromScroll = useCallback(() => {
    const runway = runwayRef.current;
    if (!runway) return;
    const rect = runway.getBoundingClientRect();
    if (rect.top >= window.innerHeight || rect.bottom <= 0) return;
    const scrollable = runway.offsetHeight - window.innerHeight;
    if (scrollable <= 20) return;
    const progress = Math.min(1, Math.max(0, -rect.top / scrollable));
    const nextIdx = Math.min(STEPS.length - 1, Math.floor(progress * STEPS.length));
    setActiveIdx((idx) => (idx === nextIdx ? idx : nextIdx));
  }, []);

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        syncFromScroll();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [syncFromScroll]);

  const selectStep = (idx: number) => {
    if (idx === activeIdx) return;
    setActiveIdx(idx);
  };

  const toggleAuto = () => {
    setAutoPlay((prev) => {
      showToast(prev ? 'Scroll & manual mode' : 'Auto-transition active');
      return !prev;
    });
  };

  const step = STEPS[activeIdx];

  return (
    <section
      ref={runwayRef}
      className={`vrbefore-runway${paused ? ' is-paused' : ''}`}
      aria-label="Before the conversation"
    >
      <div className="vrbefore-stage">
        <div className="vrbefore-inner">
          <div className="vrbefore-bar">
            <h2 className="vrbefore-title">Before the conversation</h2>
            <div className="vrbefore-meta">
              <span className="vrbefore-hint">Scroll to transition</span>
              <span className="vrbefore-counter" aria-live="polite">
                {step.num} <span className="vrbefore-counter-total">/ 04</span>
              </span>
              <button
                type="button"
                className={`vrbefore-auto${paused ? ' is-paused' : ''}`}
                aria-pressed={autoPlay}
                onClick={toggleAuto}
              >
                <span className="vrbefore-auto-dot" aria-hidden="true" />
                <span>{paused ? 'Paused' : 'Auto'}</span>
              </button>
            </div>
          </div>

          <div className="vrbefore-grid">
            <div className="vrbefore-list" role="tablist" aria-label="Before the conversation steps">
              {STEPS.map((s, i) => {
                const act = i === activeIdx;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={act}
                    className={`vrbefore-row${act ? ' is-active' : ''}${act && paused ? ' is-paused' : ''}`}
                    onClick={() => selectStep(i)}
                  >
                    <span className="vrbefore-spine" aria-hidden="true">
                      <span className="vrbefore-spine-fill" />
                    </span>
                    <span className="vrbefore-row-head">
                      <span className="vrbefore-num">{s.num}</span>
                      <span className="vrbefore-heading">{s.title}</span>
                    </span>
                    <span className="vrbefore-desc">{s.desc}</span>
                  </button>
                );
              })}
            </div>

            <div className="vrbefore-frame">
              <div className="vrbefore-art-box">
                <img
                  key={step.id}
                  src={step.img}
                  alt={step.alt}
                  className="vrbefore-img"
                  loading="lazy"
                  decoding="async"
                  width={1152}
                  height={864}
                />
              </div>
              <div className="vrbefore-frame-foot">
                <span className="vrbefore-caption">Preparation is a practice.</span>
                <span className="vrbefore-metric" aria-live="polite">
                  {step.metric}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className={`vrbefore-toast${toast ? ' is-show' : ''}`} role="status" aria-live="polite">
          {toast}
        </div>
      </div>
    </section>
  );
}
