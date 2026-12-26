import { useCallback, useEffect, useState } from 'react';

/**
 * Consumes the site-wide Pause motion signal (`voxrelay:motion-pause`, dispatched
 * by the landing navbar toggle in Public.tsx) plus the OS reduced-motion setting.
 * Motion stays paused when either source asks for it. `togglePaused` re-dispatches
 * the same event so every listener on the page stays in sync.
 */
export function useMotionPaused() {
  const [toggled, setToggled] = useState(false);
  const [reduced, setReduced] = useState<boolean>(
    () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const onMq = () => setReduced(!!mq?.matches);
    onMq();
    mq?.addEventListener?.('change', onMq);
    const onEvent = (event: Event) => {
      setToggled(!!(event as CustomEvent<{ paused?: boolean }>).detail?.paused);
    };
    window.addEventListener('voxrelay:motion-pause', onEvent);
    return () => {
      mq?.removeEventListener?.('change', onMq);
      window.removeEventListener('voxrelay:motion-pause', onEvent);
    };
  }, []);

  const paused = toggled || reduced;

  const togglePaused = useCallback(() => {
    const next = !toggled;
    setToggled(next);
    window.dispatchEvent(new CustomEvent('voxrelay:motion-pause', { detail: { paused: next } }));
  }, [toggled]);

  return { paused, togglePaused };
}

/** Smooth scrolling only when motion is welcome; instant otherwise. */
export function motionScrollBehavior(paused: boolean): ScrollBehavior {
  return paused ? 'auto' : 'smooth';
}
