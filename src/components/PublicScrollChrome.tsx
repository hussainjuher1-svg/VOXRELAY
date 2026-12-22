import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Lightweight, GPU-composited scroll chrome shared by `/` and every inner
 * public route:
 *  - Hairline 2px top progress beam driven via `scaleX(...)` transform
 *  - `data-vr-scrolled="true"` attribute on <html> for glass navbar elevation
 *  - `data-vr-nav-tone="dark"` when the floating navbar sits above a dark
 *    horizon section (`.final`, `footer`, `.editorial-footer`) so the pill
 *    shifts cleanly to smoked glass with high-contrast ivory links.
 *
 * Strictly presentational (`aria-hidden`), zero layout reads inside writes,
 * and disabled gracefully when the user prefers reduced motion.
 */
export function PublicScrollChrome() {
  const barRef = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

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

      const darkBands = document.querySelectorAll<HTMLElement>(
        '.vox-landing-redesign .final, .vox-landing-redesign footer, .public-shell .editorial-footer',
      );
      // Switch to smoked glass as soon as the dark horizon enters behind the floating pill
      // (top ~14px + height ~56px + subtle cushion) so a bright white bar never cuts across dusk sky.
      const navTriggerY = 82;
      const navTopY = 24;
      let overDark = false;
      for (const band of darkBands) {
        const rect = band.getBoundingClientRect();
        if (rect.top <= navTriggerY && rect.bottom >= navTopY) {
          overDark = true;
          break;
        }
      }
      if (overDark) {
        root.setAttribute('data-vr-nav-tone', 'dark');
      } else {
        root.removeAttribute('data-vr-nav-tone');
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
      root.removeAttribute('data-vr-nav-tone');
    };
  }, [pathname]);

  return <div ref={barRef} className="vr-scroll-progress" aria-hidden="true" />;
}
