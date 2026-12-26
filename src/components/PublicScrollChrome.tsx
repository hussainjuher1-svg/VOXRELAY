import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Lightweight, GPU-composited scroll chrome shared by `/` and every inner
 * public route:
 *  - Hairline 2px top progress beam driven via `scaleX(...)` transform
 *  - `data-vr-scrolled="true"` attribute on <html> for glass navbar elevation
 *  - `data-vr-nav-tone="dark"` when the floating navbar sits above a dark
 *    section (`.twilight-hero`, `.final`, `footer`, `.editorial-footer`) so
 *    the pill shifts to frosted dark glass with high-contrast ivory links.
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
        '.vox-landing-redesign .twilight-hero, .vox-landing-redesign .final, .vox-landing-redesign footer, .public-shell .editorial-footer',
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
    window.addEventListener('load', onScroll);

    // The hero mounts through a React portal after the landing body HTML
    // lands, so the first update() above can run before `.twilight-hero`
    // exists and miss the dark tone at page load. Watch for the hero and
    // re-evaluate as soon as it appears (bounded watch; scroll/load cover
    // every later state).
    let observer: MutationObserver | null = null;
    let observerTimer = 0;
    if (!document.querySelector('.twilight-hero') && document.body) {
      observer = new MutationObserver(() => {
        if (document.querySelector('.twilight-hero')) {
          observer?.disconnect();
          observer = null;
          window.clearTimeout(observerTimer);
          update();
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
      observerTimer = window.setTimeout(() => {
        observer?.disconnect();
        observer = null;
      }, 5000);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.clearTimeout(observerTimer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('load', onScroll);
      root.removeAttribute('data-vr-scrolled');
      root.removeAttribute('data-vr-nav-tone');
    };
  }, [pathname]);

  return <div ref={barRef} className="vr-scroll-progress" aria-hidden="true" />;
}
