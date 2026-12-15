import { useEffect, useRef } from 'react';

/** Reveal only offscreen content; without JS, IntersectionObserver or motion, content stays visible. */
export function useEditorialReveals() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = root.current;
    const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const targets = Array.from(element.querySelectorAll<HTMLElement>('.editorial-reveal'));
    const revealed = new WeakSet<Element>();
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        revealed.add(entry.target);
        entry.target.classList.remove('editorial-reveal--pending');
        observer.unobserve(entry.target);
      }
    }), { threshold: 0.08 });
    const sync = () => {
      if (preference?.matches) {
        targets.forEach(target => { revealed.add(target); target.classList.remove('editorial-reveal--pending'); observer.unobserve(target); });
      } else {
        targets.forEach(target => {
          if (!revealed.has(target) && target.getBoundingClientRect().top > window.innerHeight) {
            target.classList.add('editorial-reveal--pending');
            observer.observe(target);
          }
        });
      }
    };
    sync();
    preference?.addEventListener?.('change', sync);
    return () => { observer.disconnect(); preference?.removeEventListener?.('change', sync); targets.forEach(target => target.classList.remove('editorial-reveal--pending')); };
  }, []);
  return root;
}
