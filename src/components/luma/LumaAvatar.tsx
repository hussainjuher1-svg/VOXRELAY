import { useEffect, useId, useRef, useState } from 'react';

export type LumaMood = 'idle' | 'listening' | 'thinking' | 'happy';

/* Shared pointer target for the 60fps spring loop (one listener for all avatars). */
const pointerTarget = { x: 0, y: 0 };
let pointerListening = false;

function ensurePointerListener() {
  if (pointerListening || typeof window === 'undefined') return;
  pointerListening = true;
  window.addEventListener(
    'mousemove',
    (e) => {
      pointerTarget.x = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      pointerTarget.y = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
    },
    { passive: true },
  );
}

/** Site-wide "Pause motion" (voxrelay:motion-pause) OR prefers-reduced-motion. */
function useMotionOff() {
  const [motionPaused, setMotionPaused] = useState(false);
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const onMotionEvent = (event: Event) => {
      setMotionPaused((event as CustomEvent<{ paused: boolean }>).detail?.paused ?? false);
    };
    window.addEventListener('voxrelay:motion-pause', onMotionEvent);
    return () => window.removeEventListener('voxrelay:motion-pause', onMotionEvent);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return motionPaused || reduced;
}

/**
 * Luma — Version 1 · Porcelain Desk Spirit.
 * React port of the reference `buildLumaSvg(mood, size)`: sculpted warm
 * alabaster porcelain head, terracotta acoustic ear fins, obsidian visor,
 * floating collar, periodic blinking (`vrlumaBlink`), gentle hover float
 * (`vrlumaFloatSlow`) and a passive mousemove + rAF spring loop (0.12 lerp)
 * driving 3D head tilt and eye translation. Tracking pauses under the
 * site-wide Pause motion setting or prefers-reduced-motion.
 */
export function LumaAvatar({
  mood = 'idle',
  size = 38,
  track = true,
  float = true,
  className = '',
}: {
  mood?: LumaMood;
  size?: number;
  track?: boolean;
  float?: boolean;
  className?: string;
}) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const rigRef = useRef<HTMLSpanElement>(null);
  const eyesRef = useRef<SVGGElement>(null);
  const motionOff = useMotionOff();
  const motionOffRef = useRef(motionOff);
  const visibleRef = useRef(true);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const porcelainId = `vrluma-porcelain-${uid}`;
  const visorId = `vrluma-visor-${uid}`;

  useEffect(() => {
    motionOffRef.current = motionOff;
  }, [motionOff]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        visibleRef.current = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!track) return;
    ensurePointerListener();
    let raf = 0;
    let curX = 0;
    let curY = 0;
    let cleared = true;
    const tick = () => {
      const rig = rigRef.current;
      const eyes = eyesRef.current;
      if (!motionOffRef.current && visibleRef.current) {
        curX += (pointerTarget.x - curX) * 0.12;
        curY += (pointerTarget.y - curY) * 0.12;
        if (rig) {
          rig.style.transform = `rotateY(${(curX * 15).toFixed(2)}deg) rotateX(${(-curY * 12).toFixed(2)}deg)`;
        }
        eyes?.setAttribute('transform', `translate(${(curX * 9).toFixed(2)} ${(curY * 6).toFixed(2)})`);
        cleared = false;
      } else if (!cleared) {
        if (rig) rig.style.transform = '';
        eyes?.removeAttribute('transform');
        cleared = true;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [track]);

  const isHappy = mood === 'happy';
  const isThink = mood === 'thinking';
  const isListen = mood === 'listening';

  return (
    <span
      ref={wrapRef}
      className={`vrluma-stage${float ? ' vrluma-stage--float' : ''}${motionOff ? ' is-paused' : ''} ${className}`}
      data-mood={mood}
      style={{ width: size, height: size, perspective: '720px' }}
      aria-hidden="true"
    >
      {isListen ? <span className="vrluma-ring" /> : null}
      {size >= 120 ? <span className="vrluma-shadow" /> : null}
      <span className="vrluma-float">
        <span ref={rigRef} className="vrluma-rig">
          <svg width={size} height={size} viewBox="0 0 220 220" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id={porcelainId} x1="30" y1="20" x2="180" y2="195" gradientUnits="userSpaceOnUse">
                <stop stopColor="#FFFFFF" />
                <stop offset="0.55" stopColor="#F6F1E7" />
                <stop offset="1" stopColor="#E5DDD0" />
              </linearGradient>
              <linearGradient id={visorId} x1="55" y1="68" x2="165" y2="145" gradientUnits="userSpaceOnUse">
                <stop stopColor="#252320" />
                <stop offset="1" stopColor="#11100F" />
              </linearGradient>
            </defs>
            <rect x="26" y="88" width="18" height="36" rx="9" fill="#B85438" />
            <rect x="176" y="88" width="18" height="36" rx="9" fill="#B85438" />
            <rect x="38" y="42" width="144" height="128" rx="56" fill={`url(#${porcelainId})`} stroke="rgba(21,20,19,0.09)" strokeWidth="2" />
            <path d="M74 54 C96 48, 124 48, 146 54" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" opacity="0.9" />
            <rect x="54" y="68" width="112" height="74" rx="32" fill={`url(#${visorId})`} />
            <g ref={eyesRef} className="vrluma-tracked-eyes">
              <g className="vrluma-blink">
                {isHappy ? (
                  <>
                    <path d="M74 102 Q83 90 92 102" stroke="#F7C86A" strokeWidth="4.5" strokeLinecap="round" fill="none" />
                    <path d="M128 102 Q137 90 146 102" stroke="#F7C86A" strokeWidth="4.5" strokeLinecap="round" fill="none" />
                  </>
                ) : (
                  <>
                    <ellipse cx="83" cy="100" rx={isListen ? 8.5 : 7.5} ry={isThink ? 6 : 10.5} fill="#FFF6E4" />
                    <ellipse cx="137" cy="100" rx={isListen ? 8.5 : 7.5} ry={isThink ? 9.5 : 10.5} fill="#FFF6E4" />
                  </>
                )}
              </g>
              {isHappy ? (
                <path d="M100 119 Q110 128 120 119" stroke="#FF8E72" strokeWidth="3" strokeLinecap="round" fill="none" />
              ) : isListen ? (
                <rect x="103" y="117" width="14" height="6" rx="3" fill="#FF8E72" />
              ) : (
                <path d="M104 120 Q110 123 116 120" stroke="rgba(255,246,228,0.68)" strokeWidth="2.4" strokeLinecap="round" fill="none" />
              )}
              <circle cx="70" cy="114" r="5" fill="#FF8E72" opacity={isHappy ? 0.55 : 0.18} />
              <circle cx="150" cy="114" r="5" fill="#FF8E72" opacity={isHappy ? 0.55 : 0.18} />
            </g>
            <rect x="88" y="176" width="44" height="10" rx="5" fill="#D9CFC0" />
          </svg>
        </span>
      </span>
    </span>
  );
}
