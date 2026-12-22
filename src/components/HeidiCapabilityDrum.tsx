import { useEffect, useRef, useState } from 'react';
import './heidi-drum.css';

const CAPABILITIES = [
  'Medical terminology briefs',
  'Pre-session audio checks',
  'Multilingual script glossaries',
  'Courtroom & legal prep',
  'Availability & shift blocks',
  'Calendar .ics timing import',
  'Private local-only notes',
] as const;

export function HeidiCapabilityDrum() {
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(2);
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
      { threshold: 0.2 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || paused || reduced) return;
    const id = window.setInterval(() => {
      setActive((prev) => (prev + 1) % CAPABILITIES.length);
    }, 2600);
    return () => window.clearInterval(id);
  }, [inView, paused, reduced]);

  // Compute cyclic distance from active item (-3..+3) for smooth drum positioning
  const offsetFor = (index: number) => {
    const n = CAPABILITIES.length;
    let diff = index - active;
    if (diff > n / 2) diff -= n;
    if (diff < -n / 2) diff += n;
    return diff;
  };

  return (
    <section
      ref={sectionRef}
      id="capabilities"
      className="hd-stage"
      aria-label="Interpreter workflows tailored to your desk"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="hd-glow" aria-hidden="true" />
      <div className="hd-mesh" aria-hidden="true" />
      <div className="hd-inner">
        <div className="hd-left">
          <p className="hd-kicker" aria-hidden="true">
            {String(active + 1).padStart(2, '0')} / {String(CAPABILITIES.length).padStart(2, '0')} · Prep wheel
          </p>
          <h2>
            Handles every prep detail.
            <br />
            Tailored to your desk.
          </h2>
          <a className="hd-cta" href="/login?mode=signup&returnTo=/app">
            Explore workspace
          </a>
        </div>

        <div className="hd-drum" role="listbox" aria-label="Prep workflows">
          {CAPABILITIES.map((label, idx) => {
            const off = offsetFor(idx);
            const abs = Math.abs(off);
            const isActive = off === 0;
            return (
              <button
                key={label}
                type="button"
                role="option"
                aria-selected={isActive}
                className={`hd-item${isActive ? ' is-active' : ''}`}
                style={{
                  transform: `translate3d(0, calc(${off} * 62px), 0) scale(${isActive ? 1.02 : abs === 1 ? 0.96 : 0.92})`,
                  opacity: abs === 0 ? 1 : abs === 1 ? 0.54 : abs === 2 ? 0.28 : 0,
                  filter: abs === 0 ? 'blur(0px)' : abs === 1 ? 'blur(0.4px)' : 'blur(1px)',
                  pointerEvents: abs <= 2 ? 'auto' : 'none',
                }}
                onClick={() => setActive(idx)}
              >
                <span className="hd-dot" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
