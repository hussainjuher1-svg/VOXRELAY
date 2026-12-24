import { useEffect, useRef } from 'react';
import './hero-dawn.css';

const CHECKS = ['Terms', 'Brief', 'Microphone', 'Hours'] as const;
const WORDS = ['languages', 'idiomas', 'langues', '言語'];

export default function HeroDawn() {
  const rootRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduced =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const state = new Array<boolean>(CHECKS.length).fill(false);
    const bar = root.querySelector('.bar');
    const wordEl = root.querySelector('.word');
    const items = Array.from(root.querySelectorAll<HTMLButtonElement>('.it'));
    let auto = true;
    let t = 0;

    const draw = () => {
      const n = state.filter(Boolean).length;
      root.style.setProperty('--k', String(n / CHECKS.length));
      root.classList.toggle('ready', n === CHECKS.length);
      items.forEach((btn, i) => btn.setAttribute('aria-pressed', String(state[i])));
      const label = bar?.querySelector('.st b');
      if (label) {
        label.textContent =
          n === CHECKS.length ? "You're ready." : `${CHECKS.length - n}${n === 3 ? ' thing to go' : ' things to go'}`;
      }
    };

    const onClick = (e: Event) => {
      const btn = e.currentTarget as HTMLButtonElement;
      const idx = items.indexOf(btn);
      if (idx >= 0) {
        auto = false;
        state[idx] = !state[idx];
        draw();
      }
    };
    items.forEach((btn) => btn.addEventListener('click', onClick));

    let timer: number | undefined;
    if (reduced) {
      state.fill(true);
      auto = false;
    } else {
      timer = window.setInterval(() => {
        const i = state.indexOf(false);
        if (auto && t > 0 && i >= 0) {
          state[i] = true;
          if (i === 3) auto = false;
          draw();
        }
        t++;
        if (t % 2 === 0 && wordEl) {
          wordEl.textContent = WORDS[(t / 2) % WORDS.length];
        }
      }, 1500);
    }

    draw();

    return () => {
      items.forEach((btn) => btn.removeEventListener('click', onClick));
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, []);

  return (
    <section className="vx" ref={rootRef} aria-label="VoxRelay">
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
        {CHECKS.map((label) => (
          <button key={label} className="it" type="button" aria-pressed="false">
            <i aria-hidden="true">✓</i>
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
