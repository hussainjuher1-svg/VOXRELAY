import { useEffect, useRef } from 'react';
import './hero-dawn.css';

const CHECKS = ['Terms', 'Brief', 'Microphone', 'Hours'] as const;
const WORDS = ['languages', 'idiomas', 'langues', '言語'];

const GIRL_SVG = `<svg class="girl" viewBox="0 0 600 520" role="img" aria-label="An interpreter with headphones and a flowing scarf, holding papers and a warm mug beside a small robot companion, watching the sunrise">
<path fill="#060d18" d="M600 520V372C560 364 540 380 500 386C455 393 420 385 372 397C320 405 262 392 214 400C186 404 178 418 168 434C150 448 142 470 112 488C92 498 70 508 40 520Z"/>
<g class="grass" fill="none" stroke="#060d18" stroke-width="2.4" stroke-linecap="round"><path d="M486 388q-3-20-13-29M492 387q1-27 9-38M498 387q7-17 19-22M548 376q-5-22-15-30M555 375q4-29 15-39M216 401q-7-15-17-19M224 399q-1-22 4-31"/></g>
<g aria-hidden="true"><path fill="#fbf6ea" d="M172 428v-22q0-8 8-8h18q8 0 8 8v22q0 6-6 6h-22q-6 0-6-6z"/><circle cx="190" cy="392" r="15" fill="#fbf6ea"/><rect x="180" y="384" width="20" height="15" rx="7" fill="#0b1525"/><circle cx="186" cy="391.5" r="2" fill="#fbf6ea"/><circle cx="194" cy="391.5" r="2" fill="#fbf6ea"/><path d="M190 377v-6" stroke="#fbf6ea" stroke-width="2.4" stroke-linecap="round"/><circle cx="190" cy="369" r="2.6" fill="#f0c470"/><ellipse cx="181" cy="436" rx="7" ry="3.4" fill="#fbf6ea"/><ellipse cx="199" cy="436" rx="7" ry="3.4" fill="#fbf6ea"/></g>
<path fill="#0a1525" d="M418 396q-6-60 28-68q36-4 38 38l2 26q-34 10-68 4zM436 332q8-22 28-4" /><path fill="none" stroke="#1d3049" stroke-width="3" d="M426 362q26 10 54-2"/>
<path fill="#0b1728" d="M374 398C352 372 314 328 292 304C280 292 262 298 256 312C248 336 240 362 236 386L262 391C268 368 278 345 287 334C301 352 322 380 336 400Z"/>
<g class="breathe"><path fill="#0a1423" d="M322 254C348 246 370 262 378 290C390 328 393 366 400 398C372 408 338 408 310 400C318 374 316 352 306 330C295 312 295 290 301 271C305 261 312 257 322 254Z"/>
<path fill="none" stroke="#1b2d46" stroke-width="2.5" d="M356 278q20 46 20 112M318 352q22 14 50 8"/>
<path fill="#0a1423" d="M302 232h25l6 30h-33z"/>
<path fill="#0b1525" d="M318 178C340 180 350 198 346 218C343 234 334 246 320 250L302 252C292 254 280 252 278 244C277 240 281 238 279 236C274 234 276 231 278 229C275 226 267 227 265 222C268 216 274 212 276 205C277 188 296 176 318 178Z"/>
<path fill="#050a13" d="M272 207C270 182 292 169 317 171C343 172 358 190 355 215C354 228 350 238 341 246C345 230 338 222 330 214C317 204 300 204 292 189C287 199 280 205 272 207Z"/><circle cx="356" cy="196" r="17" fill="#050a13"/>
<path fill="none" stroke="#050a13" stroke-width="2.2" stroke-linecap="round"><animate attributeName="d" dur="3.6s" repeatCount="indefinite" values="M364 188q22-8 40 2M368 204q20 0 32 14M356 182q16-18 36-14M344 238q20 6 30 18;M364 188q22 2 42-6M368 204q22 8 38 6M356 182q18-10 40-18M344 238q24 0 36 8;M364 188q22-8 40 2M368 204q20 0 32 14M356 182q16-18 36-14M344 238q20 6 30 18"/></path>
<path fill="#3590ae"><animate attributeName="d" dur="4.2s" repeatCount="indefinite" values="M314 246C284 228 240 222 196 226C158 230 126 224 106 212C122 232 140 246 170 252C212 262 272 264 314 260Z;M314 246C282 236 238 228 194 234C156 240 124 232 108 220C124 240 142 252 172 256C214 262 274 262 314 260Z;M314 246C284 228 240 222 196 226C158 230 126 224 106 212C122 232 140 246 170 252C212 262 272 264 314 260Z"/></path>
<path fill="#2f6478"><animate attributeName="d" dur="5s" repeatCount="indefinite" values="M312 262C288 254 256 250 224 254C196 258 172 254 152 244C166 262 186 272 214 276C250 281 292 276 312 270Z;M312 262C286 258 254 256 224 260C196 264 172 258 154 250C168 266 188 274 216 278C252 281 292 278 312 270Z;M312 262C288 254 256 250 224 254C196 258 172 254 152 244C166 262 186 272 214 276C250 281 292 276 312 270Z"/></path>
<path fill="#2f6478" d="M299 248q18-9 33 4q5 11-6 18q-17 5-30-5z"/>
<g class="neck" fill="none" stroke="#dfe7ee"><path stroke-width="5" d="M308 262q12-20 34-8"/><rect x="298" y="258" width="17" height="24" rx="8" fill="#dfe7ee" stroke="none"/></g>
<g class="ears"><path fill="none" stroke="#dfe7ee" stroke-width="6.5" stroke-linecap="round" d="M292 196C296 164 330 160 346 190"/><rect x="306" y="198" width="24" height="34" rx="11" fill="#dfe7ee"/><rect x="312" y="205" width="12" height="21" rx="6" fill="#0b1525"/></g>
<path fill="#132338" d="M332 270C352 282 354 308 338 327C322 343 295 338 271 323C261 317 257 306 262 297L275 291C285 302 300 310 313 308C309 293 312 276 332 270Z"/>
<path fill="#fbf6ea" d="M284 286l62-8 5 46-62 8z"/><path fill="none" stroke="#d9d2bd" stroke-width="2" d="M290 298l52-6M291 310l52-6"/></g>
<path fill="#0a1220" d="M362 401C340 378 298 336 274 310C260 296 240 302 232 318C222 340 212 366 207 388L236 395C244 372 254 351 263 341C279 357 300 386 317 402ZM207 383L239 391C241 399 238 403 232 403H187C183 394 192 387 207 383Z"/>
<path fill="#fbf6ea" d="M242 275h30v27q-2 9-15 9t-15-9z"/><path fill="none" stroke="#fbf6ea" stroke-width="3.5" d="M242 281q-13 1-9 12q3 7 11 4"/><ellipse cx="266" cy="300" rx="11" ry="7" fill="#132338"/>
<g class="steam" fill="none" stroke="#fbf6ea" stroke-width="2.4" stroke-linecap="round"><path d="M251 266q-10-13 0-25t0-24"/><path d="M263 268q10-12 0-24t2-22"/></g></svg>`;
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
        <div dangerouslySetInnerHTML={{ __html: GIRL_SVG }} />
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
