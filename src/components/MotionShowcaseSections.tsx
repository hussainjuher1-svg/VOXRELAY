import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './motion-showcase-sections.css';

/* --------------------------------------------------------------------------
   Shared helpers: reduced motion, IntersectionObserver, GPU scroll parallax
   -------------------------------------------------------------------------- */
function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return reduced;
}

function useInViewport(ref: React.RefObject<HTMLElement | null>, threshold = 0.14): boolean {
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(Boolean(entry?.isIntersecting)),
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold]);

  return inView;
}

function useScrollParallax(
  ref: React.RefObject<HTMLElement | null>,
  cssVar: string,
  amplitude: number,
  enabled: boolean,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;
    if (!enabled) {
      el.style.removeProperty(cssVar);
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const progress = Math.max(-1, Math.min(1, (r.top + r.height * 0.5 - vh * 0.5) / vh));
      el.style.setProperty(cssVar, `${(progress * amplitude).toFixed(1)}px`);
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, [ref, cssVar, amplitude, enabled]);
}

/* --------------------------------------------------------------------------
   Section 1: Cinema-Grade Bento Studio (Image 4 + Image 5 Title in v2/v3 Sans)
   Image 5 (#motion-ai-scan) has been removed per directive; its title now
   anchors the 6-card studio carousel with bespoke editorial photography.
   -------------------------------------------------------------------------- */
const CARD1_QUERIES = [
  {
    pill: 'CARDIOLOGY · ES',
    c1Tag: 'ES · CONSENT',
    c1Text: 'consentimiento informado',
    c3Tag: 'AR · NOTE',
    c3Text: 'موافقة مستنيرة',
    c4Text: 'No audio recorded · Ready',
  },
  {
    pill: 'INTAKE · FR',
    c1Tag: 'FR · TRIAGE',
    c1Text: 'tension artérielle',
    c3Tag: 'EN · CHECK',
    c3Text: 'Verify units first',
    c4Text: 'Local desk · Ready',
  },
  {
    pill: 'ETHICS · AR',
    c1Tag: 'AR · REGISTER',
    c1Text: 'الالتزام بالوضوح التام',
    c3Tag: 'ES · CUE',
    c3Text: 'lenguaje claro',
    c4Text: 'MRN masked · Ready',
  },
] as const;

type PhiMode = 'show' | 'blur' | 'hide';
const PHI_CYCLE: readonly PhiMode[] = ['show', 'blur', 'hide'];

const SPIRAL_ORDER = [0, 1, 2, 5, 8, 7, 6, 3] as const;
const COLLAB_CELLS = [
  { k: 'TERM', v: 'Consent' },
  { k: 'LANG', v: 'EN ↔ ES' },
  { k: 'CHECK', v: 'Mic ok' },
  { k: 'BRIEF', v: '#408' },
  { k: 'DESK', v: 'Local' },
  { k: 'UNIT', v: 'Cardio' },
  { k: 'NOTE', v: 'Teach-back' },
  { k: 'TIME', v: '14:30 UTC' },
  { k: 'MODE', v: 'No audio' },
] as const;

function OrbitIcons() {
  const icons = [
    {
      label: 'Globe',
      svg: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </svg>
      ),
    },
    {
      label: 'Video',
      svg: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="6" width="13" height="12" rx="2.5" />
          <path d="m16 10 5-3v10l-5-3z" />
        </svg>
      ),
    },
    {
      label: 'Brief',
      svg: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="5" y="3.5" width="14" height="17" rx="2.5" />
          <path d="M9 9h6M9 13h6M9 17h3" />
        </svg>
      ),
    },
    {
      label: 'Team',
      svg: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="9" cy="8.5" r="3" />
          <path d="M3.5 18.5a5.5 5.5 0 0 1 11 0" />
          <path d="M16 11a2.5 2.5 0 1 0 0-5M17.5 14.5a4.5 4.5 0 0 1 3 4" />
        </svg>
      ),
    },
    {
      label: 'Add',
      svg: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      ),
    },
    {
      label: 'Level check',
      svg: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="9" y="3.5" width="6" height="11" rx="3" />
          <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" />
        </svg>
      ),
    },
  ];

  return (
    <>
      {icons.map((item, idx) => (
        <span
          key={item.label}
          className="vxms-c6__node"
          style={{ '--deg': `${idx * 60}deg` } as React.CSSProperties}
          aria-hidden="true"
        >
          <span className="vxms-c6__node-inner">{item.svg}</span>
        </span>
      ))}
    </>
  );
}

function BentoStudioSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const inView = useInViewport(sectionRef, 0.12);
  const active = inView && !reduced;

  useScrollParallax(sectionRef, '--vxms-studio-par', -26, active);

  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);
  const [scrollPct, setScrollPct] = useState(0);
  const [activeCardIdx, setActiveCardIdx] = useState(0);

  // Card 1: rotating bilingual recall queries over Leica desk photograph
  const [c1Idx, setC1Idx] = useState(0);
  const [c1Burst, setC1Burst] = useState(true);

  // Card 2: crisp beat sequence initialized filled (no blank flash on arrival)
  const [c2Step, setC2Step] = useState(8);

  // Card 3: optical frosted glass PHI mode reflow
  const [phiMode, setPhiMode] = useState<PhiMode>('blur');
  const phiManualRef = useRef(false);

  // Card 4: architectural constellation bloom
  const [c4Bloom, setC4Bloom] = useState(true);

  // Card 5: ceramic spiral reveal
  const [c5Count, setC5Count] = useState<number>(SPIRAL_ORDER.length);

  const syncScrollButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft < maxScroll - 8);
    setScrollPct(maxScroll > 0 ? Math.min(1, Math.max(0, el.scrollLeft / maxScroll)) : 0);
    const cardStep = 382;
    setActiveCardIdx(Math.min(5, Math.max(0, Math.round(el.scrollLeft / cardStep))));
  }, []);

  useEffect(() => {
    syncScrollButtons();
    window.addEventListener('resize', syncScrollButtons);
    return () => window.removeEventListener('resize', syncScrollButtons);
  }, [syncScrollButtons]);

  const scrollTrack = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const stride = el.clientWidth < 520 ? el.clientWidth * 0.88 : 386;
    if (typeof el.scrollBy === 'function') {
      el.scrollBy({ left: dir * stride, behavior: reduced ? 'auto' : 'smooth' });
    } else {
      el.scrollLeft = Math.max(0, el.scrollLeft + dir * stride);
    }
  };

  useEffect(() => {
    if (!active) return;
    let alive = true;
    const timers: number[] = [];

    const runC1 = () => {
      if (!alive) return;
      setC1Burst(false);
      timers.push(
        window.setTimeout(() => {
          if (!alive) return;
          setC1Idx((i) => (i + 1) % CARD1_QUERIES.length);
          setC1Burst(true);
        }, 460),
      );
      timers.push(window.setTimeout(runC1, 4600));
    };

    timers.push(window.setTimeout(runC1, 3400));
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    const timers: number[] = [];

    const runC2 = () => {
      if (!alive) return;
      setC2Step(1);
      const delays = [180, 440, 620, 780, 940, 1100, 1280, 1500];
      delays.forEach((d, idx) => {
        timers.push(window.setTimeout(() => alive && setC2Step(idx + 1), d));
      });
      timers.push(window.setTimeout(runC2, 4600));
    };

    timers.push(window.setTimeout(runC2, 2600));
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      if (phiManualRef.current) return;
      setPhiMode((m) => PHI_CYCLE[(PHI_CYCLE.indexOf(m) + 1) % PHI_CYCLE.length]);
    }, 3400);
    return () => window.clearInterval(id);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    const timers: number[] = [];

    const runC4 = () => {
      if (!alive) return;
      setC4Bloom(false);
      timers.push(window.setTimeout(() => alive && setC4Bloom(true), 420));
      timers.push(window.setTimeout(runC4, 4800));
    };

    timers.push(window.setTimeout(runC4, 3600));
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    const timers: number[] = [];

    const runC5 = () => {
      if (!alive) return;
      setC5Count(0);
      SPIRAL_ORDER.forEach((_, idx) => {
        timers.push(window.setTimeout(() => alive && setC5Count(idx + 1), 220 + idx * 140));
      });
      timers.push(window.setTimeout(runC5, 4400));
    };

    timers.push(window.setTimeout(runC5, 2900));
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [active]);

  const c1 = CARD1_QUERIES[c1Idx];

  return (
    <section
      ref={sectionRef}
      id="motion-bento"
      className={`vxms-bento${inView ? ' is-inview' : ''}`}
      aria-labelledby="vxms-bento-heading"
    >
      <div className="vxms-bento__grain" aria-hidden="true" />
      <div className="vxms-bento__grid-bg" aria-hidden="true" />
      <div className="vxms-bento__keylight" aria-hidden="true" />

      <div className="vxms-bento__inner">
        <div className="vxms-bento__header">
          <div className="vxms-bento__title-col">
            <p className="vxms-bento__eyebrow">PREP BRIEF STUDIO · LOCAL WORKSPACE</p>
            <h2 id="vxms-bento-heading" className="vxms-bento__title">
              From intake brief to bilingual cues
            </h2>
            <p className="vxms-bento__sub">
              Six calm, browser-local tools arranged around the moment before a call begins — zero cloud recordings, zero clutter.
            </p>
          </div>

          <div className="vxms-bento__controls">
            <div className="vxms-bento__counter" aria-hidden="true">
              <span>{String(activeCardIdx + 1).padStart(2, '0')}</span>
              <span className="vxms-bento__counter-rule">
                <i style={{ transform: `scaleX(${0.18 + scrollPct * 0.82})` }} />
              </span>
              <span>06</span>
            </div>
            <div className="vxms-bento__arrows">
              <button
                type="button"
                className="vxms-bento__arrow"
                aria-label="Scroll cards left"
                disabled={!canPrev}
                onClick={() => scrollTrack(-1)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </button>
              <button
                type="button"
                className="vxms-bento__arrow"
                aria-label="Scroll cards right"
                disabled={!canNext}
                onClick={() => scrollTrack(1)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <div
          ref={trackRef}
          className="vxms-bento__track"
          onScroll={syncScrollButtons}
          role="list"
          aria-label="VOXRELAY session capabilities"
        >
          {/* Card 1: Search by specialty — bespoke Leica editorial desk photography */}
          <article className="vxms-bcard" role="listitem" style={{ '--i': 0 } as React.CSSProperties}>
            <div className={`vxms-bcard__stage vxms-c1${c1Burst || reduced ? ' is-burst' : ''}`}>
              <img
                className="vxms-c1__bg"
                src="/images/studio-bento/interpreter-desk-hero.jpg"
                alt="Quiet clinical consultation desk prepared with leather notebook and brass pen"
                loading="lazy"
                decoding="async"
              />
              <span className="vxms-c1__scrim" aria-hidden="true" />
              <span className="vxms-c1__room-tag" aria-hidden="true">ROOM 4B · PREP</span>

              <div className="vxms-c1__pill" aria-live="off">
                <span className="vxms-c1__dot" aria-hidden="true" />
                {c1.pill}
              </div>

              <div className="vxms-c1__plate vxms-c1__plate--top">
                <span className="vxms-c1__tag">{c1.c1Tag}</span>
                <span className="vxms-c1__serif">{c1.c1Text}</span>
              </div>

              <div className="vxms-c1__plate vxms-c1__plate--mid">
                <span className="vxms-c1__tag">{c1.c3Tag}</span>
                <span className="vxms-c1__ar">{c1.c3Text}</span>
              </div>

              <div className="vxms-c1__plate vxms-c1__plate--bot">
                <span className="vxms-c1__check-dot" aria-hidden="true" />
                <span className="vxms-c1__ready">{c1.c4Text}</span>
              </div>
            </div>
            <div className="vxms-bcard__meta">
              <div className="vxms-bcard__meta-top">
                <span className="vxms-bcard__idx">01</span>
                <h3 className="vxms-bcard__name">Search by specialty</h3>
              </div>
              <p className="vxms-bcard__desc">Recall bilingual terms and briefs by clinic code.</p>
            </div>
          </article>

          {/* Card 2: Organize your briefs — embossed paper chips over drafting mat */}
          <article className="vxms-bcard" role="listitem" style={{ '--i': 1 } as React.CSSProperties}>
            <div className="vxms-bcard__stage vxms-c2-stage">
              <div className="vxms-c2">
                <div className={`vxms-c2__beat vxms-c2__handle${c2Step >= 1 ? ' is-on' : ''}`}>
                  <span className="vxms-monogram vxms-monogram--sm" aria-hidden="true">DP</span>
                  <span>@dr.patel</span>
                </div>
                <span className={`vxms-c2__beat vxms-c2__word${c2Step >= 2 ? ' is-on' : ''}`}>routed</span>
                <div className={`vxms-c2__beat vxms-c2__tray${c2Step >= 2 ? ' is-on' : ''}`}>
                  <span className={`vxms-c2__slot${c2Step >= 3 ? ' is-filled' : ''}`}>
                    <span className="vxms-c2__chip">ES</span>
                  </span>
                  <span className={`vxms-c2__slot${c2Step >= 4 ? ' is-filled' : ''}`}>
                    <span className="vxms-c2__chip">AR</span>
                  </span>
                  <span className={`vxms-c2__slot${c2Step >= 5 ? ' is-filled' : ''}`}>
                    <span className="vxms-c2__chip">PDF</span>
                  </span>
                  <span className={`vxms-c2__slot${c2Step >= 6 ? ' is-filled' : ''}`}>
                    <span className="vxms-c2__chip vxms-c2__chip--ink">BRIEF</span>
                  </span>
                </div>
                <span className={`vxms-c2__beat vxms-c2__word${c2Step >= 7 ? ' is-on' : ''}`}>into</span>
                <div className={`vxms-c2__beat vxms-c2__dest${c2Step >= 8 ? ' is-on' : ''}`}>
                  <span className="vxms-c2__dest-dot" aria-hidden="true" />
                  <span>Cardiology Intake #408</span>
                </div>
              </div>
            </div>
            <div className="vxms-bcard__meta">
              <div className="vxms-bcard__meta-top">
                <span className="vxms-bcard__idx">02</span>
                <h3 className="vxms-bcard__name">Organize your briefs</h3>
              </div>
              <p className="vxms-bcard__desc">Route language packs and handouts before call time.</p>
            </div>
          </article>

          {/* Card 3: Hide PHI — bespoke archival folder macro + optical frosted glass */}
          <article className="vxms-bcard" role="listitem" style={{ '--i': 2 } as React.CSSProperties}>
            <div className="vxms-bcard__stage vxms-c3">
              <img
                className="vxms-c3__backdrop"
                src="/images/studio-bento/clinical-brief-macro.jpg"
                alt="Warm ivory cotton archival brief folder bound with terracotta ribbon beneath frosted glass"
                loading="lazy"
                decoding="async"
              />
              <span className="vxms-c3__backdrop-scrim" aria-hidden="true" />

              <div className="vxms-c3__sheet" data-mode={phiMode}>
                <span className="vxms-c3__grabber" aria-hidden="true" />
                <div className="vxms-c3__seg" data-mode={phiMode} role="group" aria-label="PHI visibility preview">
                  <span className="vxms-c3__seg-thumb" aria-hidden="true" />
                  {PHI_CYCLE.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className={`vxms-c3__seg-btn${phiMode === mode ? ' is-active' : ''}`}
                      onClick={() => {
                        phiManualRef.current = true;
                        setPhiMode(mode);
                      }}
                    >
                      {mode.charAt(0).toUpperCase() + mode.slice(1)}
                    </button>
                  ))}
                </div>
                <div className="vxms-c3__grid">
                  <div className="vxms-c3__tile vxms-c3__tile--phi vxms-c3__tile--doc">
                    <div className="vxms-c3__tile-content">
                      <span className="vxms-c3__doc-k">Patient · Sample</span>
                      <span className="vxms-c3__doc-name">J. Morales</span>
                      <span className="vxms-c3__doc-line">DOB 1978-04-12</span>
                    </div>
                    <span className="vxms-c3__phi-badge" aria-hidden="true">PHI</span>
                  </div>
                  <div className="vxms-c3__tile vxms-c3__tile--safe">
                    <div className="vxms-c3__tile-content">
                      <span className="vxms-c3__tile-k">Specialty</span>
                      <span className="vxms-c3__tile-v">Cardiology · ES</span>
                    </div>
                  </div>
                  <div className="vxms-c3__tile vxms-c3__tile--safe">
                    <div className="vxms-c3__tile-content">
                      <span className="vxms-c3__tile-k">Mic Check</span>
                      <span className="vxms-c3__tile-v">Ready · Local</span>
                    </div>
                  </div>
                  <div className="vxms-c3__tile vxms-c3__tile--phi">
                    <div className="vxms-c3__tile-content">
                      <span className="vxms-c3__tile-k">Identifier</span>
                      <span className="vxms-c3__tile-v">MRN #884-209</span>
                    </div>
                    <span className="vxms-c3__phi-badge" aria-hidden="true">PHI</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="vxms-bcard__meta">
              <div className="vxms-bcard__meta-top">
                <span className="vxms-bcard__idx">03</span>
                <h3 className="vxms-bcard__name">Hide PHI</h3>
              </div>
              <p className="vxms-bcard__desc">Blur or remove identifiers with instant layout reflow.</p>
            </div>
          </article>

          {/* Card 4: Link related terms — precision compass rings + curved Bézier connectors */}
          <article className="vxms-bcard" role="listitem" style={{ '--i': 3 } as React.CSSProperties}>
            <div className={`vxms-bcard__stage vxms-c4${c4Bloom || reduced ? ' is-bloom' : ''}`}>
              <span className="vxms-c4__ring vxms-c4__ring--outer" aria-hidden="true" />
              <span className="vxms-c4__ring vxms-c4__ring--inner" aria-hidden="true" />
              <svg className="vxms-c4__lines" viewBox="0 0 342 368" fill="none" aria-hidden="true">
                <path d="M171 184 Q118 166 86 94" stroke="rgba(20,19,17,0.18)" strokeWidth="1.15" strokeDasharray="3 4" />
                <path d="M171 184 Q224 166 256 94" stroke="rgba(20,19,17,0.18)" strokeWidth="1.15" strokeDasharray="3 4" />
                <path d="M171 184 Q118 202 86 274" stroke="rgba(20,19,17,0.18)" strokeWidth="1.15" strokeDasharray="3 4" />
                <path d="M171 184 Q224 202 252 274" stroke="rgba(20,19,17,0.18)" strokeWidth="1.15" strokeDasharray="3 4" />
              </svg>
              <div className="vxms-c4__hub">
                <small>Core term</small>
                <strong>informed consent</strong>
              </div>
              <div className="vxms-c4__sat vxms-c4__sat--es">
                <span>ES</span>
                <b>consentimiento</b>
              </div>
              <div className="vxms-c4__sat vxms-c4__sat--fr">
                <span>FR</span>
                <b>consentement</b>
              </div>
              <div className="vxms-c4__sat vxms-c4__sat--ar">
                <span>AR</span>
                <b>موافقة مستنيرة</b>
              </div>
              <div className="vxms-c4__sat vxms-c4__sat--tb">
                <span>PROTOCOL</span>
                <b>Teach-back verified</b>
              </div>
            </div>
            <div className="vxms-bcard__meta">
              <div className="vxms-bcard__meta-top">
                <span className="vxms-bcard__idx">04</span>
                <h3 className="vxms-bcard__name">Link related terms</h3>
              </div>
              <p className="vxms-bcard__desc">Keep bilingual equivalents anchored to one concept.</p>
            </div>
          </article>

          {/* Card 5: Collaborate together — quiet room architectural banner + crisp ceramic matrix */}
          <article className="vxms-bcard" role="listitem" style={{ '--i': 4 } as React.CSSProperties}>
            <div className="vxms-bcard__stage vxms-c5">
              <div className="vxms-c5__banner">
                <img
                  src="/images/studio-bento/quiet-room-portrait.jpg"
                  alt="Sunlit hospital consultation room doorway with warm oak slats"
                  loading="lazy"
                  decoding="async"
                />
                <span className="vxms-c5__banner-scrim" aria-hidden="true" />
                <div className="vxms-c5__banner-copy">
                  <span>ROOM 4B · QUIET LINE</span>
                  <div className="vxms-c5__badges">
                    <span className="vxms-monogram vxms-monogram--sm" title="Dr. Patel">DP</span>
                    <span className="vxms-monogram vxms-monogram--sm vxms-monogram--accent" title="Rafi">RA</span>
                  </div>
                </div>
              </div>

              <div className="vxms-c5__grid">
                {COLLAB_CELLS.map((cell, idx) => {
                  const spiralRank = SPIRAL_ORDER.indexOf(idx as (typeof SPIRAL_ORDER)[number]);
                  const isLit = idx === 4 || (spiralRank !== -1 && spiralRank < c5Count) || reduced;
                  return (
                    <div key={cell.k} className={`vxms-c5__cell${isLit ? ' is-on' : ''}`}>
                      <span>{cell.k}</span>
                      <strong>{cell.v}</strong>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="vxms-bcard__meta">
              <div className="vxms-bcard__meta-top">
                <span className="vxms-bcard__idx">05</span>
                <h3 className="vxms-bcard__name">Collaborate together</h3>
              </div>
              <p className="vxms-bcard__desc">Align clinicians and interpreters on every intake.</p>
            </div>
          </article>

          {/* Card 6: Join from anywhere — bespoke CGI anodized obsidian & brass puck */}
          <article className="vxms-bcard" role="listitem" style={{ '--i': 5 } as React.CSSProperties}>
            <div className={`vxms-bcard__stage vxms-c6${!active ? ' is-paused' : ''}`}>
              <span className="vxms-c6__ring vxms-c6__ring--outer" aria-hidden="true" />
              <span className="vxms-c6__ring" aria-hidden="true" />
              <div className="vxms-c6__orbit">
                <OrbitIcons />
              </div>
              <div className="vxms-c6__hub" aria-hidden="true">
                <img
                  src="/images/studio-bento/studio-acoustic-orb.jpg"
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
                <span className="vxms-c6__hub-glyph">“V</span>
              </div>
            </div>
            <div className="vxms-bcard__meta">
              <div className="vxms-bcard__meta-top">
                <span className="vxms-bcard__idx">06</span>
                <h3 className="vxms-bcard__name">Join from anywhere</h3>
              </div>
              <p className="vxms-bcard__desc">Keep your desk alongside Zoom, Meet, Teams, or EHR.</p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------------------
   Section 2: Terracotta Live Recall Cinema (Image 1 Base + Image 2 EXACT Card)
   Holds ALL Image 2 material: All / Cardiology / Legal / Intake / Principles
   filters, #di-search-input live search, and all 5 Desk Index letterpress
   cards — alongside Bilingual Quotes, Certified Interpreters & Clinical Briefs.
   -------------------------------------------------------------------------- */
type IndexTag = 'All' | 'Cardiology' | 'Legal' | 'Intake' | 'Principles';
const INDEX_TAGS: readonly IndexTag[] = ['All', 'Cardiology', 'Legal', 'Intake', 'Principles'];

type SearchModeKey = 'index' | 'quotes' | 'interpreters' | 'briefs';

interface RecallCard {
  id: string;
  kind: SearchModeKey;
  indexNum: string;
  tag: string;
  quote?: string;
  ar?: boolean;
  pair: string;
  source: string;
  title?: string;
  img?: string;
  caption: string;
}

interface SearchPreset {
  key: SearchModeKey;
  label: string;
  pill1: string;
  query: string;
  pill2: string;
  matchIdx: number;
  cards: readonly RecallCard[];
}

const DESK_INDEX_CARDS: readonly RecallCard[] = [
  {
    id: 'c1',
    kind: 'index',
    indexNum: '01',
    tag: 'Principles',
    pair: 'Desk ethos',
    quote: 'Preparation is quiet work. The strongest interpreter enters the room before the first syllable.',
    source: 'VoxRelay Charter',
    caption: 'Matched · Charter principle (local)',
  },
  {
    id: 'c2',
    kind: 'index',
    indexNum: '02',
    tag: 'Cardiology',
    pair: 'EN ↔ ES',
    quote: 'informed consent — consentimiento informado. Confirm comprehension calmly without paraphrasing risk.',
    source: 'Outpatient Clinic',
    caption: 'Matched · consentimiento informado (ES)',
  },
  {
    id: 'c3',
    kind: 'index',
    indexNum: '03',
    tag: 'Legal',
    pair: 'EN ↔ ES',
    quote: 'without prejudice — sin perjuicio. Preserve formal register during settlement discussions.',
    source: 'Civil Deposition',
    caption: 'Matched · sin perjuicio (ES)',
  },
  {
    id: 'c4',
    kind: 'index',
    indexNum: '04',
    tag: 'Intake',
    pair: 'EN ↔ FR',
    quote: 'blood pressure — tension artérielle. Keep numeric units crisp and confirm baseline reading before triage.',
    source: 'Morning Intake',
    caption: 'Matched · tension artérielle (FR)',
  },
  {
    id: 'c5',
    kind: 'index',
    indexNum: '05',
    tag: 'Principles',
    pair: 'Local only',
    quote: 'No recordings, no transcripts, no cloud listener. What happens in the room stays in the room.',
    source: 'Privacy Standard',
    caption: 'Matched · Browser-local privacy rule',
  },
];

const SEARCH_PRESETS: readonly SearchPreset[] = [
  {
    key: 'index',
    label: 'Desk Index',
    pill1: 'EN ↔ ES',
    query: 'informed consent',
    pill2: 'CARDIOLOGY',
    matchIdx: 1,
    cards: DESK_INDEX_CARDS,
  },
  {
    key: 'quotes',
    label: 'Bilingual Quotes',
    pill1: 'ES · CONSENT',
    query: 'plain language',
    pill2: 'TEACH-BACK',
    matchIdx: 2,
    cards: [
      {
        id: 'q1',
        kind: 'quotes',
        indexNum: '01',
        tag: 'Pharma',
        pair: 'EN · PHARMA',
        quote: 'Pause before every dose change and verify units aloud.',
        source: 'Clinical Desk',
        caption: 'Matched medication counseling note',
      },
      {
        id: 'q2',
        kind: 'quotes',
        indexNum: '02',
        tag: 'Consent',
        pair: 'FR · CONSENT',
        quote: 'Le consentement éclairé exige des mots simples et vérifiés.',
        source: 'Intake Sheet',
        caption: 'French intake phrasing verified',
      },
      {
        id: 'q3',
        kind: 'quotes',
        indexNum: '03',
        tag: 'Consent',
        pair: 'ES · CONSENT',
        quote: 'Informed consent requires plain language, never assumptions.',
        source: 'Outpatient Clinic',
        caption: 'Matched · consentimiento informado (ES)',
      },
      {
        id: 'q4',
        kind: 'quotes',
        indexNum: '04',
        tag: 'Ethics',
        pair: 'AR · ETHICS',
        quote: 'الموافقة المستنيرة تعني الشرح الواضح قبل القرار.',
        ar: true,
        source: 'Practice Note',
        caption: 'Arabic ethics phrasing note',
      },
      {
        id: 'q5',
        kind: 'quotes',
        indexNum: '05',
        tag: 'Discharge',
        pair: 'EN · DISCHARGE',
        quote: 'Always ask the patient to teach back the return date.',
        source: 'Follow-Up Cue',
        caption: 'Discharge follow-up cue',
      },
    ],
  },
  {
    key: 'interpreters',
    label: 'Certified Interpreters',
    pill1: 'CARDIOLOGY',
    query: 'Spanish lead',
    pill2: 'CHI · ES',
    matchIdx: 1,
    cards: [
      {
        id: 'i1',
        kind: 'interpreters',
        indexNum: '01',
        tag: 'Oncology',
        pair: 'CMI · AR',
        title: 'Arabic oncology prep desk ready before morning clinic.',
        source: 'Prep Room 2A',
        img: '/images/studio-bento/quiet-room-portrait.jpg',
        caption: 'Available · Arabic oncology prep',
      },
      {
        id: 'i2',
        kind: 'interpreters',
        indexNum: '02',
        tag: 'Cardiology',
        pair: 'CHI · ES',
        title: 'Senior Spanish Lead prepared for informed consent.',
        source: 'Outpatient Clinic',
        img: '/images/editorial-ink/interpreter-at-work.webp',
        caption: 'Matched · Senior Spanish Lead (CHI)',
      },
      {
        id: 'i3',
        kind: 'interpreters',
        indexNum: '03',
        tag: 'Pediatrics',
        pair: 'MED · FR',
        title: 'French pediatric consultation desk and glossary set.',
        source: 'Desk Ready',
        img: '/images/studio-bento/interpreter-desk-hero.jpg',
        caption: 'French pediatric consultation desk',
      },
      {
        id: 'i4',
        kind: 'interpreters',
        indexNum: '04',
        tag: 'Discharge',
        pair: 'LEAD · ZH',
        title: 'Mandarin discharge coordination and teach-back sheet.',
        source: 'Ward 6C',
        img: '/images/editorial-pages/chapter-session.webp',
        caption: 'Mandarin discharge coordination',
      },
      {
        id: 'i5',
        kind: 'interpreters',
        indexNum: '05',
        tag: 'Intake',
        pair: 'COORD · PT',
        title: 'Portuguese scheduling lead aligned on UTC handoff.',
        source: 'Coordination',
        img: '/images/editorial-pages/organization-table.webp',
        caption: 'Portuguese scheduling lead',
      },
    ],
  },
  {
    key: 'briefs',
    label: 'Clinical Briefs',
    pill1: '14:30 UTC',
    query: 'consent #408',
    pill2: 'URGENT',
    matchIdx: 3,
    cards: [
      {
        id: 'b1',
        kind: 'briefs',
        indexNum: '01',
        tag: 'Triage · #118',
        pair: 'EN ↔ ES',
        title: 'ED Chest Pain Intake',
        quote: 'Twelve pre-session triage terms aligned for calm rapid intake.',
        source: '12 terms',
        caption: 'Pre-session triage glossary ready',
      },
      {
        id: 'b2',
        kind: 'briefs',
        indexNum: '02',
        tag: 'Pediatrics · #204',
        pair: 'EN ↔ FR',
        title: 'Vaccination Schedule',
        quote: 'Pediatric handout reviewed with crisp numeric dosage units.',
        source: '9 terms',
        caption: 'Pediatric handout reviewed',
      },
      {
        id: 'b3',
        kind: 'briefs',
        indexNum: '03',
        tag: 'Discharge · #309',
        pair: 'EN ↔ AR',
        title: 'Post-Op Wound Care',
        quote: 'Arabic discharge phrasing attached for family teach-back.',
        source: '14 terms',
        caption: 'Arabic discharge phrasing attached',
      },
      {
        id: 'b4',
        kind: 'briefs',
        indexNum: '04',
        tag: 'Urgent · #408',
        pair: '14:30 UTC',
        title: 'Cardiology Consent Brief',
        quote: 'MRN masked locally. Confirm plain-language consent before entry.',
        source: 'MRN Masked',
        caption: 'Matched · #408 Cardiology Intake ready',
      },
      {
        id: 'b5',
        kind: 'briefs',
        indexNum: '05',
        tag: 'Oncology · #512',
        pair: 'EN ↔ ES',
        title: 'Infusion Follow-Up',
        quote: 'Eighteen oncology terms verified without recording audio.',
        source: '18 terms',
        caption: 'Oncology briefing scheduled',
      },
    ],
  },
];

function LiveRecallSearchSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const rowRef = useRef<HTMLUListElement>(null);
  const reduced = useReducedMotion();
  const inView = useInViewport(sectionRef, 0.14);

  useScrollParallax(sectionRef, '--vxms-cinema-par', -30, inView && !reduced);

  const [presetIdx, setPresetIdx] = useState(0);
  const [selectedTag, setSelectedTag] = useState<IndexTag>('All');
  const [userQuery, setUserQuery] = useState('');
  const [phase, setPhase] = useState<'exit' | 'enter' | 'pill1' | 'typing' | 'matched'>(
    reduced ? 'matched' : 'enter',
  );
  const [typedLen, setTypedLen] = useState(reduced ? SEARCH_PRESETS[0].query.length : 0);
  const [manualNonce, setManualNonce] = useState(0);

  const preset = SEARCH_PRESETS[presetIdx];
  const isUserFiltering =
    preset.key === 'index' && (selectedTag !== 'All' || userQuery.trim().length > 0);

  const displayedCards = useMemo(() => {
    if (preset.key !== 'index') return preset.cards;
    const q = userQuery.trim().toLowerCase();
    return preset.cards.filter((c) => {
      if (selectedTag !== 'All' && c.tag !== selectedTag) return false;
      if (!q) return true;
      return `${c.quote ?? ''} ${c.tag} ${c.pair} ${c.source}`.toLowerCase().includes(q);
    });
  }, [preset, selectedTag, userQuery]);

  // Run automated Live Recall Cinema loop only when NOT actively filtered by user
  useEffect(() => {
    if (reduced || !inView || isUserFiltering) return;

    let alive = true;
    const timers: number[] = [];

    const runPreset = (idx: number) => {
      if (!alive) return;
      const target = SEARCH_PRESETS[idx];
      setPhase('enter');
      setTypedLen(0);

      timers.push(window.setTimeout(() => alive && setPhase('pill1'), 360));

      const typeStart = 760;
      timers.push(window.setTimeout(() => alive && setPhase('typing'), typeStart));
      for (let i = 1; i <= target.query.length; i += 1) {
        timers.push(
          window.setTimeout(() => alive && setTypedLen(i), typeStart + i * 58),
        );
      }

      const matchTime = typeStart + target.query.length * 58 + 300;
      timers.push(window.setTimeout(() => alive && setPhase('matched'), matchTime));

      timers.push(window.setTimeout(() => alive && setPhase('exit'), 5480));
      timers.push(
        window.setTimeout(() => {
          if (!alive) return;
          setPresetIdx((prev) => (prev + 1) % SEARCH_PRESETS.length);
        }, 6000),
      );
    };

    runPreset(presetIdx);
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [presetIdx, inView, reduced, manualNonce, isUserFiltering]);

  // Smoothly auto-center active card on narrow horizontal scroll-snap filmstrip
  useEffect(() => {
    if (phase !== 'matched' || isUserFiltering) return;
    const row = rowRef.current;
    if (!row || row.scrollWidth <= row.clientWidth + 4) return;
    const activeCard = row.children[preset.matchIdx] as HTMLElement | undefined;
    if (!activeCard) return;
    const targetLeft = activeCard.offsetLeft - (row.clientWidth - activeCard.offsetWidth) / 2;
    if (typeof row.scrollTo === 'function') {
      row.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: reduced ? 'auto' : 'smooth',
      });
    } else {
      row.scrollLeft = Math.max(0, targetLeft);
    }
  }, [phase, preset.matchIdx, presetIdx, reduced, isUserFiltering]);

  const handleSelectPreset = (idx: number) => {
    setSelectedTag('All');
    setUserQuery('');
    if (idx === presetIdx && !reduced) {
      setManualNonce((n) => n + 1);
      return;
    }
    setPresetIdx(idx);
    if (reduced) {
      setPhase('matched');
      setTypedLen(SEARCH_PRESETS[idx].query.length);
    } else {
      setManualNonce((n) => n + 1);
    }
  };

  const handleFilterTag = (tag: IndexTag) => {
    setPresetIdx(0);
    setSelectedTag(tag);
    if (tag === 'All' && userQuery.trim() === '') {
      setManualNonce((n) => n + 1);
    } else {
      setPhase('matched');
    }
  };

  const handleSearchChange = (value: string) => {
    setPresetIdx(0);
    setUserQuery(value);
    if (value.trim() === '' && selectedTag === 'All') {
      setManualNonce((n) => n + 1);
    } else {
      setPhase('matched');
    }
  };

  const activeFilterSummary = isUserFiltering
    ? `${selectedTag === 'All' ? 'All prepared notes' : `Made for ${selectedTag}`} · ${String(displayedCards.length).padStart(2, '0')} ${displayedCards.length === 1 ? 'entry' : 'entries'}`
    : `${String(displayedCards.length).padStart(2, '0')} entries · Local recall`;

  return (
    <section
      ref={sectionRef}
      className={`vxms-search${phase === 'matched' ? ' is-resolved' : ''}${isUserFiltering ? ' is-filtering' : ''}`}
      id="motion-live-search"
      aria-labelledby="vxms-search-heading"
    >
      {/* Volumetric CGI terracotta lighting, 35mm film grain & rim light */}
      <div className="vxms-search__keylight" aria-hidden="true" />
      <div className="vxms-search__grain" aria-hidden="true" />
      <div className="vxms-search__rim" aria-hidden="true" />

      <div className="vxms-search__frame">
        <div className="vxms-search__hud" aria-hidden="true">
          <span>FRAME 0{presetIdx + 1} / 04</span>
          <span>LIVE RECALL · DESK INDEX</span>
          <span>LOCAL · NO AUDIO</span>
        </div>

        <div className="vxms-search__inner">
          <p id="vxms-search-heading" className="vxms-search__eyebrow">
            Live Recall Cinema · All prepared notes
          </p>

          {/* Animated cinema search capsule with live input when typing */}
          <div className="vxms-search__bar" aria-live="polite">
            <div className="vxms-search__bar-content">
              {isUserFiltering ? (
                <>
                  <span className="vxms-search__pill">
                    {selectedTag === 'All' ? 'FILTERED' : selectedTag.toUpperCase()}
                  </span>
                  <span className="vxms-search__typed">
                    {userQuery.trim() || `${displayedCards.length} match${displayedCards.length === 1 ? '' : 'es'}`}
                  </span>
                </>
              ) : (
                <>
                  {(phase === 'pill1' || phase === 'typing' || phase === 'matched') && (
                    <span className="vxms-search__pill">{preset.pill1}</span>
                  )}
                  {phase === 'typing' && (
                    <span className="vxms-search__typed">
                      {preset.query.slice(0, typedLen)}
                      <span className="vxms-search__caret" aria-hidden="true" />
                    </span>
                  )}
                  {phase === 'matched' && (
                    <span className="vxms-search__pill vxms-search__pill--accent">{preset.pill2}</span>
                  )}
                  {(phase === 'enter' || phase === 'exit') && (
                    <span className="vxms-search__caret" aria-hidden="true" />
                  )}
                </>
              )}
            </div>
            <span className="vxms-search__scan-beam" aria-hidden="true" />
          </div>

          {/* Image 2 filter rail + search box merged cleanly inside Image 1 */}
          <div className="vxms-search__dock">
            <div className="vxms-search__filters" role="group" aria-label="Filter desk index cards">
              {INDEX_TAGS.map((tag) => {
                const isActive = preset.key === 'index' && selectedTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={isActive}
                    className={`vxms-search__ftag${isActive ? ' is-active' : ''}`}
                    onClick={() => handleFilterTag(tag)}
                  >
                    <span>{tag}</span>
                    {isActive && <i aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            <label className="vxms-search__input-wrap" htmlFor="di-search-input">
              <span className="vxms-search__input-icon" aria-hidden="true">⌕</span>
              <input
                id="di-search-input"
                type="search"
                value={userQuery}
                placeholder="Search by word, script, or context…"
                onChange={(e) => handleSearchChange(e.target.value)}
              />
              {userQuery && (
                <button
                  type="button"
                  className="vxms-search__clear"
                  aria-label="Clear search"
                  onClick={() => handleSearchChange('')}
                >
                  ×
                </button>
              )}
            </label>
          </div>

          <div className="vxms-search__status-row">
            <span className="vxms-search__status">{activeFilterSummary}</span>
            <div className="vxms-search__modes" role="tablist" aria-label="Search recall modes">
              {SEARCH_PRESETS.map((p, idx) => (
                <button
                  key={p.key}
                  type="button"
                  role="tab"
                  aria-selected={presetIdx === idx}
                  className={`vxms-search__mode${presetIdx === idx ? ' is-active' : ''}`}
                  onClick={() => handleSelectPreset(idx)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Exact Image 2 letterpress ivory card design inside Image 1's terracotta cinema stage */}
        <div className="vxms-search__stage">
          <div className="vxms-search__floor-glow" aria-hidden="true" />
          <ul
            ref={rowRef}
            className={`vxms-search__row${displayedCards.length === 1 ? ' is-solo' : ''}${displayedCards.length <= 2 ? ' is-compact' : ''}`}
            aria-label="Filtered desk note cards"
          >
            {displayedCards.length === 0 ? (
              <li className="vxms-search__empty">
                No matching cards. Clear the search or choose All.
              </li>
            ) : (
              displayedCards.map((card, idx) => {
                const isMatch = isUserFiltering
                  ? displayedCards.length === 1
                  : phase === 'matched' && idx === preset.matchIdx;
                const center = (displayedCards.length - 1) / 2;
                const offset = idx - center;
                const cls = [
                  'vxms-rcard',
                  phase === 'exit' && !isUserFiltering ? 'is-out' : 'is-in',
                  isMatch ? 'is-match' : '',
                  isUserFiltering ? 'is-filtered' : '',
                ]
                  .filter(Boolean)
                  .join(' ');
                const delayMs = isUserFiltering ? idx * 42 : phase === 'exit' ? idx * 35 : idx * 58;

                return (
                  <li
                    key={card.id}
                    className={cls}
                    style={
                      {
                        transitionDelay: `${delayMs}ms`,
                        '--tilt': `${isUserFiltering ? 0 : offset * -2.1}deg`,
                      } as React.CSSProperties
                    }
                  >
                    <article className="vxms-rcard__inner">
                      {/* Image 2 EXACT top header row (fixed spacing between index number and tag) */}
                      <div className="vxms-rcard__top">
                        <span className="vxms-rcard__num">{card.indexNum}</span>
                        <span className="vxms-rcard__tag-pill">{card.tag}</span>
                      </div>

                      {/* Optional photo plate for Certified Interpreters mode */}
                      {card.kind === 'interpreters' && card.img && (
                        <div className="vxms-rcard__plate">
                          <img
                            src={card.img}
                            alt={card.title ?? card.tag}
                            loading="lazy"
                            decoding="async"
                          />
                        </div>
                      )}

                      {/* Exact Image 2 centered quote glyph + Newsreader serif typography */}
                      {card.kind !== 'interpreters' && (
                        <span className="vxms-rcard__marks" aria-hidden="true">“</span>
                      )}

                      {card.title && (
                        <h3 className="vxms-rcard__brief-title">{card.title}</h3>
                      )}

                      {card.quote && (
                        <p className={`vxms-rcard__quote${card.ar ? ' vxms-rcard__quote--ar' : ''}`}>
                          {card.quote}
                        </p>
                      )}

                      {/* Image 2 EXACT hairline footer */}
                      <div className="vxms-rcard__foot">
                        <span>{card.pair}</span>
                        <em>{card.source}</em>
                      </div>
                    </article>

                    {/* Image 1 expanding caption drawer on active lifted match */}
                    <div className="vxms-rcard__caption">
                      <span className="vxms-rcard__cap-dot" aria-hidden="true" />
                      <span>{card.caption}</span>
                    </div>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------------------
   Combined Export — Cinema Bento Studio (4 + Title of 5) + Live Recall Cinema (1 + Cards/Content of 2)
   -------------------------------------------------------------------------- */
export function MotionShowcaseSections() {
  return (
    <div className="vxms-root" data-vr-motion-showcase="true">
      <BentoStudioSection />
      <LiveRecallSearchSection />
    </div>
  );
}
