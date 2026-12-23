import { useCallback, useEffect, useRef, useState } from 'react';
import './motion-showcase-sections.css';

/* --------------------------------------------------------------------------
   Shared helpers: IntersectionObserver + reduced motion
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

function useInViewport(ref: React.RefObject<HTMLElement | null>, threshold = 0.18): boolean {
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

/* --------------------------------------------------------------------------
   1. Bento — 6-Card Horizontal Carousel ("Build your session, your way")
   -------------------------------------------------------------------------- */
const SPECIALTY_CYCLES = [
  {
    pill: 'CARDIOLOGY · ES',
    c1Tag: 'ES · CONSENT',
    c1Text: 'consentimiento informado',
    c3Tag: 'AR · DOSAGE',
    c3Text: 'جدول الجرعات',
    c4Text: '48kHz Ready',
  },
  {
    pill: 'ONCOLOGY · FR',
    c1Tag: 'FR · PROTOCOL',
    c1Text: 'plan de traitement',
    c3Tag: 'AR · CARE',
    c3Text: 'خطة الرعاية',
    c4Text: '48kHz Ready',
  },
  {
    pill: 'DISCHARGE · AR',
    c1Tag: 'ES · FOLLOW-UP',
    c1Text: 'alta hospitalaria',
    c3Tag: 'AR · SUMMARY',
    c3Text: 'ملخص الخروج',
    c4Text: '48kHz Ready',
  },
] as const;

type PhiMode = 'show' | 'blur' | 'hide';
const PHI_CYCLE: readonly PhiMode[] = ['show', 'blur', 'hide'];

const COLLAB_CELLS = [
  { k: 'TERM', v: 'Consent' },
  { k: 'LANG', v: 'EN ↔ ES' },
  { k: 'CHECK', v: 'Mic ok' },
  { k: 'BRIEF', v: '#408' },
  { k: 'PHI', v: 'Masked' },
  { k: 'UNIT', v: 'Cardio' },
  { k: 'NOTE', v: 'Teach-back' },
  { k: 'TIME', v: '14:30 UTC' },
  { k: 'SYNC', v: 'Local' },
] as const;

// Spiral wave activation order excluding center slot (index 4 sits under avatars)
const SPIRAL_ORDER = [0, 1, 2, 5, 8, 7, 6, 3] as const;

function OrbitIcons() {
  return (
    <>
      <div className="vxms-c6__node" style={{ '--i': 0 } as React.CSSProperties} title="Zoom">
        <span className="vxms-c6__node-inner">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="6" width="12" height="12" rx="3" />
            <path d="m15 10 6-3.2v10.4L15 14" />
          </svg>
        </span>
      </div>
      <div className="vxms-c6__node" style={{ '--i': 1 } as React.CSSProperties} title="Meet">
        <span className="vxms-c6__node-inner">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 7a2 2 0 0 1 2-2h9l4 4v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
            <path d="M10 11h4m-2-2v4" />
          </svg>
        </span>
      </div>
      <div className="vxms-c6__node" style={{ '--i': 2 } as React.CSSProperties} title="Teams">
        <span className="vxms-c6__node-inner">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="9" cy="8" r="3" />
            <circle cx="16.5" cy="9.5" r="2.2" />
            <path d="M4 19a5 5 0 0 1 10 0" />
            <path d="M14.5 18.5a3.5 3.5 0 0 1 5.5-2.8" />
          </svg>
        </span>
      </div>
      <div className="vxms-c6__node" style={{ '--i': 3 } as React.CSSProperties} title="EHR">
        <span className="vxms-c6__node-inner">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
      </div>
      <div className="vxms-c6__node" style={{ '--i': 4 } as React.CSSProperties} title="Voice check">
        <span className="vxms-c6__node-inner">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
        </span>
      </div>
      <div className="vxms-c6__node" style={{ '--i': 5 } as React.CSSProperties} title="WebRTC">
        <span className="vxms-c6__node-inner">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="8" />
            <path d="M4.5 12h15M12 4a11.5 11.5 0 0 1 0 16M12 4a11.5 11.5 0 0 0 0 16" />
          </svg>
        </span>
      </div>
    </>
  );
}

function BentoCarouselSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const inView = useInViewport(sectionRef, 0.14);
  const active = inView && !reduced;

  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  // Card 1: Search by specialty burst loop
  const [c1Idx, setC1Idx] = useState(0);
  const [c1Burst, setC1Burst] = useState(false);

  // Card 2: 5-beat organize sequence (0..8 covers beats + 4 chip pops)
  const [c2Step, setC2Step] = useState(8);

  // Card 3: Hide PHI 3-way segmented pill
  const [phiMode, setPhiMode] = useState<PhiMode>('show');
  const phiManualRef = useRef(false);

  // Card 4: Link related terms bloom
  const [c4Bloom, setC4Bloom] = useState(true);

  // Card 5: Collaborate spiral wave
  const [c5Count, setC5Count] = useState(8);

  const syncScrollButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    syncScrollButtons();
    window.addEventListener('resize', syncScrollButtons, { passive: true });
    return () => window.removeEventListener('resize', syncScrollButtons);
  }, [syncScrollButtons]);

  const scrollTrack = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 342, behavior: reduced ? 'auto' : 'smooth' });
  };

  // Card 1 loop: pill → burst (hold 2.1s) → collapse → next specialty
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const timers: number[] = [];
    const run = () => {
      if (!alive) return;
      setC1Burst(false);
      timers.push(window.setTimeout(() => alive && setC1Burst(true), 880));
      timers.push(window.setTimeout(() => alive && setC1Burst(false), 3280));
      timers.push(
        window.setTimeout(() => {
          if (!alive) return;
          setC1Idx((i) => (i + 1) % SPECIALTY_CYCLES.length);
          run();
        }, 4180),
      );
    };
    run();
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [active]);

  // Card 2 loop: 5-beat left-aligned choreography (chips 185ms apart)
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const timers: number[] = [];
    const run = () => {
      if (!alive) return;
      setC2Step(0);
      timers.push(window.setTimeout(() => alive && setC2Step(1), 220));
      timers.push(window.setTimeout(() => alive && setC2Step(2), 620));
      timers.push(window.setTimeout(() => alive && setC2Step(3), 1020));
      timers.push(window.setTimeout(() => alive && setC2Step(4), 1205));
      timers.push(window.setTimeout(() => alive && setC2Step(5), 1390));
      timers.push(window.setTimeout(() => alive && setC2Step(6), 1575));
      timers.push(window.setTimeout(() => alive && setC2Step(7), 2020));
      timers.push(window.setTimeout(() => alive && setC2Step(8), 2400));
      timers.push(window.setTimeout(() => alive && run(), 4900));
    };
    run();
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [active]);

  // Card 3 loop: Show → Blur → Hide (pauses auto-advance briefly if user clicks)
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      if (phiManualRef.current) {
        phiManualRef.current = false;
        return;
      }
      setPhiMode((m) => PHI_CYCLE[(PHI_CYCLE.indexOf(m) + 1) % PHI_CYCLE.length]);
    }, 2400);
    return () => clearInterval(id);
  }, [active]);

  // Card 4 loop: hub scales to 0.92 while 4 satellites bloom
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      setC4Bloom((b) => !b);
    }, 2500);
    return () => clearInterval(id);
  }, [active]);

  // Card 5 loop: spiral wave (75ms step)
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const timers: number[] = [];
    const run = () => {
      if (!alive) return;
      setC5Count(0);
      SPIRAL_ORDER.forEach((_, idx) => {
        timers.push(window.setTimeout(() => alive && setC5Count(idx + 1), 240 + idx * 75));
      });
      timers.push(window.setTimeout(() => alive && run(), 3600));
    };
    run();
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [active]);

  const c1 = SPECIALTY_CYCLES[c1Idx];

  return (
    <section
      ref={sectionRef}
      className="vxms-bento"
      id="motion-bento"
      aria-labelledby="vxms-bento-heading"
    >
      <div className="vxms-bento__inner">
        <div className="vxms-bento__head">
          <div>
            <p className="vxms-bento__eyebrow">04 · Session toolkit</p>
            <h2 id="vxms-bento-heading" className="vxms-bento__title">
              Build your session, your way
            </h2>
          </div>
          <div className="vxms-bento__nav" role="group" aria-label="Carousel controls">
            <button
              type="button"
              className="vxms-bento__arrow"
              aria-label="Scroll cards left"
              disabled={!canPrev}
              onClick={() => scrollTrack(-1)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div className="vxms-bento__track-wrap">
        <div
          ref={trackRef}
          className="vxms-bento__track"
          onScroll={syncScrollButtons}
          role="list"
          aria-label="VOXRELAY session capabilities"
        >
          {/* Card 1: Search by specialty */}
          <article className="vxms-bcard" role="listitem">
            <div className={`vxms-bcard__stage vxms-c1${c1Burst || reduced ? ' is-burst' : ''}`}>
              <div className="vxms-c1__pill" aria-live="off">
                <span className="vxms-c1__dot" aria-hidden="true" />
                {c1.pill}
              </div>
              <div className="vxms-c1__tile vxms-c1__tile--1">
                <span className="vxms-c1__tag">{c1.c1Tag}</span>
                <span className="vxms-c1__text">{c1.c1Text}</span>
              </div>
              <div className="vxms-c1__tile vxms-c1__tile--2">
                <img src="/images/opening-prep-room.jpg" alt="Prepared clinical consultation room" loading="lazy" decoding="async" />
              </div>
              <div className="vxms-c1__tile vxms-c1__tile--3">
                <span className="vxms-c1__tag">{c1.c3Tag}</span>
                <span className="vxms-c1__text vxms-c1__text--ar">{c1.c3Text}</span>
              </div>
              <div className="vxms-c1__tile vxms-c1__tile--4">
                <span className="vxms-c1__tag">LOCAL MIC</span>
                <span className="vxms-c1__ready">{c1.c4Text}</span>
              </div>
            </div>
            <div className="vxms-bcard__meta">
              <h3 className="vxms-bcard__name">Search by specialty</h3>
              <p className="vxms-bcard__desc">Recall bilingual terms and briefs by clinic code.</p>
            </div>
          </article>

          {/* Card 2: Organize your briefs */}
          <article className="vxms-bcard" role="listitem">
            <div className="vxms-bcard__stage">
              <div className="vxms-c2">
                <div className={`vxms-c2__beat vxms-c2__handle${c2Step >= 1 ? ' is-on' : ''}`}>
                  <img className="vxms-c2__avatar" src="/images/editorial-ink/interpreter-at-work.webp" alt="" loading="lazy" decoding="async" />
                  <span>@dr.patel</span>
                </div>
                <span className={`vxms-c2__beat vxms-c2__word${c2Step >= 2 ? ' is-on' : ''}`}>shared</span>
                <div className={`vxms-c2__beat vxms-c2__tray${c2Step >= 2 ? ' is-on' : ''}`}>
                  <span className={`vxms-c2__chip${c2Step >= 3 ? ' is-on' : ''}`}>ES</span>
                  <span className={`vxms-c2__chip${c2Step >= 4 ? ' is-on' : ''}`}>AR</span>
                  <span className={`vxms-c2__chip${c2Step >= 5 ? ' is-on' : ''}`}>PDF</span>
                  <span className={`vxms-c2__chip vxms-c2__chip--ink${c2Step >= 6 ? ' is-on' : ''}`}>48k</span>
                </div>
                <span className={`vxms-c2__beat vxms-c2__word${c2Step >= 7 ? ' is-on' : ''}`}>to</span>
                <div className={`vxms-c2__beat vxms-c2__dest${c2Step >= 8 ? ' is-on' : ''}`}>
                  <span className="vxms-c2__dest-dot" aria-hidden="true" />
                  Cardiology Intake #408
                </div>
              </div>
            </div>
            <div className="vxms-bcard__meta">
              <h3 className="vxms-bcard__name">Organize your briefs</h3>
              <p className="vxms-bcard__desc">Route language packs and handouts before call time.</p>
            </div>
          </article>

          {/* Card 3: Hide PHI */}
          <article className="vxms-bcard" role="listitem">
            <div className="vxms-bcard__stage vxms-c3">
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
                  <div className="vxms-c3__tile vxms-c3__tile--phi vxms-c3__tile--phi1 vxms-c3__tile--photo">
                    <div className="vxms-c3__tile-content">
                      <img src="/images/editorial-pages/interpreter-desk.webp" alt="Clinical session desk preview" loading="lazy" decoding="async" />
                    </div>
                    <span className="vxms-c3__phi-badge" aria-hidden="true">PHI</span>
                  </div>
                  <div className="vxms-c3__tile vxms-c3__tile--safe vxms-c3__tile--safe1">
                    <div className="vxms-c3__tile-content">
                      <span className="vxms-c3__tile-k">Specialty</span>
                      <span className="vxms-c3__tile-v">Cardiology · ES</span>
                    </div>
                  </div>
                  <div className="vxms-c3__tile vxms-c3__tile--safe vxms-c3__tile--safe2">
                    <div className="vxms-c3__tile-content">
                      <span className="vxms-c3__tile-k">Mic Check</span>
                      <span className="vxms-c3__tile-v">48kHz Ch. A</span>
                    </div>
                  </div>
                  <div className="vxms-c3__tile vxms-c3__tile--phi vxms-c3__tile--phi2">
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
              <h3 className="vxms-bcard__name">Hide PHI</h3>
              <p className="vxms-bcard__desc">Blur or remove identifiers with instant layout reflow.</p>
            </div>
          </article>

          {/* Card 4: Link related terms */}
          <article className="vxms-bcard" role="listitem">
            <div className={`vxms-bcard__stage vxms-c4${c4Bloom || reduced ? ' is-bloom' : ''}`}>
              <svg className="vxms-c4__lines" viewBox="0 0 322 348" fill="none" aria-hidden="true">
                <line x1="161" y1="174" x2="83" y2="90" stroke="rgba(20,19,17,0.14)" strokeDasharray="3 4" />
                <line x1="161" y1="174" x2="239" y2="90" stroke="rgba(20,19,17,0.14)" strokeDasharray="3 4" />
                <line x1="161" y1="174" x2="83" y2="258" stroke="rgba(20,19,17,0.14)" strokeDasharray="3 4" />
                <line x1="161" y1="174" x2="233" y2="258" stroke="rgba(20,19,17,0.14)" strokeDasharray="3 4" />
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
              <h3 className="vxms-bcard__name">Link related terms</h3>
              <p className="vxms-bcard__desc">Keep bilingual equivalents anchored to one concept.</p>
            </div>
          </article>

          {/* Card 5: Collaborate together */}
          <article className="vxms-bcard" role="listitem">
            <div className="vxms-bcard__stage vxms-c5">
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
                <div className="vxms-c5__avatars">
                  <div className="vxms-c5__av-wrap">
                    <img className="vxms-c5__av" src="/images/editorial-ink/interpreter-at-work.webp" alt="@dr.patel avatar" loading="lazy" decoding="async" />
                    <span className="vxms-c5__av-tag">@dr.patel</span>
                  </div>
                  <div className="vxms-c5__av-wrap">
                    <img className="vxms-c5__av" src="/images/editorial-pages/chapter-prepare.webp" alt="@rafi avatar" loading="lazy" decoding="async" />
                    <span className="vxms-c5__av-tag">@rafi</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="vxms-bcard__meta">
              <h3 className="vxms-bcard__name">Collaborate together</h3>
              <p className="vxms-bcard__desc">Align clinicians and interpreters on every intake.</p>
            </div>
          </article>

          {/* Card 6: Join from anywhere */}
          <article className="vxms-bcard" role="listitem">
            <div className={`vxms-bcard__stage vxms-c6${!active ? ' is-paused' : ''}`}>
              <span className="vxms-c6__ring" aria-hidden="true" />
              <div className="vxms-c6__orbit">
                <OrbitIcons />
              </div>
              <div className="vxms-c6__hub" aria-hidden="true">“V</div>
            </div>
            <div className="vxms-bcard__meta">
              <h3 className="vxms-bcard__name">Join from anywhere</h3>
              <p className="vxms-bcard__desc">Keep your desk alongside Zoom, Meet, Teams, or EHR.</p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------------------
   2. AI Scan — Tactile Clinical Consent Brief + 60fps Canvas Dot-Matrix Wave
   -------------------------------------------------------------------------- */
type ScanAct = 0 | 1 | 2 | 3;

function AiScanSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef(0);
  const reduced = useReducedMotion();
  const inView = useInViewport(sectionRef, 0.2);

  const [act, setAct] = useState<ScanAct>(reduced ? 3 : 0);
  const [litCount, setLitCount] = useState<number>(reduced ? 4 : 0);
  const [runNonce, setRunNonce] = useState(0);

  const startDotWave = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || reduced) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      return;
    }
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth || 386;
    const height = canvas.clientHeight || 350;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = width * 0.5;
    const cy = height * 0.48;
    const maxRadius = Math.hypot(cx, cy) + 46;
    const start = performance.now();
    const duration = 1650;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const draw = (now: number) => {
      if (!ctx) return;
      const t = Math.min(1, (now - start) / duration);
      // Scale ease mimicking 0.22 -> 1 expansion
      const eased = 0.22 + 0.78 * (1 - Math.pow(1 - t, 3));
      const radius = maxRadius * eased;
      const bandWidth = 74;

      ctx.clearRect(0, 0, width, height);
      const step = 15;
      const fadeOut = t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1;

      for (let y = step * 0.5; y < height; y += step) {
        for (let x = step * 0.5; x < width; x += step) {
          const dist = Math.hypot(x - cx, y - cy);
          const delta = Math.abs(dist - radius);
          if (delta > bandWidth) continue;
          const intensity = Math.pow(1 - delta / bandWidth, 1.8) * fadeOut;
          if (intensity <= 0.03) continue;
          const r = 1.15 + intensity * 2.1;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(228,78,36,${(intensity * 0.88).toFixed(3)})`;
          ctx.fill();
        }
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, width, height);
        rafRef.current = 0;
      }
    };

    rafRef.current = requestAnimationFrame(draw);
  }, [reduced]);

  useEffect(() => {
    if (reduced) {
      return;
    }
    if (!inView) return;

    let alive = true;
    const timers: number[] = [];

    const cycle = () => {
      if (!alive) return;
      setAct(0);
      setLitCount(0);

      // Act 1: Pointer cursor glides onto + Prep brief and presses
      timers.push(window.setTimeout(() => alive && setAct(1), 520));
      // Act 2: Pulse + 60fps canvas dot-matrix wave + highlight illumination
      timers.push(
        window.setTimeout(() => {
          if (!alive) return;
          setAct(2);
          startDotWave();
        }, 1480),
      );
      timers.push(window.setTimeout(() => alive && setLitCount(1), 1740));
      timers.push(window.setTimeout(() => alive && setLitCount(2), 1980));
      timers.push(window.setTimeout(() => alive && setLitCount(3), 2220));
      timers.push(window.setTimeout(() => alive && setLitCount(4), 2460));
      // Act 3: 6 unobstructed orbital pill tags spring outward
      timers.push(window.setTimeout(() => alive && setAct(3), 2950));
      // Full loop every 7.2s
      timers.push(window.setTimeout(() => alive && cycle(), 7200));
    };

    cycle();
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [inView, reduced, runNonce, startDotWave]);

  const replayScan = () => {
    if (reduced) return;
    setRunNonce((n) => n + 1);
  };

  const scanClass = [
    'vxms-scan',
    !inView || reduced ? 'is-paused' : '',
    act >= 1 ? 'is-cursor' : '',
    act === 2 ? 'is-pulse is-scanning' : '',
    act === 3 ? 'is-tagged' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section
      ref={sectionRef}
      className={scanClass}
      id="motion-ai-scan"
      aria-labelledby="vxms-scan-heading"
    >
      <div className="vxms-scan__header">
        <p className="vxms-scan__eyebrow">AI Scan · Prep Brief Preview</p>
        <h2 id="vxms-scan-heading" className="vxms-scan__title">
          From intake brief to bilingual cues
        </h2>
      </div>

      <div className="vxms-scan__stage">
        {/* Receding paper sheet: Session Checklist */}
        <div className="vxms-scan__ghost vxms-scan__ghost--left" aria-hidden="true">
          <div className="vxms-scan__ghost-k">Prep Desk</div>
          <p className="vxms-scan__ghost-t">Session Checklist</p>
          <div className="vxms-scan__ghost-line" />
          <div className="vxms-scan__ghost-line vxms-scan__ghost-line--m" />
          <div className="vxms-scan__ghost-line vxms-scan__ghost-line--s" />
          <div className="vxms-scan__ghost-line" />
          <div className="vxms-scan__ghost-line vxms-scan__ghost-line--m" />
        </div>

        {/* Receding paper sheet: Glossary Queue */}
        <div className="vxms-scan__ghost vxms-scan__ghost--right" aria-hidden="true">
          <div className="vxms-scan__ghost-k">Terminology</div>
          <p className="vxms-scan__ghost-t">Glossary Queue</p>
          <div className="vxms-scan__ghost-line vxms-scan__ghost-line--m" />
          <div className="vxms-scan__ghost-line" />
          <div className="vxms-scan__ghost-line vxms-scan__ghost-line--s" />
          <div className="vxms-scan__ghost-line vxms-scan__ghost-line--m" />
          <div className="vxms-scan__ghost-line" />
        </div>

        {/* Center warm ivory paper brief */}
        <div className="vxms-scan__card-wrap">
          <article className="vxms-scan__card">
            <button
              type="button"
              className="vxms-scan__replay-hit"
              aria-label="Replay AI dot-matrix scan preview"
              onClick={replayScan}
            />
            <canvas ref={canvasRef} className="vxms-scan__canvas" aria-hidden="true" />
            <div className="vxms-scan__card-top">
              <span>CARDIOLOGY CONSENT BRIEF · #408</span>
              <span>14:30 UTC</span>
            </div>
            <h3 className="vxms-scan__card-title">Cardiology Intake</h3>
            <p className="vxms-scan__prose">
              Review{' '}
              <span className={`vxms-scan__hl${litCount >= 1 ? ' is-lit' : ''}`}>
                informed consent
              </span>{' '}
              before confirming baseline{' '}
              <span className={`vxms-scan__hl${litCount >= 2 ? ' is-lit' : ''}`}>
                blood pressure
              </span>{' '}
              targets and the post-visit{' '}
              <span className={`vxms-scan__hl${litCount >= 3 ? ' is-lit' : ''}`}>
                dosage schedule
              </span>
              . Redact{' '}
              <span className={`vxms-scan__hl${litCount >= 4 ? ' is-lit' : ''}`}>
                MRN #884-209
              </span>{' '}
              prior to saving notes.
            </p>
            <div className="vxms-scan__wave-row">
              <span className="vxms-scan__bars" aria-hidden="true">
                <i /><i /><i /><i /><i /><i />
              </span>
              <span className="vxms-scan__wave-label">
                48kHz Channel A · EN ↔ ES · FR · AR
              </span>
            </div>
            <div className="vxms-scan__card-foot">
              <span className="vxms-scan__clinician">
                <img src="/images/editorial-ink/interpreter-at-work.webp" alt="" loading="lazy" decoding="async" />
                <span>Dr. A. Patel · Local sample brief</span>
              </span>
              <button
                type="button"
                className={`vxms-scan__cta${act === 2 ? ' is-pressed' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  replayScan();
                }}
              >
                + Prep brief
              </button>
            </div>
          </article>

          {/* Animated pointer cursor */}
          <svg
            className="vxms-scan__cursor"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M5 3l14 9-6.2 1.4L10 19.5 5 3z"
              fill="#141311"
              stroke="#FFFFFF"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* 6 unobstructed orbital floating pill tags */}
        <div className="vxms-scan__tag-row">
          <div className="vxms-scan__tag vxms-scan__tag--1">
            <code>ES</code> consentimiento informado
          </div>
          <div className="vxms-scan__tag vxms-scan__tag--2">
            <code>FR</code> tension artérielle
          </div>
          <div className="vxms-scan__tag vxms-scan__tag--3 vxms-scan__tag--ar">
            <code>AR</code> جدول الجرعات
          </div>
          <div className="vxms-scan__tag vxms-scan__tag--4">
            <span className="vxms-c1__dot" aria-hidden="true" /> Cardiology Intake
          </div>
          <div className="vxms-scan__tag vxms-scan__tag--5">
            <code>MIC</code> 48kHz Audio Ready
          </div>
          <div className="vxms-scan__tag vxms-scan__tag--6">
            <code>PHI</code> Redacted · MRN Masked
          </div>
        </div>
      </div>

      {/* Centered stepper */}
      <div className="vxms-scan__stepper" role="tablist" aria-label="AI Scan stages">
        <button
          type="button"
          role="tab"
          aria-selected={act <= 1}
          className={`vxms-scan__step${act <= 1 ? ' is-active' : ''}`}
          onClick={replayScan}
        >
          1. Capture Brief
        </button>
        <span className="vxms-scan__step-sep" aria-hidden="true">→</span>
        <button
          type="button"
          role="tab"
          aria-selected={act === 2}
          className={`vxms-scan__step${act === 2 ? ' is-active' : ''}`}
          onClick={() => {
            setAct(2);
            setLitCount(4);
            startDotWave();
          }}
        >
          2. AI Dot-Matrix Scan
        </button>
        <span className="vxms-scan__step-sep" aria-hidden="true">→</span>
        <button
          type="button"
          role="tab"
          aria-selected={act === 3}
          className={`vxms-scan__step${act === 3 ? ' is-active' : ''}`}
          onClick={() => {
            setAct(3);
            setLitCount(4);
          }}
        >
          3. Bilingual Cues Ready
        </button>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------------------
   3. Search — Full-Bleed Terracotta Live Recall Cinema
   -------------------------------------------------------------------------- */
type SearchModeKey = 'quotes' | 'interpreters' | 'briefs';

interface RecallCard {
  id: string;
  kind: SearchModeKey;
  quote?: string;
  ar?: boolean;
  meta: string;
  title?: string;
  role?: string;
  img?: string;
  urgent?: string;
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

const SEARCH_PRESETS: readonly SearchPreset[] = [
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
        quote: 'Pause before every dose change and verify units aloud.',
        meta: 'EN · PHARMA',
        caption: 'Matched medication counseling note',
      },
      {
        id: 'q2',
        kind: 'quotes',
        quote: 'Le consentement éclairé exige des mots simples et vérifiés.',
        meta: 'FR · CONSENT',
        caption: 'French intake phrasing verified',
      },
      {
        id: 'q3',
        kind: 'quotes',
        quote: 'Informed consent requires plain language, never assumptions.',
        meta: 'ES · CONSENT',
        caption: 'Matched · consentimiento informado (ES)',
      },
      {
        id: 'q4',
        kind: 'quotes',
        quote: 'الموافقة المستنيرة تعني الشرح الواضح قبل القرار.',
        ar: true,
        meta: 'AR · ETHICS',
        caption: 'Arabic ethics phrasing note',
      },
      {
        id: 'q5',
        kind: 'quotes',
        quote: 'Always ask the patient to teach back the return date.',
        meta: 'EN · DISCHARGE',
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
        role: 'CMI · AR',
        meta: 'ONCOLOGY',
        img: '/images/editorial-pages/chapter-prepare.webp',
        caption: 'Available · Arabic oncology prep',
      },
      {
        id: 'i2',
        kind: 'interpreters',
        role: 'CHI · ES',
        meta: 'CARDIOLOGY',
        img: '/images/editorial-ink/interpreter-at-work.webp',
        caption: 'Matched · Senior Spanish Lead (CHI)',
      },
      {
        id: 'i3',
        kind: 'interpreters',
        role: 'MED · FR',
        meta: 'PEDIATRICS',
        img: '/images/editorial-pages/interpreter-desk.webp',
        caption: 'French pediatric consultation desk',
      },
      {
        id: 'i4',
        kind: 'interpreters',
        role: 'LEAD · ZH',
        meta: 'DISCHARGE',
        img: '/images/editorial-pages/chapter-session.webp',
        caption: 'Mandarin discharge coordination',
      },
      {
        id: 'i5',
        kind: 'interpreters',
        role: 'COORD · PT',
        meta: 'INTAKE',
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
        urgent: 'TRIAGE · #118',
        title: 'ED Chest Pain Intake',
        meta: 'EN ↔ ES · 12 terms',
        caption: 'Pre-session triage glossary ready',
      },
      {
        id: 'b2',
        kind: 'briefs',
        urgent: 'PEDIATRICS · #204',
        title: 'Vaccination Schedule',
        meta: 'EN ↔ FR · 9 terms',
        caption: 'Pediatric handout reviewed',
      },
      {
        id: 'b3',
        kind: 'briefs',
        urgent: 'DISCHARGE · #309',
        title: 'Post-Op Wound Care',
        meta: 'EN ↔ AR · 14 terms',
        caption: 'Arabic discharge phrasing attached',
      },
      {
        id: 'b4',
        kind: 'briefs',
        urgent: 'URGENT · #408',
        title: 'Cardiology Consent Brief',
        meta: '14:30 UTC · MRN Masked',
        caption: 'Matched · #408 Cardiology Intake ready',
      },
      {
        id: 'b5',
        kind: 'briefs',
        urgent: 'ONCOLOGY · #512',
        title: 'Infusion Follow-Up',
        meta: 'EN ↔ ES · 18 terms',
        caption: 'Oncology briefing scheduled',
      },
    ],
  },
];

function LiveRecallSearchSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const inView = useInViewport(sectionRef, 0.16);

  const [presetIdx, setPresetIdx] = useState(0);
  const [phase, setPhase] = useState<'exit' | 'enter' | 'pill1' | 'typing' | 'matched'>(
    reduced ? 'matched' : 'enter',
  );
  const [typedLen, setTypedLen] = useState(reduced ? SEARCH_PRESETS[0].query.length : 0);
  const [manualNonce, setManualNonce] = useState(0);

  const preset = SEARCH_PRESETS[presetIdx];

  useEffect(() => {
    if (reduced || !inView) return;

    let alive = true;
    const timers: number[] = [];

    const runPreset = (idx: number) => {
      if (!alive) return;
      const target = SEARCH_PRESETS[idx];
      setPhase('enter');
      setTypedLen(0);

      // Pill 1 pops in
      timers.push(window.setTimeout(() => alive && setPhase('pill1'), 420));

      // Type query at 64ms/char
      const typeStart = 860;
      timers.push(window.setTimeout(() => alive && setPhase('typing'), typeStart));
      for (let i = 1; i <= target.query.length; i += 1) {
        timers.push(
          window.setTimeout(() => alive && setTypedLen(i), typeStart + i * 64),
        );
      }

      // Morph typed text into Pill 2 and lift the matching card
      const matchTime = typeStart + target.query.length * 64 + 340;
      timers.push(window.setTimeout(() => alive && setPhase('matched'), matchTime));

      // Exit cards downward and advance to next preset (6s cadence)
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
  }, [presetIdx, inView, reduced, manualNonce]);

  const handleSelectPreset = (idx: number) => {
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

  return (
    <section
      ref={sectionRef}
      className="vxms-search"
      id="motion-live-search"
      aria-labelledby="vxms-search-heading"
    >
      <div className="vxms-search__inner">
        <p id="vxms-search-heading" className="vxms-search__eyebrow">
          Live Recall Cinema · Zero latency lookup
        </p>

        <div className="vxms-search__bar" aria-live="polite">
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
            <span className="vxms-search__pill">{preset.pill2}</span>
          )}
          {(phase === 'enter' || phase === 'exit') && (
            <span className="vxms-search__caret" aria-hidden="true" />
          )}
        </div>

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

        <div className="vxms-search__row">
          {preset.cards.map((card, idx) => {
            const isMatch = phase === 'matched' && idx === preset.matchIdx;
            const cls = [
              'vxms-rcard',
              phase === 'exit' ? 'is-out' : 'is-in',
              isMatch ? 'is-match' : '',
            ]
              .filter(Boolean)
              .join(' ');
            const delayMs = phase === 'exit' ? idx * 35 : idx * 65;

            return (
              <article
                key={card.id}
                className={cls}
                style={{ transitionDelay: `${delayMs}ms` }}
              >
                {card.kind === 'quotes' && (
                  <div className="vxms-rcard__body">
                    <span className="vxms-rcard__quote-mark" aria-hidden="true">“</span>
                    <p className={`vxms-rcard__quote${card.ar ? ' vxms-rcard__quote--ar' : ''}`}>
                      {card.quote}
                    </p>
                    <span className="vxms-rcard__tag">{card.meta}</span>
                  </div>
                )}

                {card.kind === 'interpreters' && (
                  <div className="vxms-rcard__body vxms-rcard__body--photo">
                    {card.img && (
                      <img src={card.img} alt={card.role ?? 'Certified interpreter'} loading="lazy" decoding="async" />
                    )}
                    <span className="vxms-rcard__role-pill">{card.role}</span>
                  </div>
                )}

                {card.kind === 'briefs' && (
                  <div className="vxms-rcard__body">
                    <span className="vxms-rcard__urgent">{card.urgent}</span>
                    <h3 className="vxms-rcard__brief-title">{card.title}</h3>
                    <span className="vxms-rcard__tag">{card.meta}</span>
                  </div>
                )}

                <div className="vxms-rcard__caption">{card.caption}</div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------------------
   Combined Export
   -------------------------------------------------------------------------- */
export function MotionShowcaseSections() {
  return (
    <div className="vxms-root" data-vr-motion-showcase="true">
      <BentoCarouselSection />
      <AiScanSection />
      <LiveRecallSearchSection />
    </div>
  );
}
