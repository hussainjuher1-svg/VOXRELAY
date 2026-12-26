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
   Section 1: VOXRELAY Minimalist Gallery Bento (#motion-bento)
   Pure #FFFFFF canvas, flat #F6F5F2 stone slabs, 100% VOXRELAY-authentic
   editorial photography (headphones, glossary cards, privacy glass, quiet
   prep desk, cotton briefs, consultation room), and real motion/react
   damped spring physics across every card transition.
   -------------------------------------------------------------------------- */
/* --------------------------------------------------------------------------
   Section 1: VOXRELAY Session Motion Studio (#motion-bento)
   Six square #F6F5F2 scenes on a pure #FFFFFF canvas, driven by per-card
   master clocks (1,300–4,200ms cycles) that pause while off-screen and
   freeze into a composed frame under prefers-reduced-motion. The rail
   keeps the 01–06 counter, arrows, keyboard and mouse drag.
   -------------------------------------------------------------------------- */
import medicalImg from '../assets/desk-workflows/medical-terminology.webp';
import audioImg from '../assets/desk-workflows/pre-session-audio-checks.webp';
import glossaryImg from '../assets/desk-workflows/multilingual-glossaries.webp';
import courtroomImg from '../assets/desk-workflows/courtroom-legal-prep.webp';
import availabilityImg from '../assets/desk-workflows/availability-shift-blocks.webp';
import calendarImg from '../assets/desk-workflows/calendar-ics-timing.webp';
import notesImg from '../assets/desk-workflows/private-local-notes.webp';

/* easing + clamp, matching the reference study */
const cl = (x: number) => Math.max(0, Math.min(1, x));
const out = (x: number) => 1 - (1 - cl(x)) ** 4;
const back = (x: number) => {
  const c = cl(x) - 1;
  return 1 + 2.6 * c ** 3 + 1.6 * c * c;
};

/* 9 distinct originals: the 7 desk-workflow photographs + 2 studio-bento stills */
const SCENE_PHOTOS = [
  medicalImg,
  audioImg,
  glossaryImg,
  courtroomImg,
  availabilityImg,
  calendarImg,
  notesImg,
  '/images/studio-bento/vr-bento-headphones.webp',
  '/images/studio-bento/vr-bento-prep-desk.webp',
] as const;
/* focal points keep each subject framed: [x%, y%, zoom] */
const FOCAL: readonly (readonly [number, number, number])[] = [
  [35, 65, 1], [45, 70, 1], [55, 60, 1], [40, 60, 1], [60, 50, 1],
  [40, 55, 1], [50, 30, 1], [45, 60, 1], [55, 30, 1],
];

interface Scene {
  label: string;
  title: string;
  color: string;
  code: string;
  lang: string;
}
const SCENES: readonly Scene[] = [
  { label: 'Courtroom · FR', title: 'Courtroom Hearing B-14', color: '#8a2038', code: 'B-14', lang: 'FR' },
  { label: 'Cardiology · ES', title: 'Cardiology Intake #408', color: '#c4452d', code: '408', lang: 'ES' },
  { label: 'Remote booth · JA', title: 'Booth Interpreting #12', color: '#23704e', code: '№12', lang: 'JA' },
];
/* [x, y, w, h] in % of the card centre — three shuffle layouts */
const LAYOUTS: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [[-6, -3, 32, 40], [-27, -20, 22, 22], [19, -23, 24, 30], [28, 9, 20, 20], [11, 27, 24, 20], [-17, 26, 20, 26], [-31, 7, 18, 24], [2, -31, 16, 13]],
  [[11, 4, 32, 40], [-19, -16, 28, 34], [5, -28, 20, 17], [30, -18, 16, 24], [-28, 17, 22, 18], [-8, 26, 22, 26], [19, 31, 20, 15], [-32, -3, 14, 14]],
  [[-12, 8, 34, 36], [15, -14, 30, 36], [-23, -23, 20, 24], [-32, 4, 16, 22], [3, -31, 18, 15], [22, 21, 22, 28], [0, 31, 18, 14], [33, 3, 14, 18]],
];
const HOLD_SLOTS = [0, 6, 4, 9, 5, 2, 11, 10] as const;

function mixHex(from: string, to: string, q: number): string {
  const p = (c: string, j: number) => parseInt(c.substr(j, 2), 16);
  const a = [1, 3, 5].map((j) => Math.round(p(from, j) + (p(to, j) - p(from, j)) * q));
  return `rgb(${a[0]}, ${a[1]}, ${a[2]})`;
}

/* Master clock: advances only while the card is on-screen; static frame when reduced. */
function useSceneClock(reduced: boolean, staticT: number) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [t, setT] = useState(staticT);
  const accRef = useRef(0);
  const lastRef = useRef<number | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !visible) {
      lastRef.current = null;
      return;
    }
    let raf = 0;
    const loop = (now: number) => {
      if (lastRef.current === null) lastRef.current = now;
      accRef.current += Math.min(50, now - lastRef.current);
      lastRef.current = now;
      setT(accRef.current);
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [reduced, visible]);

  return { hostRef, t };
}

/* ---- Card 1: shuffle → hold → collapse into the scene tag (3,200ms) ---- */
function SceneCard({ reduced }: { reduced: boolean }) {
  const { hostRef, t } = useSceneClock(reduced, 1600);
  const n = Math.floor(t / 3200);
  const m = t % 3200;
  const s = SCENES[n % 3];
  const nx = SCENES[(n + 1) % 3];
  const hold = m > 1450;
  const layout = LAYOUTS[(hold ? 0 : Math.floor(m / 140)) % 3];
  const k = (.22 + .68 * out(m / 430) + .16 * cl((m - 430) / 1370)) * (1 - .96 * cl((m - 1800) / 130) ** 2);
  const q = cl((m - 2650) / 500);

  return (
    <div ref={hostRef} className="vxms-bcard__stage vxms-scene" aria-hidden="true">
      {layout.map(([x, y, w, h], i) => {
        const z = .5 + .5 * cl(k);
        const v = hold ? HOLD_SLOTS[i] : ((Math.floor(m / 70) * 5 + i * 4 + n * 3) % 14);
        const zoom = !hold && i % 3 === 2 ? 1.7 : 1;
        return (
          <div
            key={i}
            className="vxms-scene__tile"
            style={{
              display: m < 1930 ? undefined : 'none',
              width: `${w * z}%`,
              height: `${h * z}%`,
              left: `${50 + x * k}%`,
              top: `${50 + y * k}%`,
              zIndex: 9 - i,
              background: s.color,
            }}
          >
            {v < 9 && (
              <img
                className="vxms-scene__img"
                src={SCENE_PHOTOS[v]}
                alt=""
                loading="lazy"
                decoding="async"
                style={{
                  objectPosition: `${FOCAL[v][0]}% ${FOCAL[v][1]}%`,
                  transform: `scale(${zoom})`,
                  filter: i && v % 3 ? 'grayscale(1) contrast(1.15) brightness(1.2)' : undefined,
                  mixBlendMode: i && v % 3 ? 'multiply' : undefined,
                }}
              />
            )}
            {v === 9 && <span className="vxms-scene__swatch" style={{ background: s.color }}>{s.code}</span>}
            {v === 10 && <span className="vxms-scene__wave" />}
            {v === 11 && <span className="vxms-scene__paper" />}
            {v === 12 && <span className="vxms-scene__big">{s.lang}</span>}
            {v >= 13 && (
              <img
                className="vxms-scene__img"
                src={SCENE_PHOTOS[(i + n) % 9]}
                alt=""
                loading="lazy"
                decoding="async"
                style={{
                  objectPosition: `${FOCAL[(i + n) % 9][0]}% ${FOCAL[(i + n) % 9][1]}%`,
                  transform: 'scale(2)',
                }}
              />
            )}
          </div>
        );
      })}
      <span
        className="vxms-scene__pill"
        style={{
          display: m < 1930 ? 'none' : undefined,
          transform: `translate(-50%, -50%) scale(${.7 + .3 * back((m - 1930) / 220)})`,
        }}
      >
        <span className="vxms-scene__dot" style={{ background: mixHex(s.color, nx.color, q) }} />
        {q > .5 ? nx.label : s.label}
      </span>
    </div>
  );
}

/* ---- Card 2: tokens stage one by one (3,200ms) ---- */
const STAGE_AT = [0, 0, 160, 330, 420, 510, 600, 710, 840] as const;
function StageCard({ reduced }: { reduced: boolean }) {
  const { hostRef, t } = useSceneClock(reduced, 1000);
  const u = t % 3200;
  const p = Math.floor(t / 3200);
  const tok = (i: number) => {
    const at = STAGE_AT[i];
    return {
      opacity: u > at ? 1 : 0,
      transform: `scale(${.6 + .4 * back((u - at) / 180)})`,
    };
  };
  return (
    <div ref={hostRef} className="vxms-bcard__stage vxms-stage">
      <div className="vxms-stage__col">
        <div className="vxms-stage__row">
          <span className="vxms-stage__chip" style={tok(0)}>
            <span className="vxms-stage__avatar">
              <img src={SCENE_PHOTOS[1]} alt="" loading="lazy" decoding="async" />
            </span>
            @dr.patel
          </span>
          <span className="vxms-stage__word" style={tok(1)}>saved</span>
        </div>
        <div className="vxms-stage__row">
          {[0, 1, 2, 3].map((i) => {
            const v = (i + p * 3) % 9;
            return (
              <span key={i} className="vxms-stage__thumb" style={tok(2 + i)}>
                <img src={SCENE_PHOTOS[v]} alt="" loading="lazy" decoding="async" />
              </span>
            );
          })}
          <span className="vxms-stage__word" style={tok(6)}>to</span>
        </div>
        <div className="vxms-stage__row">
          <span className="vxms-stage__chip vxms-stage__chip--dest" style={tok(8)}>
            Cardiology Intake #408
          </span>
        </div>
      </div>
    </div>
  );
}

/* ---- Card 3: Show / Blur / Hide segmented control (1,300ms auto-cycle) ---- */
type PhiMode = 'show' | 'blur' | 'hide';
const PHI_CYCLE: readonly PhiMode[] = ['show', 'blur', 'hide'];
const PHI_PHOTOS = [
  { src: '/images/studio-bento/vr-bento-privacy-glass.webp', alt: 'Fluted frosted privacy glass softening a clinical folio', phi: true },
  { src: '/images/studio-bento/vr-bento-glossary-stack.webp', alt: 'Archival glossary note cards tied with terracotta ribbon', phi: false },
  { src: '/images/studio-bento/vr-bento-prep-desk.webp', alt: 'Quiet sunlit interpreter preparation desk', phi: false },
  { src: '/images/studio-bento/quiet-room-portrait.webp', alt: 'Private consultation doorway preview', phi: true },
] as const;
function ControlsCard({ active }: { active: boolean }) {
  const [phiMode, setPhiMode] = useState<PhiMode>('blur');
  const phiManualRef = useRef(false);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      if (phiManualRef.current) return;
      setPhiMode((m) => PHI_CYCLE[(PHI_CYCLE.indexOf(m) + 1) % PHI_CYCLE.length]);
    }, 1300);
    return () => window.clearInterval(id);
  }, [active]);
  const st = PHI_CYCLE.indexOf(phiMode);
  return (
    <div className="vxms-bcard__stage vxms-c3">
      <div className="vxms-c3__sheet" data-mode={phiMode}>
        <div className="vxms-c3__seg" data-mode={phiMode} role="group" aria-label="PHI visibility preview">
          <span className="vxms-c3__seg-thumb" style={{ transform: st === 0 ? 'translateX(0)' : `translateX(calc(${st} * (100% + 3px)))` }} aria-hidden="true" />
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
              <span className="vxms-c3__seg-label">{mode.charAt(0).toUpperCase() + mode.slice(1)}</span>
            </button>
          ))}
        </div>
        <div className="vxms-c3__grid">
          {PHI_PHOTOS.map((photo, i) => (
            <div
              key={photo.src}
              className={`vxms-c3__tile${photo.phi ? ' vxms-c3__tile--phi' : ''}`}
              style={{ transitionDelay: `${i * 50}ms` }}
            >
              <img src={photo.src} alt={photo.alt} loading="lazy" decoding="async" />
              {photo.phi && <span className="vxms-c3__phi-badge" aria-hidden="true">PHI</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---- Card 4: similar moments fan out (2,600ms) ---- */
function FanCard({ reduced }: { reduced: boolean }) {
  const { hostRef, t } = useSceneClock(reduced, 1300);
  const n = Math.floor(t / 2600);
  const m = t % 2600;
  const k = out((m - 180) / 520) * (1 - cl((m - 2300) / 260) ** 2);
  return (
    <div ref={hostRef} className="vxms-bcard__stage vxms-fan" aria-hidden="true">
      {[0, 1, 2].map((i) => {
        const v = (n * 3 + i) % 9;
        return (
          <div
            key={i}
            className="vxms-fan__tile"
            style={{
              left: `${50 + (i - 1) * 29 * k}%`,
              top: '50%',
              width: `${i === 1 ? 22 + 10 * k : 26 * k + 1}%`,
              height: `${i === 1 ? 28 + 14 * k : 32 * k + 1}%`,
              zIndex: i === 1 ? 3 : 1,
            }}
          >
            <img
              className="vxms-fan__img"
              src={SCENE_PHOTOS[v]}
              alt=""
              loading="lazy"
              decoding="async"
              style={{ objectPosition: `${FOCAL[v][0]}% ${FOCAL[v][1]}%` }}
            />
          </div>
        );
      })}
    </div>
  );
}

/* ---- Card 5: 3×3 grid + collaborator faces (4,200ms) ---- */
const TOGETHER_STAGGER = [0, 3, 6, 1, 8, 4, 7, 2, 5] as const;
const TOGETHER_FACES = [
  { x: 35, photo: 6, handle: '@elena.es' },
  { x: 65, photo: 5, handle: '@dr.patel' },
] as const;
function TogetherCard({ reduced }: { reduced: boolean }) {
  const { hostRef, t } = useSceneClock(reduced, 2000);
  const n = Math.floor(t / 4200);
  const m = t % 4200;
  const bye = cl((m - 3850) / 300);
  return (
    <div ref={hostRef} className="vxms-bcard__stage vxms-together" aria-hidden="true">
      <div className="vxms-together__grid">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
          const v = (i + n * 4) % 9;
          const k = out((m - 520 - TOGETHER_STAGGER[i] * 55) / 320);
          return (
            <div
              key={i}
              className="vxms-together__cell"
              style={{ opacity: k * (1 - bye), transform: `scale(${.86 + .14 * k})` }}
            >
              <img
                src={SCENE_PHOTOS[v]}
                alt=""
                loading="lazy"
                decoding="async"
                style={{ objectPosition: `${FOCAL[v][0]}% ${FOCAL[v][1]}%`, transform: `scale(${i % 2 ? 1.35 : 1})` }}
              />
            </div>
          );
        })}
      </div>
      {TOGETHER_FACES.map((face, i) => {
        const k = back((m - i * 130) / 360);
        return (
          <span key={face.handle} className="vxms-together__face-wrap" style={{ left: `${face.x}%` }}>
            <span
              className="vxms-together__face"
              style={{
                opacity: cl((m - i * 130) / 100),
                transform: `translate(-50%, -50%) scale(${.4 + .6 * k})`,
              }}
            >
              <img src={SCENE_PHOTOS[face.photo]} alt="" loading="lazy" decoding="async" />
            </span>
            <span className="vxms-together__tag" style={{ opacity: cl((m - 300 - i * 130) / 150) }}>
              {face.handle}
            </span>
          </span>
        );
      })}
    </div>
  );
}

/* ---- Card 6: platform orbs orbit (3,600ms) ---- */
const ORBS: readonly (readonly [string, string])[] = [
  ['#161616', 'M5 4h14v16H7a2 2 0 010-4h12'],
  ['#b9533f', 'M3 12a9 9 0 1018 0a9 9 0 10-18 0M12 7v5l3 2'],
  ['#2f5f8a', 'M3 7h12v10H3zM15 11l6-4v10l-6-4'],
  ['#262626', 'M7 8a3 3 0 106 0a3 3 0 10-6 0M4 20c0-7 12-7 12 0M19 8v6M16 11h6'],
  ['#7a4e39', 'M3 12a9 9 0 1018 0a9 9 0 10-18 0M3 12h18M12 3c4 4 4 14 0 18c-4-4-4-14 0-18'],
  ['#337255', 'M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v3'],
];
function BringCard({ reduced }: { reduced: boolean }) {
  const { hostRef, t } = useSceneClock(reduced, 1800);
  const n = Math.floor(t / 3600);
  const m = t % 3600;
  const k = back((m - 250) / 650) * (1 - cl((m - 3100) / 300) ** 3);
  return (
    <div ref={hostRef} className="vxms-bcard__stage vxms-bring" aria-hidden="true">
      {ORBS.map(([bg, d], i) => {
        const a = ((i * 60 - 90 - 70 * (1 - k) + m * .008) * Math.PI) / 180;
        const top = i === n % 6;
        return (
          <span
            key={d}
            className="vxms-bring__orb"
            style={{
              background: bg,
              left: `${50 + Math.cos(a) * 27 * k}%`,
              top: `${50 + Math.sin(a) * 27 * k}%`,
              zIndex: top ? 2 : 1,
              opacity: top ? 1 : cl(k * 4),
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
          </span>
        );
      })}
    </div>
  );
}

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

  const goRafRef = useRef(0);
  const dragRef = useRef<{ x: number; start: number; px: number; v: number } | null>(null);

  const stepSize = useCallback(() => {
    const el = trackRef.current;
    const first = el?.firstElementChild as HTMLElement | null;
    return first ? first.offsetWidth + 14 : 386;
  }, []);

  const goTo = useCallback((to: number) => {
    const el = trackRef.current;
    if (!el) return;
    window.cancelAnimationFrame(goRafRef.current);
    const max = Math.max(0, el.scrollWidth - el.clientWidth);
    const target = Math.max(0, Math.min(max, to));
    const from = el.scrollLeft;
    if (reduced || from === target) {
      el.style.scrollSnapType = '';
      el.scrollLeft = target;
      return;
    }
    const t0 = performance.now();
    el.style.scrollSnapType = 'none';
    const frame = (now: number) => {
      const x = cl((now - t0) / 720);
      const e = x < .5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2;
      el.scrollLeft = from + (target - from) * e;
      if (x < 1) goRafRef.current = window.requestAnimationFrame(frame);
      else el.style.scrollSnapType = '';
    };
    goRafRef.current = window.requestAnimationFrame(frame);
  }, [reduced]);

  const scrollTrack = useCallback((dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    goTo((Math.round(el.scrollLeft / stepSize()) + dir) * stepSize());
  }, [goTo, stepSize]);

  const syncScrollButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft < maxScroll - 8);
    setScrollPct(maxScroll > 0 ? Math.min(1, Math.max(0, el.scrollLeft / maxScroll)) : 0);
    setActiveCardIdx(Math.min(5, Math.max(0, Math.round(el.scrollLeft / stepSize()))));
  }, [stepSize]);

  useEffect(() => {
    syncScrollButtons();
    window.addEventListener('resize', syncScrollButtons);
    return () => window.removeEventListener('resize', syncScrollButtons);
  }, [syncScrollButtons]);

  useEffect(() => () => window.cancelAnimationFrame(goRafRef.current), []);

  const onTrackKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); scrollTrack(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); scrollTrack(1); }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    window.cancelAnimationFrame(goRafRef.current);
    dragRef.current = { x: e.clientX, start: trackRef.current?.scrollLeft ?? 0, px: e.clientX, v: 0 };
    const el = trackRef.current;
    if (el) {
      el.style.scrollSnapType = 'none';
      el.setPointerCapture(e.pointerId);
    }
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const el = trackRef.current;
    if (!drag || !el) return;
    drag.v = drag.px - e.clientX;
    drag.px = e.clientX;
    el.scrollLeft = drag.start + drag.x - e.clientX;
  };
  const endDrag = () => {
    const drag = dragRef.current;
    const el = trackRef.current;
    if (!drag || !el) return;
    dragRef.current = null;
    goTo(Math.round((el.scrollLeft + drag.v * 12) / stepSize()) * stepSize());
  };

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
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- focusable rail: arrows + pointer drag, per reference */}
          <div
            ref={trackRef}
            className="vxms-bento__track"
            onScroll={syncScrollButtons}
            onKeyDown={onTrackKeyDown}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            role="list"
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0}
            aria-label="VOXRELAY session capabilities"
          >
            <article className="vxms-bcard" role="listitem" style={{ '--i': 0 } as React.CSSProperties}>
              <SceneCard reduced={reduced} />
              <div className="vxms-bcard__meta">
                <h3 className="vxms-bcard__name">Search by specialty</h3>
                <p className="vxms-bcard__desc">Recall bilingual cues and briefs with zero clutter.</p>
              </div>
            </article>

            <article className="vxms-bcard" role="listitem" style={{ '--i': 1 } as React.CSSProperties}>
              <StageCard reduced={reduced} />
              <div className="vxms-bcard__meta">
                <h3 className="vxms-bcard__name">Organize your briefs</h3>
                <p className="vxms-bcard__desc">Group handouts and pairs into one calm collection.</p>
              </div>
            </article>

            <article className="vxms-bcard" role="listitem" style={{ '--i': 2 } as React.CSSProperties}>
              <ControlsCard active={active} />
              <div className="vxms-bcard__meta">
                <h3 className="vxms-bcard__name">Hide PHI</h3>
                <p className="vxms-bcard__desc">Blur or remove private frames with smooth reflow.</p>
              </div>
            </article>

            <article className="vxms-bcard" role="listitem" style={{ '--i': 3 } as React.CSSProperties}>
              <FanCard reduced={reduced} />
              <div className="vxms-bcard__meta">
                <h3 className="vxms-bcard__name">Link related terms</h3>
                <p className="vxms-bcard__desc">Pair bilingual equivalents side by side effortlessly.</p>
              </div>
            </article>

            <article className="vxms-bcard" role="listitem" style={{ '--i': 4 } as React.CSSProperties}>
              <TogetherCard reduced={reduced} />
              <div className="vxms-bcard__meta">
                <h3 className="vxms-bcard__name">Collaborate together</h3>
                <p className="vxms-bcard__desc">Keep clinicians and interpreters aligned quietly.</p>
              </div>
            </article>

            <article className="vxms-bcard" role="listitem" style={{ '--i': 5 } as React.CSSProperties}>
              <BringCard reduced={reduced} />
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
        img: '/images/studio-recall/vr-headphones-chalk.webp',
        caption: 'Interpreter headset · Oncology prep',
      },
      {
        id: 'i2',
        kind: 'interpreters',
        indexNum: '02',
        tag: 'Pediatrics',
        pair: 'MED · FR',
        title: 'French pediatric consultation desk and glossary set.',
        source: 'Desk Ready',
        img: '/images/studio-bento/vr-bento-privacy-glass.webp',
        caption: 'Fluted privacy screen · French pediatrics',
      },
      {
        id: 'i3',
        kind: 'interpreters',
        indexNum: '03',
        tag: 'Cardiology',
        pair: 'CHI · ES',
        title: 'Senior Spanish Lead prepared for informed consent.',
        source: 'Outpatient Clinic',
        img: '/images/studio-recall/vr-timer-vermilion.webp',
        caption: 'Silent session timer · Informed consent',
      },
      {
        id: 'i4',
        kind: 'interpreters',
        indexNum: '04',
        tag: 'Discharge',
        pair: 'LEAD · ZH',
        title: 'Mandarin discharge coordination and teach-back sheet.',
        source: 'Ward 6C',
        img: '/images/studio-recall/vr-loupe-porcelain.webp',
        caption: 'Optical reading dome · Mandarin teach-back',
      },
      {
        id: 'i5',
        kind: 'interpreters',
        indexNum: '05',
        tag: 'Intake',
        pair: 'COORD · PT',
        title: 'Portuguese scheduling lead aligned on UTC handoff.',
        source: 'Coordination',
        img: '/images/studio-recall/vr-notebook-alabaster.webp',
        caption: 'Alabaster glossary notebook · UTC handoff',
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

  // Micro-typography: the tabular count leads in both states so the status
  // reads as one calm, scannable counter ("05 entries · Local recall" /
  // "05 entries · Cardiology") instead of two different sentence shapes.
  const statusCount = String(displayedCards.length).padStart(2, '0');
  const statusEntries = displayedCards.length === 1 ? 'entry' : 'entries';
  const statusContext = isUserFiltering
    ? selectedTag === 'All'
      ? 'All prepared notes'
      : selectedTag
    : 'Local recall';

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
            <span className="vxms-search__status">
              <span className="vxms-search__status-count">{statusCount}</span> {statusEntries} · {statusContext}
            </span>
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
      <LiveRecallSearchSection />
      <BentoStudioSection />
    </div>
  );
}
