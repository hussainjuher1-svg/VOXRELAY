import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
   Section 1: Cosmos-Inspired Gallery Bento (#motion-bento)
   Ultra-clean #FFFFFF gallery canvas, flat #F6F5F2 stone slabs (zero nested
   borders or dot-grid clutter), edge-to-edge bespoke editorial photography,
   spring-weighted choreography. Title from Image 5 in crisp tight sans.
   -------------------------------------------------------------------------- */
const CARD1_BURSTS = [
  {
    pill: 'CARDIOLOGY · ES',
    dot: '#d9381e',
  },
  {
    pill: 'INTAKE · FR',
    dot: '#c4431d',
  },
  {
    pill: 'ETHICS · AR',
    dot: '#141311',
  },
] as const;

const CARD1_PRINTS = [
  { src: '/images/studio-bento/cosmos-terracotta-study.jpg', alt: 'Terracotta vessel and cream archival paper in afternoon light', slot: 'p1' },
  { src: '/images/studio-bento/cosmos-crimson-glow.jpg', alt: 'Warm vermilion architectural gallery arch', slot: 'p2' },
  { src: '/images/studio-bento/interpreter-desk-hero.jpg', alt: 'Prepared clinical consultation desk', slot: 'p3' },
  { src: '/images/studio-bento/cosmos-linen-notes.jpg', alt: 'Archival cotton index cards on travertine', slot: 'p4' },
  { src: '/images/studio-bento/clinical-brief-macro.jpg', alt: 'Cotton brief folder bound with terracotta ribbon', slot: 'p5' },
  { src: '/images/studio-bento/cosmos-light-corridor.jpg', alt: 'Sunlit plaster doorway with walnut chairs', slot: 'p6' },
] as const;

const CARD2_THUMBS = [
  { src: '/images/studio-bento/cosmos-terracotta-study.jpg', alt: '' },
  { src: '/images/studio-bento/interpreter-desk-hero.jpg', alt: '' },
  { src: '/images/studio-bento/cosmos-crimson-glow.jpg', alt: '' },
  { src: '/images/studio-bento/cosmos-linen-notes.jpg', alt: '' },
  { src: '/images/studio-bento/quiet-room-portrait.jpg', alt: '' },
] as const;

type PhiMode = 'show' | 'blur' | 'hide';
const PHI_CYCLE: readonly PhiMode[] = ['show', 'blur', 'hide'];

const CARD6_PLATFORMS = [
  {
    id: 'brief',
    label: 'Brief',
    bg: '#141311',
    color: '#fffdf9',
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="6" y="4" width="12" height="16" rx="2" />
        <path d="M9 9h6M9 13h6M9 17h3" />
      </svg>
    ),
  },
  {
    id: 'glossary',
    label: 'Glossary',
    bg: '#d8431a',
    color: '#fff8f5',
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v18H6.5A2.5 2.5 0 0 1 4 18.5Z" />
        <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v18h5.5a2.5 2.5 0 0 0 2.5-2.5Z" />
      </svg>
    ),
  },
  {
    id: 'video',
    label: 'Video',
    bg: '#2b5ea8',
    color: '#ffffff',
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="6.5" width="13" height="11" rx="2.5" />
        <path d="m16 10 5-2.8v9.6L16 14Z" />
      </svg>
    ),
  },
  {
    id: 'team',
    label: 'Team',
    bg: '#1f2328',
    color: '#ffffff',
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="9.5" cy="8.5" r="3" />
        <path d="M4 18.5a5.5 5.5 0 0 1 11 0M16 10.5a2.5 2.5 0 1 0 0-4.5M17.5 14a4.5 4.5 0 0 1 2.8 4.2" />
      </svg>
    ),
  },
  {
    id: 'globe',
    label: 'Languages',
    bg: '#6d5742',
    color: '#fffaf4',
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M3.5 12h17M12 3.5a13 13 0 0 1 0 17M12 3.5a13 13 0 0 0 0 17" />
      </svg>
    ),
  },
  {
    id: 'check',
    label: 'Mic check',
    bg: '#2f5d4d',
    color: '#ffffff',
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="9" y="3.5" width="6" height="11" rx="3" />
        <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" />
      </svg>
    ),
  },
] as const;

function BentoStudioSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const inView = useInViewport(sectionRef, 0.12);
  const active = inView && !reduced;

  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);
  const [scrollPct, setScrollPct] = useState(0);
  const [activeCardIdx, setActiveCardIdx] = useState(0);

  // Card 1: Cosmos Pill ↔ Asymmetric Borderless Gallery Burst
  const [c1Idx, setC1Idx] = useState(0);
  const [c1Expanded, setC1Expanded] = useState(false);

  // Card 2: Cosmos Calm 3-line sentence stack
  const [c2Step, setC2Step] = useState(3);

  // Card 3: Floating pure-white bezel Show | Blur | Hide
  const [phiMode, setPhiMode] = useState<PhiMode>('blur');
  const phiManualRef = useRef(false);

  // Card 4: Single centered editorial print ↔ warm 2-print gallery diptic
  const [c4Split, setC4Split] = useState(true);

  // Card 6: Single studio orb ↔ 6 circular platform discs blooming outward
  const [c6Spread, setC6Spread] = useState(true);

  const syncScrollButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft < maxScroll - 8);
    setScrollPct(maxScroll > 0 ? Math.min(1, Math.max(0, el.scrollLeft / maxScroll)) : 0);
    setActiveCardIdx(Math.min(5, Math.max(0, Math.round(el.scrollLeft / 386))));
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

  // Card 1: alternating clean pill state and 6-print gallery burst
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const timers: number[] = [];

    const cycle = () => {
      if (!alive) return;
      setC1Expanded(true);
      timers.push(
        window.setTimeout(() => {
          if (!alive) return;
          setC1Expanded(false);
          timers.push(
            window.setTimeout(() => {
              if (!alive) return;
              setC1Idx((i) => (i + 1) % CARD1_BURSTS.length);
            }, 420),
          );
        }, 2800),
      );
      timers.push(window.setTimeout(cycle, 5000));
    };

    timers.push(window.setTimeout(cycle, 1600));
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [active]);

  // Card 2: gentle 3-beat spring settle
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const timers: number[] = [];

    const run = () => {
      if (!alive) return;
      setC2Step(0);
      timers.push(window.setTimeout(() => alive && setC2Step(1), 260));
      timers.push(window.setTimeout(() => alive && setC2Step(2), 620));
      timers.push(window.setTimeout(() => alive && setC2Step(3), 980));
      timers.push(window.setTimeout(run, 4800));
    };

    timers.push(window.setTimeout(run, 3000));
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [active]);

  // Card 3: auto cycle Show → Blur → Hide until user interacts
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      if (phiManualRef.current) return;
      setPhiMode((m) => PHI_CYCLE[(PHI_CYCLE.indexOf(m) + 1) % PHI_CYCLE.length]);
    }, 3200);
    return () => window.clearInterval(id);
  }, [active]);

  // Card 4: quiet diptic expansion rhythm
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setC4Split((s) => !s), 3600);
    return () => window.clearInterval(id);
  }, [active]);

  // Card 6: single orb ↔ 6 circular discs bloom
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setC6Spread((s) => !s), 3400);
    return () => window.clearInterval(id);
  }, [active]);

  const c1 = CARD1_BURSTS[c1Idx];

  return (
    <section
      ref={sectionRef}
      id="motion-bento"
      className={`vxms-bento${inView ? ' is-inview' : ''}`}
      aria-labelledby="vxms-bento-heading"
    >
      <div className="vxms-bento__inner">
        <div className="vxms-bento__header">
          <div className="vxms-bento__title-col">
            <p className="vxms-bento__eyebrow">PREP BRIEF STUDIO · LOCAL WORKSPACE</p>
            <h2 id="vxms-bento-heading" className="vxms-bento__title">
              From intake brief to bilingual cues
            </h2>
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
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <div className="vxms-bento__rail-wrap">
          <div
            ref={trackRef}
            className="vxms-bento__track"
            onScroll={syncScrollButtons}
            role="list"
            aria-label="VOXRELAY session capabilities"
          >
            {/* Card 1: Cosmos Pill → Borderless Asymmetric Fine-Art Print Burst */}
            <article className="vxms-bcard" role="listitem" style={{ '--i': 0 } as React.CSSProperties}>
              <button
                type="button"
                aria-label="Toggle specialty gallery burst"
                className={`vxms-bcard__stage vxms-c1${c1Expanded ? ' is-burst' : ''}`}
                onClick={() => !reduced && setC1Expanded((v) => !v)}
              >
                <div className="vxms-c1__pill" aria-live="off">
                  <span className="vxms-c1__dot" style={{ background: c1.dot }} aria-hidden="true" />
                  <span>{c1.pill}</span>
                </div>
                <div className="vxms-c1__collage" aria-hidden={!c1Expanded}>
                  {CARD1_PRINTS.map((print, idx) => (
                    <figure
                      key={print.slot}
                      className={`vxms-c1__print vxms-c1__print--${print.slot}`}
                      style={{ transitionDelay: `${idx * 45}ms` }}
                    >
                      <img src={print.src} alt={print.alt} loading="lazy" decoding="async" />
                    </figure>
                  ))}
                </div>
              </button>
              <div className="vxms-bcard__meta">
                <h3 className="vxms-bcard__name">Search by specialty</h3>
                <p className="vxms-bcard__desc">Recall bilingual cues and briefs with zero clutter.</p>
              </div>
            </article>

            {/* Card 2: Cosmos Ultra-Clean 3-Line Pill Sentence Stack */}
            <article className="vxms-bcard" role="listitem" style={{ '--i': 1 } as React.CSSProperties}>
              <div className="vxms-bcard__stage vxms-c2">
                <div className="vxms-c2__stack">
                  <div className={`vxms-c2__row${c2Step >= 1 || reduced ? ' is-on' : ''}`}>
                    <span className="vxms-c2__pill vxms-c2__pill--handle">
                      <span className="vxms-monogram vxms-monogram--xs" aria-hidden="true">DP</span>
                      <span>@dr.patel</span>
                    </span>
                    <span className="vxms-c2__word">saved</span>
                  </div>

                  <div className={`vxms-c2__row${c2Step >= 2 || reduced ? ' is-on' : ''}`}>
                    <span className="vxms-c2__pill vxms-c2__pill--thumbs">
                      {CARD2_THUMBS.map((t, i) => (
                        <img key={i} src={t.src} alt={t.alt} loading="lazy" decoding="async" />
                      ))}
                    </span>
                    <span className="vxms-c2__word">to</span>
                  </div>

                  <div className={`vxms-c2__row${c2Step >= 3 || reduced ? ' is-on' : ''}`}>
                    <span className="vxms-c2__pill vxms-c2__pill--dest">
                      Cardiology Intake #408
                    </span>
                  </div>
                </div>
              </div>
              <div className="vxms-bcard__meta">
                <h3 className="vxms-bcard__name">Organize your briefs</h3>
                <p className="vxms-bcard__desc">Group handouts and pairs into one calm collection.</p>
              </div>
            </article>

            {/* Card 3: Cosmos Rising Pure-White Phone Bezel + Edge-to-Edge 2×2 Grid */}
            <article className="vxms-bcard" role="listitem" style={{ '--i': 2 } as React.CSSProperties}>
              <div className="vxms-bcard__stage vxms-c3">
                <div className="vxms-c3__sheet" data-mode={phiMode}>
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
                    <div className="vxms-c3__tile vxms-c3__tile--phi">
                      <img src="/images/studio-bento/quiet-room-portrait.jpg" alt="Private consultation doorway preview" loading="lazy" decoding="async" />
                      <span className="vxms-c3__phi-badge" aria-hidden="true">PHI</span>
                    </div>
                    <div className="vxms-c3__tile">
                      <img src="/images/studio-bento/cosmos-terracotta-study.jpg" alt="Terracotta vessel still life" loading="lazy" decoding="async" />
                    </div>
                    <div className="vxms-c3__tile">
                      <img src="/images/studio-bento/interpreter-desk-hero.jpg" alt="Clinical preparation desk" loading="lazy" decoding="async" />
                    </div>
                    <div className="vxms-c3__tile vxms-c3__tile--phi">
                      <img src="/images/studio-bento/cosmos-crimson-glow.jpg" alt="Architectural light wall" loading="lazy" decoding="async" />
                      <span className="vxms-c3__phi-badge" aria-hidden="true">PHI</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="vxms-bcard__meta">
                <h3 className="vxms-bcard__name">Hide PHI</h3>
                <p className="vxms-bcard__desc">Blur or remove private frames with smooth reflow.</p>
              </div>
            </article>

            {/* Card 4: Cosmos Minimalist Single Print ↔ Warm Gallery Diptic */}
            <article className="vxms-bcard" role="listitem" style={{ '--i': 3 } as React.CSSProperties}>
              <button
                type="button"
                aria-label="Toggle related print pairing"
                className={`vxms-bcard__stage vxms-c4${c4Split || reduced ? ' is-split' : ''}`}
                onClick={() => !reduced && setC4Split((s) => !s)}
              >
                <div className="vxms-c4__diptic">
                  <figure className="vxms-c4__frame vxms-c4__frame--left">
                    <img src="/images/studio-bento/cosmos-light-corridor.jpg" alt="Warm plaster doorway leading to quiet study" loading="lazy" decoding="async" />
                  </figure>
                  <figure className="vxms-c4__frame vxms-c4__frame--right">
                    <img src="/images/studio-bento/cosmos-reading-table.jpg" alt="Sunlit oak reading table and ceramic lamp" loading="lazy" decoding="async" />
                  </figure>
                </div>
              </button>
              <div className="vxms-bcard__meta">
                <h3 className="vxms-bcard__name">Link related terms</h3>
                <p className="vxms-bcard__desc">Pair bilingual equivalents side by side effortlessly.</p>
              </div>
            </article>

            {/* Card 5: Cosmos Full-Bleed Edge-to-Edge Moodboard Collage + Overlapping Handles */}
            <article className="vxms-bcard" role="listitem" style={{ '--i': 4 } as React.CSSProperties}>
              <div className="vxms-bcard__stage vxms-c5">
                <div className="vxms-c5__collage">
                  <img className="vxms-c5__img vxms-c5__img--1" src="/images/studio-bento/cosmos-terracotta-study.jpg" alt="" loading="lazy" decoding="async" />
                  <img className="vxms-c5__img vxms-c5__img--2" src="/images/studio-bento/cosmos-reading-table.jpg" alt="" loading="lazy" decoding="async" />
                  <img className="vxms-c5__img vxms-c5__img--3" src="/images/studio-bento/cosmos-light-corridor.jpg" alt="" loading="lazy" decoding="async" />
                  <img className="vxms-c5__img vxms-c5__img--4" src="/images/studio-bento/interpreter-desk-hero.jpg" alt="" loading="lazy" decoding="async" />
                  <img className="vxms-c5__img vxms-c5__img--5" src="/images/studio-bento/cosmos-linen-notes.jpg" alt="" loading="lazy" decoding="async" />
                  <img className="vxms-c5__img vxms-c5__img--6" src="/images/studio-bento/clinical-brief-macro.jpg" alt="" loading="lazy" decoding="async" />
                  <img className="vxms-c5__img vxms-c5__img--7" src="/images/studio-bento/cosmos-crimson-glow.jpg" alt="" loading="lazy" decoding="async" />
                  <img className="vxms-c5__img vxms-c5__img--8" src="/images/studio-bento/quiet-room-portrait.jpg" alt="" loading="lazy" decoding="async" />
                </div>

                <div className="vxms-c5__people">
                  <div className="vxms-c5__person">
                    <span className="vxms-c5__avatar vxms-c5__avatar--ink" aria-label="Dr. Patel">DP</span>
                    <span className="vxms-c5__handle">@dr.patel</span>
                  </div>
                  <div className="vxms-c5__person">
                    <span className="vxms-c5__avatar vxms-c5__avatar--terra" aria-label="Rafi">RA</span>
                    <span className="vxms-c5__handle">@rafi</span>
                  </div>
                </div>
              </div>
              <div className="vxms-bcard__meta">
                <h3 className="vxms-bcard__name">Collaborate together</h3>
                <p className="vxms-bcard__desc">Keep clinicians and interpreters aligned quietly.</p>
              </div>
            </article>

            {/* Card 6: Cosmos Single Circular Emblem ↔ 6 Circular Platform Discs */}
            <article className="vxms-bcard" role="listitem" style={{ '--i': 5 } as React.CSSProperties}>
              <button
                type="button"
                aria-label="Toggle workspace platform ring"
                className={`vxms-bcard__stage vxms-c6${c6Spread || reduced ? ' is-spread' : ''}`}
                onClick={() => !reduced && setC6Spread((s) => !s)}
              >
                <div className="vxms-c6__core" aria-hidden="true">
                  <img src="/images/studio-bento/studio-acoustic-orb.jpg" alt="" loading="lazy" decoding="async" />
                </div>
                <div className="vxms-c6__ring-wrap" aria-hidden="true">
                  {CARD6_PLATFORMS.map((p, idx) => (
                    <span
                      key={p.id}
                      className="vxms-c6__disc"
                      style={
                        {
                          '--deg': `${idx * 60 - 90}deg`,
                          background: p.bg,
                          color: p.color,
                          transitionDelay: `${idx * 38}ms`,
                        } as React.CSSProperties
                      }
                      title={p.label}
                    >
                      {p.svg}
                    </span>
                  ))}
                </div>
              </button>
              <div className="vxms-bcard__meta">
                <h3 className="vxms-bcard__name">Join from anywhere</h3>
                <p className="vxms-bcard__desc">Sit calmly beside Zoom, Meet, Teams, or EHR.</p>
              </div>
            </article>
          </div>

          {canNext && (
            <button
              type="button"
              className="vxms-bento__float-next"
              aria-label="Next studio card"
              onClick={() => scrollTrack(1)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          )}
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
    pill1: 'Desk Index',
    query: '#consent',
    pill2: 'Cardiology',
    matchIdx: 1,
    cards: DESK_INDEX_CARDS,
  },
  {
    key: 'quotes',
    label: 'Bilingual Quotes',
    pill1: 'Quotes',
    query: '#clarity',
    pill2: 'Outpatient',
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
    pill1: 'studio',
    query: '#calm',
    pill2: 'CHI · ES',
    matchIdx: 2,
    cards: [
      {
        id: 'i1',
        kind: 'interpreters',
        indexNum: '01',
        tag: 'Oncology',
        pair: 'CMI · AR',
        title: 'Arabic oncology prep desk ready before morning clinic.',
        source: 'Prep Room 2A',
        img: '/images/studio-recall/desk-lamp-chalk.jpg',
        caption: 'Quiet desk lighting · Oncology prep',
      },
      {
        id: 'i2',
        kind: 'interpreters',
        indexNum: '02',
        tag: 'Pediatrics',
        pair: 'MED · FR',
        title: 'French pediatric consultation desk and glossary set.',
        source: 'Desk Ready',
        img: '/images/studio-recall/acoustic-sphere-stone.jpg',
        caption: 'Acoustic focus · French pediatrics',
      },
      {
        id: 'i3',
        kind: 'interpreters',
        indexNum: '03',
        tag: 'Cardiology',
        pair: 'CHI · ES',
        title: 'Senior Spanish Lead prepared for informed consent.',
        source: 'Outpatient Clinic',
        img: '/images/studio-recall/focal-vermilion-vessel.jpg',
        caption: 'Senior Spanish Lead · Informed consent',
      },
      {
        id: 'i4',
        kind: 'interpreters',
        indexNum: '04',
        tag: 'Discharge',
        pair: 'LEAD · ZH',
        title: 'Mandarin discharge coordination and teach-back sheet.',
        source: 'Ward 6C',
        img: '/images/studio-recall/dome-diffuser-porcelain.jpg',
        caption: 'Discharge room · Mandarin teach-back',
      },
      {
        id: 'i5',
        kind: 'interpreters',
        indexNum: '05',
        tag: 'Intake',
        pair: 'COORD · PT',
        title: 'Portuguese scheduling lead aligned on UTC handoff.',
        source: 'Coordination',
        img: '/images/studio-recall/minimal-glow-column.jpg',
        caption: 'Morning intake · UTC handoff',
      },
    ],
  },
  {
    key: 'briefs',
    label: 'Clinical Briefs',
    pill1: 'Briefs',
    query: '#408',
    pill2: 'Cardiology',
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

const COSMOS_SPRING = {
  type: 'spring' as const,
  stiffness: 270,
  damping: 25,
  mass: 0.9,
};

const COSMOS_MATCH_SPRING = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 26,
  mass: 0.86,
};

const COSMOS_PILL_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 26,
  mass: 0.72,
};

function LiveRecallSearchSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const rowRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const reduced = useReducedMotion();
  const inView = useInViewport(sectionRef, 0.14);

  useScrollParallax(sectionRef, '--vxms-cinema-par', -24, inView && !reduced);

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

  // Run automated Cosmos vermilion search choreography only when NOT actively filtered by user
  useEffect(() => {
    if (reduced || !inView || isUserFiltering) return;

    let alive = true;
    const timers: number[] = [];

    const runPreset = (idx: number) => {
      if (!alive) return;
      const target = SEARCH_PRESETS[idx];
      setPhase('enter');
      setTypedLen(0);

      timers.push(window.setTimeout(() => alive && setPhase('pill1'), 340));

      const typeStart = 700;
      timers.push(window.setTimeout(() => alive && setPhase('typing'), typeStart));
      for (let i = 1; i <= target.query.length; i += 1) {
        timers.push(
          window.setTimeout(() => alive && setTypedLen(i), typeStart + i * 74),
        );
      }

      const matchTime = typeStart + target.query.length * 74 + 340;
      timers.push(window.setTimeout(() => alive && setPhase('matched'), matchTime));

      timers.push(window.setTimeout(() => alive && setPhase('exit'), 5400));
      timers.push(
        window.setTimeout(() => {
          if (!alive) return;
          setPresetIdx((prev) => (prev + 1) % SEARCH_PRESETS.length);
        }, 5960),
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

  const showTyped = isUserFiltering
    ? userQuery.trim()
    : phase === 'typing' || phase === 'matched'
      ? preset.query.slice(0, typedLen)
      : '';

  const hasMatchActive = isUserFiltering
    ? displayedCards.length === 1
    : phase === 'matched';

  const activeFilterSummary = isUserFiltering
    ? `${selectedTag === 'All' ? 'All prepared notes' : selectedTag} · ${String(displayedCards.length).padStart(2, '0')} ${displayedCards.length === 1 ? 'entry' : 'entries'}`
    : `${String(displayedCards.length).padStart(2, '0')} entries · Local recall`;

  return (
    <section
      ref={sectionRef}
      className={`vxms-search${hasMatchActive ? ' is-resolved' : ''}${isUserFiltering ? ' is-filtering' : ''}`}
      id="motion-live-search"
      aria-labelledby="vxms-search-heading"
    >
      {/* Radiant electric vermilion backdrop + subtle solar glow & fine grain */}
      <div className="vxms-search__keylight" aria-hidden="true" />
      <div className="vxms-search__grain" aria-hidden="true" />

      <div className="vxms-search__shell">
        <p id="vxms-search-heading" className="vxms-search__eyebrow">
          Live Recall · Local Desk Index
        </p>

        {/* Signature Cosmos Single-Line Sculptural Prompt: White Pill + High-Contrast Italic Serif + Hairline Rule */}
        <div className="vxms-search__prompt-wrap" aria-live="polite">
          <div className="vxms-search__prompt">
            <div className="vxms-search__prompt-center">
              <AnimatePresence mode="popLayout" initial={false}>
                {(isUserFiltering || phase === 'pill1' || phase === 'typing' || phase === 'matched') && (
                  <motion.span
                    key={isUserFiltering ? `filter-${selectedTag}` : `pill-${preset.key}`}
                    className="vxms-search__pill"
                    initial={reduced ? false : { opacity: 0, scale: 0.78, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.86, y: -6 }}
                    transition={COSMOS_PILL_SPRING}
                  >
                    {isUserFiltering
                      ? selectedTag === 'All' ? 'Filtered' : selectedTag
                      : preset.pill1}
                  </motion.span>
                )}
              </AnimatePresence>

              <span className="vxms-search__query-line">
                {showTyped ? (
                  <span className="vxms-search__italic-query">{showTyped}</span>
                ) : isUserFiltering ? (
                  <span className="vxms-search__italic-query vxms-search__italic-query--ghost">
                    {displayedCards.length} {displayedCards.length === 1 ? 'note' : 'notes'}
                  </span>
                ) : null}
                <span className="vxms-search__caret" aria-hidden="true" />
              </span>
            </div>

            <button
              type="button"
              className="vxms-search__magnifier"
              aria-label="Focus desk search input"
              onClick={() => inputRef.current?.focus()}
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.6-3.6" />
              </svg>
            </button>
          </div>
          <span className="vxms-search__hairline" aria-hidden="true">
            <span className="vxms-search__scan-beam" />
          </span>
        </div>

        {/* Seamless 5-Card Gallery Row with Real Spring Physics & Signature Cosmos Match Curve */}
        <div className="vxms-search__stage">
          <ul
            ref={rowRef}
            className={`vxms-search__row${displayedCards.length === 1 ? ' is-solo' : ''}${displayedCards.length <= 2 ? ' is-compact' : ''}${hasMatchActive ? ' has-match' : ''}`}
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
                const isDimmed = hasMatchActive && !isMatch;
                const matchIdxRef = isUserFiltering ? 0 : preset.matchIdx;
                const dist = idx - matchIdxRef;
                const isPhoto = card.kind === 'interpreters' && Boolean(card.img);
                const cls = [
                  'vxms-rcard',
                  isPhoto ? 'vxms-rcard--photo' : 'vxms-rcard--paper',
                  isMatch ? 'is-match' : '',
                  isDimmed ? 'is-dimmed' : '',
                  isUserFiltering ? 'is-filtered' : '',
                  phase === 'exit' && !isUserFiltering ? 'is-out' : 'is-in',
                ]
                  .filter(Boolean)
                  .join(' ');

                // Real damped spring physics mimicking Cosmos mass, curve & settling
                const targetX = !reduced && isDimmed ? (dist < 0 ? -12 : 12) : 0;
                const targetY = reduced
                  ? 0
                  : phase === 'exit' && !isUserFiltering
                    ? 18
                    : isMatch
                      ? -16
                      : isDimmed
                        ? 8
                        : 0;
                const targetScale = reduced
                  ? 1
                  : phase === 'exit' && !isUserFiltering
                    ? 0.94
                    : isMatch
                      ? 1.07
                      : isDimmed
                        ? 0.96
                        : 1;
                const targetOpacity =
                  phase === 'exit' && !isUserFiltering ? 0 : isDimmed ? 0.62 : 1;

                return (
                  <motion.li
                    key={card.id}
                    className={cls}
                    initial={reduced ? false : { opacity: 0, y: 24, scale: 0.95 }}
                    animate={{
                      opacity: targetOpacity,
                      x: targetX,
                      y: targetY,
                      scale: targetScale,
                    }}
                    whileHover={
                      reduced
                        ? undefined
                        : {
                            y: isMatch ? -20 : -8,
                            scale: isMatch ? 1.08 : 1.025,
                            opacity: 1,
                            transition: { type: 'spring', stiffness: 420, damping: 28 },
                          }
                    }
                    transition={
                      isMatch
                        ? COSMOS_MATCH_SPRING
                        : {
                            ...COSMOS_SPRING,
                            delay: isUserFiltering ? idx * 0.025 : phase === 'exit' ? idx * 0.02 : idx * 0.04,
                          }
                    }
                  >
                    <div className="vxms-rcard__frame">
                      {isPhoto ? (
                        <article className="vxms-rcard__media" aria-label={card.title ?? card.tag}>
                          <img
                            src={card.img}
                            alt={card.title ?? card.tag}
                            loading="lazy"
                            decoding="async"
                          />
                        </article>
                      ) : (
                        <article className="vxms-rcard__inner">
                          <div className="vxms-rcard__top">
                            <span className="vxms-rcard__num">{card.indexNum}</span>
                            <span className="vxms-rcard__tag">{card.tag}</span>
                          </div>

                          <div className="vxms-rcard__body">
                            <span className="vxms-rcard__marks" aria-hidden="true">“</span>
                            {card.title && (
                              <h3 className="vxms-rcard__brief-title">{card.title}</h3>
                            )}
                            {card.quote && (
                              <p className={`vxms-rcard__quote${card.ar ? ' vxms-rcard__quote--ar' : ''}`}>
                                {card.quote}
                              </p>
                            )}
                            <span className="vxms-rcard__marks vxms-rcard__marks--close" aria-hidden="true">”</span>
                          </div>

                          <div className="vxms-rcard__foot">
                            <span>{card.pair}</span>
                            <em>{card.source}</em>
                          </div>
                        </article>
                      )}
                      {/* Luminous warm coral blush veil for non-matched flanking cards (never muddy gray!) */}
                      <span className="vxms-rcard__veil" aria-hidden="true" />
                    </div>

                    {/* Floating caption directly on the radiant orange floor (Cosmos "Buy for Apartment" signature!) */}
                    <motion.p
                      className="vxms-rcard__caption"
                      initial={false}
                      animate={{
                        opacity: isMatch ? 1 : 0,
                        y: isMatch ? 0 : -6,
                      }}
                      transition={COSMOS_PILL_SPRING}
                    >
                      {card.caption}
                    </motion.p>
                  </motion.li>
                );
              })
            )}
          </ul>
        </div>

        {/* Calm Minimalist Single-Line Controls Dock Tucked Cleanly Below the Stage */}
        <div className="vxms-search__controls">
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
                  </button>
                );
              })}
            </div>

            <label className="vxms-search__input-wrap" htmlFor="di-search-input">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.6-3.6" />
              </svg>
              <input
                ref={inputRef}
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
