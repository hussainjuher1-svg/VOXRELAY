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
      { threshold: 0.05 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || paused || reduced) return;
    const id = window.setInterval(() => {
      setActive((prev) => (prev + 1) % CAPABILITIES.length);
    }, 2200);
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
    >
      <div className="hd-paper" aria-hidden="true" />
      <div className="hd-horizon" aria-hidden="true" />
      <div className="hd-inner">
        <div className="hd-left">
          <h2>
            Handles every prep detail.
            <br />
            Tailored to your desk.
          </h2>
          <p className="hd-desc">
            Quiet, local-first workflows designed around how interpreters prepare before entering the room.
          </p>
          <a className="hd-cta" href="/login?mode=signup&returnTo=/app">
            Explore workspace <span aria-hidden="true">→</span>
          </a>
        </div>

        <div
          className="hd-drum"
          role="listbox"
          tabIndex={-1}
          aria-label="Prep workflows"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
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
                  transform: `perspective(900px) translate3d(0, calc(${off} * 62px), 0) rotateX(calc(${off} * -14deg)) scale(${isActive ? 1.03 : abs === 1 ? 0.96 : 0.9})`,
                  opacity: abs === 0 ? 1 : abs === 1 ? 0.54 : abs === 2 ? 0.26 : 0,
                  pointerEvents: abs <= 2 ? 'auto' : 'none',
                }}
                onFocus={() => setPaused(true)}
                onBlur={() => setPaused(false)}
                onClick={() => setActive(idx)}
              >
                <span className="hd-rule" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
