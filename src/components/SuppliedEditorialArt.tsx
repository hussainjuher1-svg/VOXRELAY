import { useEffect, useId, useRef, useState, type PointerEvent, type RefObject } from 'react';
import './supplied-editorial-art.css';

/** Decorative motion runs only while the artwork is on screen and the document is visible. */
function useArtworkVisibility() {
  const root = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = root.current;
    if (!svg) return;
    let visible = typeof IntersectionObserver === 'undefined';
    const sync = () => { svg.dataset.artActive = String(visible && !document.hidden); };
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      sync();
    }, { rootMargin: '80px' });
    observer?.observe(svg);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => { observer?.disconnect(); document.removeEventListener('visibilitychange', sync); };
  }, []);
  return root;
}

function useArtIds(prefix: string) {
  return `${prefix}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

/** Layers follow the pointer at different depths, easing back to rest when it leaves. */
function useArtParallax(root: RefObject<SVGSVGElement | null>) {
  const frame = useRef(0);
  const target = useRef({ x: 0, y: 0 });
  const current = useRef({ x: 0, y: 0 });
  const reduce = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => () => { if (frame.current) cancelAnimationFrame(frame.current); }, []);
  const step = () => {
    const svg = root.current;
    if (!svg) return;
    current.current.x += (target.current.x - current.current.x) * .16;
    current.current.y += (target.current.y - current.current.y) * .16;
    svg.style.setProperty('--art-x', current.current.x.toFixed(4));
    svg.style.setProperty('--art-y', current.current.y.toFixed(4));
    if (Math.abs(target.current.x - current.current.x) > .002 || Math.abs(target.current.y - current.current.y) > .002) frame.current = requestAnimationFrame(step);
    else frame.current = 0;
  };
  const queue = () => { if (!frame.current && typeof requestAnimationFrame === 'function') frame.current = requestAnimationFrame(step); };
  const onPointerMove = (event: PointerEvent<Element>) => {
    const svg = root.current;
    if (!svg || event.pointerType !== 'mouse' || reduce()) return;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    target.current.x = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - .5) * 2));
    target.current.y = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - .5) * 2));
    queue();
  };
  const reset = () => { target.current.x = 0; target.current.y = 0; queue(); };
  return { onPointerMove, reset };
}

/** User-provided boundary study, adapted as decorative motion rather than a security test. */
export function BoundaryStudy({ label }: { label: string }) {
  const root = useArtworkVisibility();
  const id = useArtIds('boundary');
  const [ripple, setRipple] = useState(0);
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== 'mouse' || !root.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - .5;
    const y = (event.clientY - rect.top) / rect.height - .5;
    root.current.style.setProperty('--boundary-x', `${x * 8}px`);
    root.current.style.setProperty('--boundary-y', `${y * 6}px`);
    root.current.style.setProperty('--art-x', String(x * 2));
    root.current.style.setProperty('--art-y', String(y * 2));
  }
  function reset() {
    root.current?.style.removeProperty('--boundary-x');
    root.current?.style.removeProperty('--boundary-y');
    root.current?.style.setProperty('--art-x', '0');
    root.current?.style.setProperty('--art-y', '0');
  }
  return (
    <button className="supplied-boundary-button" type="button" aria-label={label} onPointerMove={move} onPointerLeave={reset} onClick={() => setRipple(value => value + 1)}>
      <svg ref={root} className="supplied-ink supplied-boundary" data-art-active="false" viewBox="0 0 360 250" fill="none" aria-hidden="true" focusable="false">
        <defs>
          <filter id={id} x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.038" numOctaves="2" result="noise" /><feDisplacementMap in="SourceGraphic" in2="noise" scale="1.25" xChannelSelector="R" yChannelSelector="G" /></filter>
          <radialGradient id={`${id}-glow`}><stop offset="0%" stopColor="#C9744E" stopOpacity=".28" /><stop offset="100%" stopColor="#C9744E" stopOpacity="0" /></radialGradient>
        </defs>
        <g filter={`url(#${id})`}>
          <circle cx="176" cy="126" r="68" fill={`url(#${id}-glow)`} />
          <ellipse cx="176" cy="126" rx="76" ry="52" transform="rotate(-16 176 126)" stroke="#23211E" strokeWidth="1.2" strokeDasharray="5 7" opacity=".28" />
          <circle className="supplied-boundary__wave" cx="176" cy="126" r="38" stroke="#C9744E" strokeWidth="1.8" />
          <circle className="supplied-boundary__wave supplied-boundary__wave--second" cx="176" cy="126" r="38" stroke="#8CA8BE" strokeWidth="1.4" />
          {ripple > 0 && <circle key={ripple} className="supplied-boundary__tap" cx="176" cy="126" r="34" stroke="#C9744E" strokeWidth="2.4" />}
          <g className="supplied-boundary__core"><path d="M153 108 C162 100, 185 99, 193 109 C200 118, 198 141, 188 148 C178 155, 155 154, 149 143 C143 132, 145 114, 153 108 Z" fill="#C9744E" /><path d="M161 124 Q172 119 183 125" stroke="#F7EFE2" strokeWidth="1.6" strokeLinecap="round" opacity=".65" /></g>
          <g className="supplied-boundary__arc supplied-boundary__arc--a"><path d="M44 192 C76 116, 138 60, 236 44" /><path d="M154 88 C188 81, 214 107, 203 135 C192 160, 152 158, 146 130" /></g>
          <g className="supplied-boundary__arc supplied-boundary__arc--b"><path d="M76 196 C164 186, 236 130, 302 48" /></g>
          <g className="supplied-boundary__signal supplied-boundary__signal--a"><circle cx="278" cy="72" r="3.4" fill="#A85334" /><path d="M270 76 L262 80" stroke="#A85334" strokeWidth="1.6" strokeLinecap="round" /></g>
          <g className="supplied-boundary__signal supplied-boundary__signal--b"><circle cx="106" cy="168" r="3" fill="#8CA8BE" /></g>
          <circle className="supplied-boundary__guardian" r="6" fill="#8CA8BE" />
          <circle className="supplied-boundary__tracer" r="3.2" fill="#C9744E" />
        </g>
      </svg>
    </button>
  );
}

/** The user's speech-bubble exchange, used on the organization introduction. */
export function DialogueStudy() {
  const root = useArtworkVisibility();
  const ink = useArtParallax(root);
  const id = useArtIds('dialogue');
  return (
    <svg ref={root} className="supplied-ink supplied-dialogue" data-art-active="false" viewBox="0 0 420 260" fill="none" aria-hidden="true" focusable="false" onPointerMove={ink.onPointerMove} onPointerLeave={ink.reset}>
      <defs><filter id={id} x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" result="noise" /><feDisplacementMap in="SourceGraphic" in2="noise" scale="1.2" xChannelSelector="R" yChannelSelector="G" /></filter></defs>
      <g filter={`url(#${id})`}>
        <g className="supplied-dialogue__accents"><path className="supplied-dialogue__accent-line" pathLength="1" d="M192 60 Q204 54 214 58" stroke="#C46B48" strokeWidth="2" strokeLinecap="round" /><path className="supplied-dialogue__accent-line" pathLength="1" d="M194 69 Q204 64 212 67" stroke="#C46B48" strokeWidth="2" strokeLinecap="round" /><circle cx="204" cy="56" r="2.2" fill="#C46B48" /><circle cx="202" cy="66" r="2.2" fill="#C46B48" /></g>
        <g className="supplied-dialogue__left">
          <path d="M172 132 C142 132, 120 148, 120 170 C120 191, 140 206, 170 206 C178 206, 186 205, 193 203 L210 212 L203 197 C216 190, 224 179, 224 166 C224 146, 202 132, 172 132 Z" fill="#C87A56" />
          <path d="M46 252 C68 232, 82 214, 88 194 C91 182, 88 164, 93 152 C97 144, 102 146, 101 156 C99 168, 98 176, 104 176 C108 160, 114 142, 121 136 C126 132, 130 137, 124 150 C118 162, 114 174, 120 176 C130 172, 144 170, 152 175 C156 178, 154 185, 142 186 C132 186, 126 188, 128 193 C134 195, 148 190, 156 195 C160 199, 156 206, 142 208 C128 210, 122 215, 128 220 C138 224, 146 221, 148 226 C149 231, 138 235, 124 234 C112 234, 102 242, 92 254" stroke="#23211E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g className="supplied-dialogue__right">
          <path d="M266 116 C234 116, 210 133, 210 156 C210 169, 218 180, 231 187 L223 203 L242 193 C249 195, 257 196, 266 196 C298 196, 322 179, 322 156 C322 133, 298 116, 266 116 Z" fill="#3D5941" />
          <path className="supplied-dialogue__lines" d="M236 142 H262 M274 142 H292 M228 156 H276 M244 170 H288" stroke="#F3E6D3" strokeWidth="1.2" strokeLinecap="round" opacity=".35" />
          <path d="M366 42 C336 52, 306 60, 282 64 C264 67, 246 76, 236 86 C231 91, 235 95, 246 90 C258 85, 270 80, 276 84 C262 92, 246 100, 236 106 C230 110, 235 115, 248 110 C264 103, 280 96, 286 102 C282 114, 276 128, 280 140 C283 148, 291 146, 294 134 C297 120, 304 112, 312 112 C326 112, 344 104, 376 100" stroke="#23211E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    </svg>
  );
}

/** Realistic fine-art editorial handoff illustration (replaces cartoon vector mittens). */
export function HandoffStudy() {
  const frameRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    let visible = typeof IntersectionObserver === 'undefined';
    const sync = () => setActive(visible && !document.hidden);
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      sync();
    }, { rootMargin: '80px' });
    observer?.observe(el);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const el = frameRef.current;
    if (!el || event.pointerType !== 'mouse') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
    const y = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));
    el.style.setProperty('--handoff-x', `${(x * 6).toFixed(2)}px`);
    el.style.setProperty('--handoff-y', `${(y * 5).toFixed(2)}px`);
    el.style.setProperty('--handoff-ry', `${(x * 1.4).toFixed(2)}deg`);
    el.style.setProperty('--handoff-rx', `${(y * -1.1).toFixed(2)}deg`);
  };

  const handlePointerLeave = () => {
    const el = frameRef.current;
    if (!el) return;
    el.style.setProperty('--handoff-x', '0px');
    el.style.setProperty('--handoff-y', '0px');
    el.style.setProperty('--handoff-ry', '0deg');
    el.style.setProperty('--handoff-rx', '0deg');
  };

  return (
    <div
      ref={frameRef}
      className="supplied-ink supplied-handoff supplied-handoff--fine-art"
      data-art-active={String(active)}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-hidden="true"
    >
      <img
        className="supplied-handoff__plate"
        src="/images/editorial-ink/handoff-study.webp"
        alt=""
        loading="lazy"
        decoding="async"
      />
    </div>
  );
}
