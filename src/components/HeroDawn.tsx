import { useEffect, useRef } from 'react';
import './hero-dawn.css';

const CHECKS = ['Terms', 'Brief', 'Microphone', 'Hours'] as const;
const WORDS = ['languages', 'idiomas', 'langues', '言語'];

const FLOCK_SVG = `<svg class="flock" viewBox="0 0 220 120" fill="none" stroke="#0d1d30" stroke-width="2" stroke-linecap="round" aria-hidden="true"></svg>`;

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
          const span = wordEl as HTMLElement;
          span.style.animation = 'none';
          void span.offsetWidth;
          span.style.animation = '';
        }
      }, 1700);
    }

    const onMove = (e: PointerEvent) => {
      root.style.setProperty('--mx', String(e.clientX / root.clientWidth - 0.5));
    };
    root.addEventListener('pointermove', onMove);

    // Populate the flock with seven flapping birds, as in the reference.
    const flock = root.querySelector<SVGSVGElement>('.flock');
    if (flock) {
      flock.innerHTML = [
        [20, 70, 1],
        [52, 52, 0.8],
        [80, 78, 0.9],
        [110, 40, 0.65],
        [138, 62, 0.75],
        [60, 96, 0.6],
        [160, 30, 0.5],
      ]
        .map(([x, y, k], i) => `<path transform="translate(${x} ${y}) scale(${k})"><animate attributeName="d" dur="${0.7 + i * 0.06}s" repeatCount="indefinite" values="M-12-6Q-6-9 0 0Q6-9 12-6;M-12 4Q-6-2 0 0Q6-2 12 4;M-12-6Q-6-9 0 0Q6-9 12-6"/></path>`)
        .join('');
    }

    draw();

    return () => {
      items.forEach((btn) => btn.removeEventListener('click', onClick));
      root.removeEventListener('pointermove', onMove);
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, []);

  return (
    <section className="hero2" ref={rootRef} aria-label="VoxRelay">
      <div className="cam">
        <div className="l day" />
        <div className="l stars" />
        <div className="l sun" />
        <img className="l rg" style={{ '--d': -0.012 } as React.CSSProperties} src="/images/hero-dawn/ridge-back.webp" alt="" />
        <img className="l mist" src="/images/hero-dawn/mist.webp" alt="" />
        <img className="l rg" style={{ '--d': 0.006 } as React.CSSProperties} src="/images/hero-dawn/ridge-mid.webp" alt="" />
        <img className="l rg" style={{ '--d': -0.018 } as React.CSSProperties} src="/images/hero-dawn/ridge-front.webp" alt="" />
        <div className="l lake" />
        <div className="l glit" />
        <img className="girl-illustration" src="/images/hero-dawn/girl-illustration.png" alt="" aria-hidden="true" />
        <div dangerouslySetInnerHTML={{ __html: FLOCK_SVG }} />
      </div>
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
          <a className="btn gold hero-cta" href="/login?mode=signup&returnTo=/app">
            Create your workspace <span aria-hidden="true">→</span>
          </a>
          <a className="btn glass" href="/contact?audience=organization">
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
