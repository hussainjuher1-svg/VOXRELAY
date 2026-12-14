import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';

type MotionArtworkProps = {
  src: string;
  layers: string;
  paths: readonly [string, string];
  svgClassName?: string;
  lazy?: boolean;
  color?: string;
  inkOnTop?: boolean;
};

/** Pause offscreen/hidden work, and only step the small SVG ink filter while visible. */
function useInkLifecycle() {
  const root = useRef<HTMLSpanElement>(null);
  const noise = useRef<SVGFETurbulenceElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let visible = typeof IntersectionObserver === 'undefined';
    let timer: ReturnType<typeof setInterval> | undefined;
    let seed = 1;
    const sync = () => {
      if (timer !== undefined) clearInterval(timer);
      timer = undefined;
      const active = visible && !document.hidden && !preference?.matches;
      element.dataset.motionActive = String(active);
      if (active) {
        timer = setInterval(() => {
          seed = seed % 5 + 1;
          noise.current?.setAttribute('seed', String(seed));
        }, 240);
      } else {
        noise.current?.setAttribute('seed', '1');
      }
    };
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      sync();
    }, { rootMargin: '100px' });
    observer?.observe(element);
    preference?.addEventListener?.('change', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      observer?.disconnect();
      preference?.removeEventListener?.('change', sync);
      document.removeEventListener('visibilitychange', sync);
      if (timer !== undefined) clearInterval(timer);
    };
  }, []);
  return { root, noise };
}

/** The original remains visible until all planes load, and is the reduced-motion fallback. */
export function EditorialMotionArtwork({ src, layers, paths, svgClassName, lazy = false, color = '#a95039', inkOnTop = true }: MotionArtworkProps) {
  const { root, noise } = useInkLifecycle();
  const filterId = `editorial-ink-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [loaded, setLoaded] = useState(0);
  const [failed, setFailed] = useState(false);

  return (
    <span ref={root} className={`motion-art${inkOnTop ? ' motion-art--ink-on-top' : ''}`} data-motion-ready={loaded === 3 && !failed} data-motion-active="true">
      <img className="motion-art__original" src={src} alt="" width="1200" height="896" loading={lazy ? 'lazy' : 'eager'} />
      {(['center', 'outer-a', 'outer-b'] as const).map(part => (
        <img key={part} className={`motion-art__layer motion-art__${part}`} src={`/images/editorial-motion/${layers}/${part}.webp`}
          alt="" width="1200" height="896" loading={lazy ? 'lazy' : 'eager'} onLoad={() => setLoaded(count => count + 1)} onError={() => setFailed(true)} />
      ))}
      <svg className={`motion-art__svg${svgClassName ? ` ${svgClassName}` : ''}`} viewBox="0 0 1200 896" fill="none" focusable="false" aria-hidden="true" style={{ color }}>
        <defs>
          <filter id={filterId} x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence ref={noise} type="turbulence" baseFrequency="0.02" numOctaves="1" seed="1" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.4" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
        <g className="motion-art__strokes" filter={`url(#${filterId})`}>
          {paths.map(path => <path key={path} d={path} />)}
        </g>
        {paths.map((path, index) => (
          <circle key={path} className={`motion-art__dot motion-art__dot--${index + 1}`} cx="0" cy="0" r="5"
            style={{ offsetPath: `path('${path}')` } as CSSProperties} />
        ))}
      </svg>
    </span>
  );
}
