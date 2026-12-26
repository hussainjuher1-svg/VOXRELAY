import { useEffect, useRef, useState } from 'react';
import './hero-dawn.css';

const CHECKS = ['Terms', 'Brief', 'Microphone', 'Hours'] as const;
const WORDS = ['languages', 'idiomas', 'langues', '言語'];

export default function HeroDawn() {
  const rootRef = useRef<HTMLElement | null>(null);
  const reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [state, setState] = useState<boolean[]>(() =>
    new Array<boolean>(CHECKS.length).fill(reducedMotion),
  );
  const autoRef = useRef(!reducedMotion);
  const tickRef = useRef(0);
  const [navPaused, setNavPaused] = useState(false);

  // Site-wide motion-pause signal (voxrelay:motion-pause / reduced motion) —
  // freezes the sunrise drift and the auto-check/word rotation, like the
  // other landing stages.
  useEffect(() => {
    const onPause = (e: Event) => {
      const detail = (e as CustomEvent<{ paused?: boolean }>).detail;
      setNavPaused(Boolean(detail?.paused));
    };
    window.addEventListener('voxrelay:motion-pause', onPause);
    return () => window.removeEventListener('voxrelay:motion-pause', onPause);
  }, []);

  // Auto-check one item every 1.5s (stopping after Hours) and rotate the
  // word. Clicking any check stops the auto-check permanently.
  useEffect(() => {
    if (reducedMotion || navPaused) return;
    const timer = window.setInterval(() => {
      setState((prev) => {
        if (!autoRef.current) return prev;
        const i = prev.indexOf(false);
        if (i < 0 || tickRef.current === 0) return prev;
        const next = [...prev];
        next[i] = true;
        if (i === CHECKS.length - 1) autoRef.current = false;
        return next;
      });
      tickRef.current++;
      if (tickRef.current % 2 === 0) {
        const wordEl = rootRef.current?.querySelector<HTMLElement>('.word');
        if (wordEl) {
          wordEl.textContent = WORDS[(tickRef.current / 2) % WORDS.length];
          wordEl.style.animation = 'none';
          void wordEl.offsetWidth;
          wordEl.style.animation = '';
        }
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [reducedMotion, navPaused]);

  // Reflect the checks in --k, the .ready state, and the status label.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const n = state.filter(Boolean).length;
    root.style.setProperty('--k', String(n / CHECKS.length));
    root.classList.toggle('ready', n === CHECKS.length);
    const label = root.querySelector('.st b');
    if (label) {
      label.textContent =
        n === CHECKS.length ? "You're ready." : `${CHECKS.length - n}${n === 3 ? ' thing to go' : ' things to go'}`;
    }
  }, [state]);

  const toggle = (idx: number) => {
    autoRef.current = false;
    setState((prev) => {
      const next = [...prev];
      next[idx] = !next[idx];
      return next;
    });
  };

  return (
    <section className={`vx${navPaused ? ' is-paused' : ''}`} ref={rootRef} aria-label="VoxRelay">
      <div className="l day" />
      <div className="l stars" />
      <div className="l sun" />
      <img className="l rg" src="/images/hero-dawn/ridge-back.webp" alt="" />
      <img className="l mist" src="/images/hero-dawn/mist.webp" alt="" />
      <img className="l rg" style={{ '--n': '.42' } as React.CSSProperties} src="/images/hero-dawn/ridge-mid.webp" alt="" />
      <img
        className="l rg"
        style={{ '--n': '.6' } as React.CSSProperties}
        src="/images/hero-dawn/ridge-front.webp"
        alt="An interpreter in headphones standing on a hill at first light"
      />
      <main>
        <div className="tag">Human-led. Never AI-replaced.</div>
        <h1>
          Be ready before
          <br />
          the first word.
        </h1>
        <p className="sub">
          Infrastructure for the humans between <span className="word">languages</span>.
        </p>
        <div className="row">
          <a className="btn main-cta" href="/login?mode=signup&returnTo=/app">
            Create your workspace
          </a>
          <a className="btn" href="/contact?audience=organization">
            Request organization access
          </a>
        </div>
        <div className="free">Free for interpreters. No calls. No recordings.</div>
      </main>
      <div className="bar" aria-label="Session readiness">
        <div className="st">
          <small>Example: cardiology intake, 2:00</small>
          <b aria-live="polite" />
        </div>
        {CHECKS.map((label, idx) => (
          <button key={label} className="it" type="button" aria-pressed={state[idx]} onClick={() => toggle(idx)}>
            <i aria-hidden="true">✓</i>
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
