import { useEffect, useRef } from 'react';

/**
 * Lightweight, GPU-composited scroll chrome shared by `/` and every inner
 * public route:
 *  - Hairline 2px top progress beam driven via `scaleX(...)` transform
 *  - `data-vr-scrolled="true"` attribute on <html> for glass navbar elevation
 *
 * Strictly presentational (`aria-hidden`), zero layout reads inside writes,
 * and disabled gracefully when the user prefers reduced motion.
 */
export function PublicScrollChrome() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    const root = document.documentElement;
    const reduce =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const update = () => {
      rafId = 0;
      const y = window.scrollY || 0;
      if (y > 40) {
        root.setAttribute('data-vr-scrolled', 'true');
      } else {
        root.removeAttribute('data-vr-scrolled');
      }
      if (bar && !reduce) {
        const doc = document.documentElement;
        const max = Math.max(1, doc.scrollHeight - window.innerHeight);
        const progress = Math.min(1, Math.max(0, y / max));
        bar.style.transform = `scaleX(${progress.toFixed(4)})`;
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      root.removeAttribute('data-vr-scrolled');
    };
  }, []);

  return <div ref={barRef} className="vr-scroll-progress" aria-hidden="true" />;
}
