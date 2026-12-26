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

/** Pause offscreen/hidden work, boil the ink while visible, and let the planes follow the pointer. */
function useInkLifecycle() {
  const root = useRef<HTMLSpanElement>(null);
  const noise = useRef<SVGFETurbulenceElement>(null);
  const boil = useRef<SVGFETurbulenceElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let visible = typeof IntersectionObserver === 'undefined';
    let timer: ReturnType<typeof setInterval> | undefined;
    let seed = 1;
    let frame = 0;
    let targetX = 0, targetY = 0, currentX = 0, currentY = 0;
    let scrollFrame = 0;
    const measureScroll = () => {
      scrollFrame = 0;
      if (!visible || preference?.matches || document.hidden) { element.style.setProperty('--art-scroll', '0'); return; }
      const rect = element.getBoundingClientRect();
      const viewport = window.innerHeight || 1;
      if (rect.bottom < -120 || rect.top > viewport + 120) return;
      const progress = (rect.top + rect.height / 2 - viewport / 2) / (viewport / 2 + rect.height / 2);
      element.style.setProperty('--art-scroll', Math.max(-1, Math.min(1, progress)).toFixed(4));
    };
    const onScroll = () => { if (!scrollFrame && typeof requestAnimationFrame === 'function') scrollFrame = requestAnimationFrame(measureScroll); };
    const resetDrift = () => {
      targetX = 0; targetY = 0; currentX = 0; currentY = 0;
      element.style.setProperty('--ink-x', '0');
      element.style.setProperty('--ink-y', '0');
    };
    const step = () => {
      frame = 0;
      currentX += (targetX - currentX) * .18;
      currentY += (targetY - currentY) * .18;
      element.style.setProperty('--ink-x', currentX.toFixed(4));
      element.style.setProperty('--ink-y', currentY.toFixed(4));
      if (Math.abs(targetX - currentX) > .002 || Math.abs(targetY - currentY) > .002) frame = requestAnimationFrame(step);
    };
    const queue = () => { if (!frame && typeof requestAnimationFrame === 'function') frame = requestAnimationFrame(step); };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || preference?.matches || !visible || document.hidden) return;
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const reachX = Math.max(rect.width * .8, 260);
      const reachY = Math.max(rect.height * .8, 220);
      targetX = Math.max(-1, Math.min(1, (event.clientX - (rect.left + rect.width / 2)) / reachX));
      targetY = Math.max(-1, Math.min(1, (event.clientY - (rect.top + rect.height / 2)) / reachY));
      queue();
    };
    const onLeave = () => { targetX = 0; targetY = 0; queue(); };
    const sync = () => {
      if (timer !== undefined) clearInterval(timer);
      timer = undefined;
      const active = visible && !document.hidden && !preference?.matches;
      element.dataset.motionActive = String(active);
      if (active) {
        timer = setInterval(() => {
          seed = seed % 5 + 1;
          noise.current?.setAttribute('seed', String(seed));
          boil.current?.setAttribute('seed', String(seed));
        }, 240);
      } else {
        noise.current?.setAttribute('seed', '1');
        boil.current?.setAttribute('seed', '1');
        resetDrift();
        element.style.setProperty('--art-scroll', '0');
      }
      if (active) measureScroll();
    };
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      sync();
    }, { rootMargin: '100px' });
    observer?.observe(element);
    preference?.addEventListener?.('change', sync);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    sync();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      observer?.disconnect();
      preference?.removeEventListener?.('change', sync);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pointermove', onPointer);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      if (frame) cancelAnimationFrame(frame);
      if (timer !== undefined) clearInterval(timer);
    };
  }, []);
  return { root, noise, boil };
}

/** The original remains visible until all planes load, and is the reduced-motion fallback. */
export function EditorialMotionArtwork({ src, layers, paths, svgClassName, lazy = false, color = '#a95039', inkOnTop = true }: MotionArtworkProps) {
  const { root, noise, boil } = useInkLifecycle();
  const idBase = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const filterId = `editorial-ink-${idBase}`;
  const boilId = `editorial-boil-${idBase}`;
  const [loaded, setLoaded] = useState(0);
  const [failed, setFailed] = useState(false);

  return (
    <span ref={root} className={`motion-art${inkOnTop ? ' motion-art--ink-on-top' : ''}`} data-motion-kind={layers} data-motion-ready={loaded === 3 && !failed} data-motion-active="true">
      <img className="motion-art__original" src={src} alt="" width="1200" height="896" loading={lazy ? 'lazy' : 'eager'} decoding="async" />
      {(['center', 'outer-a', 'outer-b'] as const).map(part => (
        <img key={part} className={`motion-art__layer motion-art__${part}`} src={`/images/editorial-motion/${layers}/${part}.webp`}
          alt="" width="1200" height="896" loading={lazy ? 'lazy' : 'eager'} decoding="async" onLoad={() => setLoaded(count => count + 1)} onError={() => setFailed(true)}
          style={part === 'center' ? { filter: `url(#${boilId})` } : undefined} />
      ))}
      <svg className={`motion-art__svg${svgClassName ? ` ${svgClassName}` : ''}`} viewBox="0 0 1200 896" fill="none" focusable="false" aria-hidden="true" style={{ color }}>
        <defs>
          <filter id={filterId} x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence ref={noise} type="turbulence" baseFrequency="0.02" numOctaves="1" seed="1" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.4" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id={boilId} x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence ref={boil} type="fractalNoise" baseFrequency="0.014" numOctaves="1" seed="1" result="boil" />
            <feDisplacementMap in="SourceGraphic" in2="boil" scale="1.8" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
        <g className="motion-art__strokes" filter={`url(#${filterId})`}>
          {paths.map(path => <path key={path} d={path} pathLength={1} />)}
        </g>
        {paths.map((path, index) => (
          <circle key={path} className={`motion-art__dot motion-art__dot--${index + 1}`} cx="0" cy="0" r="5"
            style={{ offsetPath: `path('${path}')` } as CSSProperties} />
        ))}
      </svg>
    </span>
  );
}
