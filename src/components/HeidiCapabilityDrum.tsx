import { useCallback, useEffect, useRef, useState } from 'react';
import './heidi-drum.css';
// Imported through Vite (not served from public/) so each file gets a
// content-hashed URL — a replaced photograph can never be masked by a
// browser or proxy cache holding the previous version at the same path.
import medicalImg from '../assets/desk-workflows/sanctuary-medical.webp';
import audioImg from '../assets/desk-workflows/sanctuary-audio.webp';
import scriptsImg from '../assets/desk-workflows/sanctuary-scripts.webp';
import courtroomImg from '../assets/desk-workflows/sanctuary-courtroom.webp';
import availabilityImg from '../assets/desk-workflows/sanctuary-availability.webp';

/**
 * Split-Sanctuary showcase ("Handles every prep detail."):
 * a fused two-column card — upright Newsreader editorial list on the left,
 * a luminous atmosphere stage on the right holding ONE wide 4:3 cinema
 * still in a frosted glass bezel. Five scenes cross-dissolve; the mood
 * washes morph underneath. Strict restraints: zero italics, zero mono
 * badges/counters/keyboard hints, zero overlays on the photograph.
 */
interface Scene {
  title: string;
  tailored: string;
  mood: 'olive' | 'mist' | 'apricot' | 'walnut' | 'sage';
  src: string;
  alt: string;
  caption: string;
}

const SCENES: Scene[] = [
  {
    title: 'Medical terminology',
    tailored: 'clinic.',
    mood: 'olive',
    src: medicalImg,
    alt: 'Slow-shutter silhouette moving through a sunlit travertine and cobalt glass corridor',
    caption: 'Verified cardiology consent clauses and procedure pairings staged in Spanish, French, or Arabic.',
  },
  {
    title: 'Pre-session audio check',
    tailored: 'booth.',
    mood: 'mist',
    src: audioImg,
    alt: 'Silhouetted figure raising matte studio headphones inside a sunlit travertine and glass acoustic booth',
    caption: 'Confirm microphone gain, quiet room floor (−44 dBFS), and 48 kHz direct monitoring in three seconds.',
  },
  {
    title: 'Multilingual script guides',
    tailored: 'desk.',
    mood: 'apricot',
    src: scriptsImg,
    alt: 'Silhouetted figure turning a sunlit folio page at a long travertine table beside tall cobalt glass windows',
    caption: 'Keep clinical, formal, and patient-plain registers side by side so nuance never stalls live.',
  },
  {
    title: 'Courtroom & legal prep',
    tailored: 'courtroom.',
    mood: 'walnut',
    src: courtroomImg,
    alt: 'Silhouetted figure walking calmly through a soaring sunlit historic oak and glass courthouse gallery',
    caption: 'Sworn oaths, Exhibit B-14 indices, and procedural objection equivalents staged for consecutive hearings.',
  },
  {
    title: 'Availability & shift blocks',
    tailored: 'booth.',
    mood: 'sage',
    src: availabilityImg,
    alt: 'Solitary silhouetted figure pausing quietly in a soaring travertine and cobalt glass sunlit atrium',
    caption: '08:30 – 12:00 clinic block · 15-minute calm gaps protected automatically between assignments.',
  },
];

const SCENE_COUNT = SCENES.length;
const AUTO_ADVANCE_MS = 5400;
// Golden inertial scroll switching: accumulate delta, step once at 42px,
// then lock for 520ms so one gesture advances exactly one scene.
const WHEEL_THRESHOLD = 42;
const WHEEL_COOLDOWN_MS = 520;
const WHEEL_MIN_DELTA = 6;
const WHEEL_IDLE_RESET_MS = 220;

const pauseIcon = (
  <svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
    <rect x="2.5" y="2" width="3" height="10" rx="1"></rect>
    <rect x="8.5" y="2" width="3" height="10" rx="1"></rect>
  </svg>
);
const playIcon = (
  <svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
    <path d="M3.5 2.2L11.5 7L3.5 11.8V2.2Z"></path>
  </svg>
);

export function HeidiCapabilityDrum() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);

  const [active, setActive] = useState(0);
  const [localPaused, setLocalPaused] = useState(false);
  const [navPaused, setNavPaused] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const effectivePaused = localPaused || navPaused || hoverPaused;
  const pausedRef = useRef(effectivePaused);
  // Mirror into the ref for the pointer handlers (effects only — never
  // during render).
  useEffect(() => {
    pausedRef.current = effectivePaused;
  }, [effectivePaused]);

  const goTo = useCallback((idx: number) => {
    setActive(((idx % SCENE_COUNT) + SCENE_COUNT) % SCENE_COUNT);
  }, []);
  const step = useCallback((delta: number) => {
    setActive((curr) => (((curr + delta) % SCENE_COUNT) + SCENE_COUNT) % SCENE_COUNT);
  }, []);

  // prefers-reduced-motion: follow live OS changes.
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Site-wide motion-pause signal (voxrelay:motion-pause / reduced motion).
  useEffect(() => {
    const onPause = (e: Event) => {
      const detail = (e as CustomEvent<{ paused?: boolean }>).detail;
      setNavPaused(Boolean(detail?.paused));
    };
    window.addEventListener('voxrelay:motion-pause', onPause);
    return () => window.removeEventListener('voxrelay:motion-pause', onPause);
  }, []);

  // Auto-cycling only runs while the sanctuary is actually on screen.
  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.15 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  // Calm auto-advance (5.4s per scene), paused by the pause button, the
  // navbar toggle, pointer hover, reduced motion, or a hidden tab.
  // (Focus-within is deliberately NOT a pause source: it would trap the
  // pause button itself, since clicking it focuses it.)
  useEffect(() => {
    if (!inView || effectivePaused || reduced) return;
    const id = window.setInterval(() => {
      if (!document.hidden) step(1);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(id);
  }, [inView, effectivePaused, reduced, step]);

  // Golden inertial scroll switching, scoped to this section: page scroll
  // is never hijacked (the listener is passive) — a scroll gesture across
  // the sanctuary simply advances one scene per 42px with a 520ms lock.
  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    let accum = 0;
    let lockedUntil = 0;
    let lastWheelAt = 0;
    const onWheel = (e: WheelEvent) => {
      const now = performance.now();
      if (now < lockedUntil) return;
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(d) < WHEEL_MIN_DELTA) return;
      if (now - lastWheelAt > WHEEL_IDLE_RESET_MS) accum = 0;
      lastWheelAt = now;
      accum += d;
      if (Math.abs(accum) >= WHEEL_THRESHOLD) {
        const dir = accum > 0 ? 1 : -1;
        accum = 0;
        lockedUntil = now + WHEEL_COOLDOWN_MS;
        step(dir);
      }
    };
    node.addEventListener('wheel', onWheel, { passive: true });
    return () => node.removeEventListener('wheel', onWheel);
  }, [step]);

  // Cursor lens ("Next") + gentle pointer parallax over the stage.
  // Direct DOM writes via rAF — no re-render per pointer move.
  useEffect(() => {
    const stage = stageRef.current;
    const frame = frameRef.current;
    const lens = lensRef.current;
    if (!stage || !frame || !lens) return;
    const finePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    let tx = -100;
    let ty = -100;
    let cx = -100;
    let cy = -100;
    let lensVisible = false;
    let raf = 0;

    const follow = () => {
      cx += (tx - cx) * 0.22;
      cy += (ty - cy) * 0.22;
      lens.style.left = `${cx}px`;
      lens.style.top = `${cy}px`;
      raf = requestAnimationFrame(follow);
    };
    const showLens = () => {
      if (lensVisible) return;
      cx = tx;
      cy = ty;
      lensVisible = true;
      lens.textContent = 'Next';
      lens.classList.add('is-visible');
      raf = requestAnimationFrame(follow);
    };
    const hideLens = () => {
      if (!lensVisible) return;
      lensVisible = false;
      lens.classList.remove('is-visible', 'is-pressed');
      cancelAnimationFrame(raf);
    };

    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      if (frame.contains(e.target as Node)) {
        if (finePointer) showLens();
      } else {
        hideLens();
      }
      if (reduced || pausedRef.current) return;
      const r = stage.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const nx = Math.min(0.5, Math.max(-0.5, (e.clientX - r.left) / r.width - 0.5));
      const ny = Math.min(0.5, Math.max(-0.5, (e.clientY - r.top) / r.height - 0.5));
      frame.style.transform = `translate(${nx * 16}px, ${ny * 12}px)`;
    };
    const onDown = () => lens.classList.add('is-pressed');
    const onUp = () => lens.classList.remove('is-pressed');
    const onLeave = () => {
      hideLens();
      frame.style.transform = '';
    };

    stage.addEventListener('pointermove', onMove, { passive: true });
    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointerup', onUp);
    // Scrolling away must never strand the fixed lens mid-screen: some
    // browsers don't fire pointerleave when the stage scrolls out from
    // under a stationary pointer, which would leave the lens frozen
    // visible over whatever section scrolls beneath it.
    window.addEventListener('scroll', hideLens, { passive: true });
    return () => {
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('scroll', hideLens);
      cancelAnimationFrame(raf);
    };
  }, [reduced]);

  // When motion pauses (or reduced motion kicks in) the frame settles home
  // through its CSS transition instead of freezing mid-parallax.
  useEffect(() => {
    if ((effectivePaused || reduced) && frameRef.current) {
      frameRef.current.style.transform = '';
    }
  }, [effectivePaused, reduced]);

  const scene = SCENES[active];

  return (
    <section
      ref={sectionRef}
      id="capabilities"
      className="hd-stage"
      aria-label="Preparation workflow showcase"
    >
      <div className="hd-inner">
        <div
          className={`hd-sanctuary${effectivePaused ? ' is-paused' : ''}`}
          onMouseEnter={() => setHoverPaused(true)}
          onMouseLeave={() => setHoverPaused(false)}
        >
          <div className="hd-left">
            <h2 className="hd-headline">
              Handles every prep detail.
              <span className="hd-headline-sub">
                Tailored to your{' '}
                <span key={active} className="hd-tailored">
                  {scene.tailored}
                </span>
              </span>
            </h2>

            <div
              className="hd-rail"
              role="listbox"
              aria-label="Preparation details"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                  e.preventDefault();
                  step(1);
                } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                  e.preventDefault();
                  step(-1);
                } else if (e.key === 'Home') {
                  e.preventDefault();
                  goTo(0);
                } else if (e.key === 'End') {
                  e.preventDefault();
                  goTo(SCENE_COUNT - 1);
                }
              }}
            >
              {SCENES.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  role="option"
                  aria-selected={idx === active}
                  className={`hd-option${idx === active ? ' is-active' : ''}`}
                  onClick={() => goTo(idx)}
                >
                  <span>{s.title}</span>
                  <span className="hd-option-dot" aria-hidden="true" />
                </button>
              ))}
            </div>

            <p key={active} className="hd-caption">
              {scene.caption}
            </p>
          </div>

          <div ref={stageRef} className="hd-atmo" data-mood={scene.mood}>
            {SCENES.map((s, idx) => (
              <div
                key={s.mood}
                className={`hd-mood hd-mood--${s.mood}${idx === active ? ' is-active' : ''}`}
                aria-hidden="true"
              />
            ))}
            <div className="hd-veil" aria-hidden="true" />

            <div
              ref={frameRef}
              className="hd-frame"
              role="button"
              tabIndex={0}
              aria-label="Show next scene"
              onClick={() => step(1)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  step(1);
                }
              }}
            >
              <div className="hd-aperture">
                {SCENES.map((s, idx) => (
                  <img
                    key={s.title}
                    className={`hd-slide${idx === active ? ' is-active' : ''}`}
                    src={s.src}
                    alt={idx === active ? s.alt : ''}
                    aria-hidden={idx !== active}
                    draggable={false}
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    decoding="async"
                    width={1020}
                    height={765}
                  />
                ))}
              </div>
            </div>

            <div className="hd-dots" role="group" aria-label="Scene navigation">
              {SCENES.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  className={`hd-dot${idx === active ? ' is-active' : ''}`}
                  aria-label={`Show ${s.title}`}
                  aria-current={idx === active || undefined}
                  onClick={() => goTo(idx)}
                />
              ))}
            </div>

            <button
              type="button"
              className="hd-pause"
              aria-pressed={effectivePaused}
              aria-label={effectivePaused ? 'Resume motion' : 'Pause motion'}
              onClick={() => setLocalPaused((p) => !p)}
            >
              {effectivePaused ? playIcon : pauseIcon}
            </button>
          </div>
        </div>
      </div>

      <div ref={lensRef} className="hd-lens" aria-hidden="true">
        Next
      </div>
    </section>
  );
}
