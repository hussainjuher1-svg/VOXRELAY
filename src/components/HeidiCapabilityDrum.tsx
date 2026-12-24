import { useCallback, useEffect, useRef, useState } from 'react';
import './heidi-drum.css';
// Imported through Vite (not served from public/) so each file gets a
// content-hashed URL — a replaced photograph can never be masked by a
// browser or proxy cache holding the previous version at the same path.
import medicalImg from '../assets/desk-workflows/medical-terminology.jpg';
import audioImg from '../assets/desk-workflows/pre-session-audio-checks.jpg';
import glossaryImg from '../assets/desk-workflows/multilingual-glossaries.jpg';
import courtroomImg from '../assets/desk-workflows/courtroom-legal-prep.jpg';
import availabilityImg from '../assets/desk-workflows/availability-shift-blocks.jpg';
import calendarImg from '../assets/desk-workflows/calendar-ics-timing.jpg';
import notesImg from '../assets/desk-workflows/private-local-notes.jpg';

interface Workflow {
  title: string;
  src: string;
  alt: string;
  caption: string;
  /** Radial pigment aura behind the frame: [inner tint, outer tint]. */
  aura: [string, string];
  /** Accent used for the wheel dot. */
  accent: string;
}

const WORKFLOWS: Workflow[] = [
  {
    title: 'Medical terminology briefs',
    src: medicalImg,
    alt: 'Interpreter seen through acoustic booth glass writing terminology notes, a stethoscope draped on a chair in the foreground, clinician blurred beyond',
    caption: 'Verified cardiology consent clauses and procedure pairings staged in Spanish, French, or Arabic.',
    aura: ['rgba(168, 74, 42, 0.16)', 'rgba(43, 105, 140, 0.10)'],
    accent: '#a84a2a',
  },
  {
    title: 'Pre-session audio checks',
    src: audioImg,
    alt: 'Hands adjusting headphones beside a desk condenser microphone in warm afternoon light',
    caption: 'Confirm microphone gain, quiet room floor (−44 dBFS), and 48 kHz direct monitoring in three seconds.',
    aura: ['rgba(43, 105, 140, 0.16)', 'rgba(245, 235, 229, 0.12)'],
    accent: '#2b698c',
  },
  {
    title: 'Multilingual script glossaries',
    src: glossaryImg,
    alt: 'Hands turning a page of a worn bilingual notebook at a wooden table, fountain pen in hand',
    caption: 'Keep clinical, formal, and patient-plain registers side by side so nuance never stalls live.',
    aura: ['rgba(196, 93, 62, 0.15)', 'rgba(232, 241, 246, 0.12)'],
    accent: '#C45D3E',
  },
  {
    title: 'Courtroom & legal prep',
    src: courtroomImg,
    alt: 'Interpreter from behind through the glass of a courtroom interpretation booth, gooseneck microphone in the foreground',
    caption: 'Sworn oaths, Exhibit B-14 indices, and procedural objection equivalents staged for consecutive hearings.',
    aura: ['rgba(140, 60, 33, 0.16)', 'rgba(232, 225, 205, 0.12)'],
    accent: '#8c3c21',
  },
  {
    title: 'Availability & shift blocks',
    src: availabilityImg,
    alt: 'Open planner with abstract colored time blocks and empty gaps on a wooden desk in morning light',
    caption: '08:30 – 12:00 clinic block · 15-minute calm gaps protected automatically between assignments.',
    aura: ['rgba(43, 105, 140, 0.14)', 'rgba(245, 235, 229, 0.12)'],
    accent: '#2b698c',
  },
  {
    title: 'Calendar .ics timing import',
    src: calendarImg,
    alt: 'Interpreter over the shoulder at a laptop with a paper invitation showing abstract time bars, globe and coffee beside',
    caption: 'Drop any agency .ics invite to resolve cross-border daylight saving offsets before you dial in.',
    aura: ['rgba(43, 96, 84, 0.14)', 'rgba(232, 241, 246, 0.12)'],
    accent: '#2b698c',
  },
  {
    title: 'Private local-only notes',
    src: notesImg,
    alt: 'Hand writing shorthand in a cloth-bound notebook on a wooden desk, headphones resting beside it in warm light',
    caption: 'Clinician pacing cues and sensitive case reminders stored strictly on your device—never synced.',
    aura: ['rgba(168, 74, 42, 0.14)', 'rgba(238, 242, 234, 0.12)'],
    accent: '#a84a2a',
  },
];

// Critically damped planar spring for the right-column wheel.
// K=190, C=26 (damping ratio ≈ 0.94), velocity capped at ±6.5 item-units/s.
const SPRING_K = 190;
const SPRING_C = 26;
const SPRING_VEL_CAP = 6.5;
const ITEM_SPACING_PX = 62;

function cyclicDiff(index: number, active: number, n: number): number {
  let diff = index - active;
  if (diff > n / 2) diff -= n;
  if (diff < -n / 2) diff += n;
  return diff;
}

const HD_WORDS = ['desk.', 'booth.', 'clinic.', 'courtroom.'] as const;

export function HeidiCapabilityDrum() {
  const sectionRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const wheelRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<Array<HTMLImageElement | null>>([]);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const auraRefs = useRef<Array<HTMLDivElement | null>>([]);
  const dashRef = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLParagraphElement>(null);
  const sweepRef = useRef<HTMLDivElement>(null);
  const springRef = useRef({ x: 0, v: 0 });
  const activeRef = useRef(2);
  const prevActiveRef = useRef(2);
  const scrollVelRef = useRef(0);
  const lastInteractionRef = useRef(0);

  const [active, setActive] = useState(2);
  const [wordIdx, setWordIdx] = useState(0);
  const [prevWordIdx, setPrevWordIdx] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.05 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  const select = useCallback((next: number) => {
    const n = WORKFLOWS.length;
    const idx = ((next % n) + n) % n;
    const dir = cyclicDiff(idx, activeRef.current, n);
    if (dir === 0) return;
    activeRef.current = idx;
    // Small impulse so the wheel overshoots past the new focal item, then
    // the critically damped spring settles it cleanly.
    springRef.current.v = Math.max(
      -SPRING_VEL_CAP,
      Math.min(SPRING_VEL_CAP, springRef.current.v - dir * 0.9),
    );
    lastInteractionRef.current = Date.now();
    setActive(idx);
  }, []);

  const step = useCallback((delta: number) => select(activeRef.current + delta), [select]);

  // Spring integrator + planar wheel renderer (direct DOM writes, no re-render).
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const render = () => {
      const now = performance.now();
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const spring = springRef.current;
      if (reduced) {
        spring.x = 0;
        spring.v = 0;
      } else {
        const accel = -SPRING_K * spring.x - SPRING_C * spring.v;
        spring.v = Math.max(-SPRING_VEL_CAP, Math.min(SPRING_VEL_CAP, spring.v + accel * dt));
        spring.x += spring.v * dt;
        if (Math.abs(spring.x) < 0.001 && Math.abs(spring.v) < 0.001) {
          spring.x = 0;
          spring.v = 0;
        }
      }
      WORKFLOWS.forEach((_, idx) => {
        const el = itemRefs.current[idx];
        if (!el) return;
        const d = cyclicDiff(idx, activeRef.current, WORKFLOWS.length) + spring.x;
        const abs = Math.abs(d);
        // Planar cosine arc: items bow slightly inward away from the centre.
        const arcX = -(1 - Math.cos(d * 0.5)) * 12;
        const opacity = Math.max(0, 1 - abs * 0.36);
        const blur = Math.min(2.6, abs * 0.85);
        const scale = 1 - Math.min(0.08, abs * 0.03);
        el.style.transform = `translate3d(${arcX.toFixed(2)}px, ${(d * ITEM_SPACING_PX).toFixed(2)}px, 0) translateY(-50%) scale(${scale.toFixed(4)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none';
        el.style.pointerEvents = abs <= 2 ? 'auto' : 'none';
      });
      if (dashRef.current) {
        const lead = Math.max(-4, Math.min(4, spring.v * 4));
        const stretch = 1 + Math.min(0.3, Math.abs(spring.v) * 0.05);
        dashRef.current.style.transform = `translateX(${lead.toFixed(2)}px) scaleX(${stretch.toFixed(4)})`;
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  // Scroll velocity (px/s, smoothed) drives transition duration: 640ms calm → 220ms flick.
  useEffect(() => {
    let lastY = window.scrollY;
    let lastT = performance.now();
    const onScroll = () => {
      const now = performance.now();
      const dt = (now - lastT) / 1000;
      if (dt > 0.008) {
        const instant = Math.abs(window.scrollY - lastY) / dt;
        scrollVelRef.current = scrollVelRef.current * 0.7 + instant * 0.3;
      }
      lastY = window.scrollY;
      lastT = now;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Gallery choreography: pre-mounted slides cross-dissolve via WAAPI.
  // Any in-flight animation is cancelled first so photo and caption stay
  // 100% locked to the active workflow — no overlapping clip-path shapes.
  useEffect(() => {
    const prev = prevActiveRef.current;
    prevActiveRef.current = active;
    if (prev === active) return;
    const n = WORKFLOWS.length;
    const dir = cyclicDiff(active, prev, n) >= 0 ? 1 : -1;
    const cancelAll = (els: Array<HTMLElement | null>) => {
      els.forEach((el) => {
        if (typeof el?.getAnimations === 'function') {
          el.getAnimations().forEach((anim) => anim.cancel());
        }
      });
    };
    cancelAll(slideRefs.current);
    cancelAll(auraRefs.current);
    cancelAll([captionRef.current, sweepRef.current]);
    if (reduced || typeof slideRefs.current[0]?.animate !== 'function') return;

    const vel = scrollVelRef.current;
    const duration = Math.round(640 - Math.min(1, vel / 900) * 420); // 640 → 220
    const incoming = slideRefs.current[active];
    const outgoing = slideRefs.current[prev];
    if (incoming) {
      incoming.animate(
        [
          { opacity: 0, transform: `translateY(${dir >= 0 ? -18 : 18}px) scale(1.045)` },
          { opacity: 1, transform: 'translateY(0) scale(1)' },
        ],
        { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
      );
    }
    if (outgoing) {
      outgoing.animate(
        [
          { opacity: 1, transform: 'translateY(0) scale(1)' },
          { opacity: 0, transform: `translateY(${dir >= 0 ? 18 : -18}px) scale(1.02)` },
        ],
        { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
      );
    }
    const auraIn = auraRefs.current[active];
    const auraOut = auraRefs.current[prev];
    if (auraIn) {
      auraIn.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1150, easing: 'ease-in-out', fill: 'forwards' });
    }
    if (auraOut) {
      auraOut.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1150, easing: 'ease-in-out', fill: 'forwards' });
    }
    if (captionRef.current) {
      captionRef.current.animate(
        [
          { opacity: 0, transform: `translateY(${dir >= 0 ? -6 : 6}px)` },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
      );
    }
    if (sweepRef.current) {
      sweepRef.current.animate(
        [
          { transform: 'scaleX(0)', opacity: 1 },
          { transform: 'scaleX(1)', opacity: 1, offset: 0.45 },
          { transform: 'scaleX(1)', opacity: 0 },
        ],
        { duration: 520, easing: 'ease-out', fill: 'forwards' },
      );
    }
  }, [active, reduced]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || reduced) return;
    let raf = 0;
    let pending: { x: number; y: number } | null = null;
    const apply = () => {
      raf = 0;
      if (!pending) return;
      frame.style.setProperty('--hd-px', pending.x.toFixed(3));
      frame.style.setProperty('--hd-py', pending.y.toFixed(3));
      pending = null;
    };
    const onMove = (e: PointerEvent) => {
      const rect = frame.getBoundingClientRect();
      pending = {
        x: Math.min(1, Math.max(-1, ((e.clientX - rect.left) / rect.width) * 2 - 1)),
        y: Math.min(1, Math.max(-1, ((e.clientY - rect.top) / rect.height) * 2 - 1)),
      };
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const onLeave = () => {
      frame.style.setProperty('--hd-px', '0');
      frame.style.setProperty('--hd-py', '0');
    };
    frame.addEventListener('pointermove', onMove, { passive: true });
    frame.addEventListener('pointerleave', onLeave);
    return () => {
      frame.removeEventListener('pointermove', onMove);
      frame.removeEventListener('pointerleave', onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [reduced]);

  // Wheel-driven stepping (page scroll is not hijacked): accumulate deltaY
  // and step once per 60px, feeding momentum into the spring.
  useEffect(() => {
    const wheel = wheelRef.current;
    if (!wheel) return;
    let accumulator = 0;
    const onWheel = (e: WheelEvent) => {
      accumulator += e.deltaY;
      lastInteractionRef.current = Date.now();
      if (Math.abs(accumulator) >= 60) {
        const direction = accumulator > 0 ? 1 : -1;
        accumulator = 0;
        springRef.current.v = Math.max(
          -SPRING_VEL_CAP,
          Math.min(SPRING_VEL_CAP, springRef.current.v - direction * 1.1),
        );
        select(activeRef.current + direction);
      }
    };
    wheel.addEventListener('wheel', onWheel, { passive: true });
    return () => wheel.removeEventListener('wheel', onWheel);
    // select reads refs only; stable across renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Single-word roll in the muted second line ("Tailored to your desk.").
  useEffect(() => {
    if (!inView || reduced) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setWordIdx((curr) => {
        setPrevWordIdx(curr);
        return (curr + 1) % HD_WORDS.length;
      });
    }, 2800);
    return () => window.clearInterval(id);
  }, [inView, reduced]);

  // Calm auto-advance, paused on hover/focus/interaction.
  useEffect(() => {
    if (!inView || paused || reduced) return;
    const id = window.setInterval(() => {
      if (Date.now() - lastInteractionRef.current > 2500) step(1);
    }, 1550);
    return () => window.clearInterval(id);
  }, [inView, paused, reduced, step]);

  const workflow = WORKFLOWS[active];

  return (
    <section
      ref={sectionRef}
      id="capabilities"
      className={`hd-stage${inView ? ' is-revealed' : ''}`}
      aria-label="Interpreter workflows tailored to your desk"
    >
      <div className="hd-inner">
        <div className="hd-left">
          <h2 className="hd-title">
            <span className="hd-line"><span>Handles every prep detail.</span></span>
            <span className="hd-line hd-line--muted"><span>Tailored to your{' '}
              <span className="hd-slot-word">
                <span className="hd-sr-only">desk.</span>
                <span className="hd-slot-word__track" aria-hidden="true">
                  {HD_WORDS.map((word, idx) => (
                    <span
                      key={word}
                      className={`hd-slot-word__item${idx === wordIdx ? ' is-current' : idx === prevWordIdx ? ' is-exit' : ''}`}
                    >
                      {word}
                    </span>
                  ))}
                </span>
              </span>
            </span></span>
          </h2>
          <p className="hd-desc">
            Quiet, local-first workflows designed around how interpreters prepare before entering the room.
          </p>
          <p className="hd-relay-note">
            <span className="hd-relay-dot" aria-hidden="true" />
            Voice in → voice out · No recordings
          </p>
          <a className="hd-cta" href="/login?mode=signup&returnTo=/app">
            Explore workspace
          </a>
        </div>

        <div className="hd-gallery">
          <div className="hd-aura" aria-hidden="true">
            {WORKFLOWS.map((wf, idx) => (
              <div
                key={wf.title}
                ref={(el) => { auraRefs.current[idx] = el; }}
                className={`hd-aura-layer${idx === active ? ' is-active' : ''}`}
                style={{
                  background: `radial-gradient(62% 62% at 50% 45%, ${wf.aura[0]} 0%, ${wf.aura[1]} 55%, transparent 76%)`,
                }}
              />
            ))}
          </div>
          <div className="hd-frame" ref={frameRef}>
            <div className="hd-frame__parallax">
              {WORKFLOWS.map((wf, idx) => (
                <img
                  key={wf.title}
                  ref={(el) => { slideRefs.current[idx] = el; }}
                  className={`hd-slide${idx === active ? ' is-active' : ''}`}
                  src={wf.src}
                  alt={wf.alt}
                  aria-hidden={idx !== active}
                  draggable={false}
                />
              ))}
            </div>
          </div>
          <div className="hd-caption-wrap">
            <div className="hd-caption-rule" aria-hidden="true">
              <div className="hd-caption-sweep" ref={sweepRef} />
            </div>
            <p className="hd-caption" ref={captionRef} aria-live="polite">
              {workflow.caption}
            </p>
          </div>
        </div>

        <div
          className="hd-wheel"
          ref={wheelRef}
          role="listbox"
          tabIndex={0}
          aria-label="Prep workflows"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); step(1); }
            else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
            else if (e.key === 'Home') { e.preventDefault(); select(0); }
            else if (e.key === 'End') { e.preventDefault(); select(WORKFLOWS.length - 1); }
          }}
        >
          <div className="hd-dash" ref={dashRef} aria-hidden="true" />
          {WORKFLOWS.map((wf, idx) => (
            <button
              key={wf.title}
              type="button"
              role="option"
              aria-selected={idx === active}
              ref={(el) => { itemRefs.current[idx] = el; }}
              className={`hd-item${idx === active ? ' is-active' : ''}`}
              onClick={() => select(idx)}
            >
              <span className="hd-item-dot" style={{ background: wf.accent }} aria-hidden="true" />
              {wf.title}
            </button>
          ))}
          <div className="hd-rail" role="group" aria-label="Workflow index">
            {WORKFLOWS.map((wf, idx) => (
              <button
                key={wf.title}
                type="button"
                className={`hd-rail-dot${idx === active ? ' is-active' : ''}`}
                aria-label={`Show ${wf.title}`}
                aria-current={idx === active}
                onClick={() => select(idx)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
