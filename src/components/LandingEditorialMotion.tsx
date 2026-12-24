import { useLayoutEffect, type RefObject } from 'react';
import './editorial-spotlight.css';

const SHOWCASE_WORDS = ['calm', 'clear', 'quiet', 'ready'] as const;


export function LandingEditorialMotion({ rootRef }: { rootRef: RefObject<HTMLDivElement | null> }) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const cleanups: Array<() => void> = [];
    const mq = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;

    // ------------------------------------------------------------------
    // 03 / INSIDE THE WORKSPACE (#showcase) — Calm Soft-Blur Drift + Sheen
    // ------------------------------------------------------------------
    const showcase = root.querySelector<HTMLElement>('#showcase');
    if (showcase) {
      const wsEyebrow = showcase.querySelector<HTMLElement>('.mono.c');
      const wsHeading = showcase.querySelector<HTMLHeadingElement>('h2.c');
      const origEyebrowHtml = wsEyebrow?.innerHTML ?? '';
      const origHeadingHtml = wsHeading?.innerHTML ?? '';

      let reduced = Boolean(mq?.matches);
      let inView = typeof IntersectionObserver === 'undefined';
      let wordIdx = 0;
      let prevIdx = -1;
      let timer: number | undefined;

      if (wsEyebrow && !showcase.dataset.vrWsEnhanced) {
        wsEyebrow.classList.add('vr-ws-eyebrow');
        const leftRule = document.createElement('span');
        leftRule.className = 'vr-ws-eyebrow__rule';
        leftRule.setAttribute('aria-hidden', 'true');
        const textNode = document.createElement('span');
        textNode.textContent = wsEyebrow.textContent?.trim() ?? '03 / Inside the workspace';
        const rightRule = document.createElement('span');
        rightRule.className = 'vr-ws-eyebrow__rule vr-ws-eyebrow__rule--right';
        rightRule.setAttribute('aria-hidden', 'true');
        wsEyebrow.innerHTML = '';
        wsEyebrow.appendChild(leftRule);
        wsEyebrow.appendChild(textNode);
        wsEyebrow.appendChild(rightRule);
      }

      let wsWordEls: HTMLSpanElement[] = [];
      if (wsHeading && !showcase.dataset.vrWsEnhanced) {
        const sr = document.createElement('span');
        sr.className = 'vr-sr-only';
        sr.textContent = 'Everything before the call, in one calm place.';

        const visual = document.createElement('span');
        visual.className = 'vr-ws-title-visual';
        visual.setAttribute('aria-hidden', 'true');

        const line1 = document.createElement('span');
        line1.className = 'vr-ws-line';
        line1.textContent = 'Everything before the call,';

        const line2 = document.createElement('span');
        line2.className = 'vr-ws-line vr-ws-line--accent';

        const prefix = document.createElement('span');
        prefix.className = 'vr-ws-sheen';
        prefix.textContent = 'in one ';

        const slot = document.createElement('span');
        slot.className = 'vr-ws-slot';
        const track = document.createElement('span');
        track.className = 'vr-ws-slot__track';

        wsWordEls = SHOWCASE_WORDS.map((word, idx) => {
          const span = document.createElement('span');
          span.className = `vr-ws-slot__word${idx === 0 ? ' is-current' : ''}`;
          span.textContent = word;
          track.appendChild(span);
          return span;
        });
        slot.appendChild(track);

        const suffix = document.createElement('span');
        suffix.className = 'vr-ws-sheen';
        suffix.textContent = ' place.';

        line2.appendChild(prefix);
        line2.appendChild(slot);
        line2.appendChild(suffix);

        visual.appendChild(line1);
        visual.appendChild(line2);
        wsHeading.innerHTML = '';
        wsHeading.appendChild(sr);
        wsHeading.appendChild(visual);
      }

      showcase.dataset.vrWsEnhanced = 'true';

      const applyWsWord = (nextIdx: number) => {
        prevIdx = wordIdx;
        wordIdx = nextIdx;
        wsWordEls.forEach((el, idx) => {
          el.classList.remove('is-current', 'is-exit');
          if (idx === nextIdx) {
            if (!reduced) void el.offsetWidth;
            el.classList.add('is-current');
          } else if (idx === prevIdx && prevIdx !== nextIdx && !reduced) {
            el.classList.add('is-exit');
          }
        });
      };

      const syncClasses = () => {
        showcase.classList.toggle('is-inview', inView);
        showcase.classList.toggle('is-reduced', reduced);
      };

      const stopTimer = () => {
        if (timer !== undefined) {
          window.clearInterval(timer);
          timer = undefined;
        }
      };

      const startTimer = () => {
        stopTimer();
        if (reduced || !inView || document.hidden) return;
        timer = window.setInterval(() => {
          if (document.hidden || reduced) return;
          applyWsWord((wordIdx + 1) % SHOWCASE_WORDS.length);
        }, 3500);
      };

      // Gently nudge the calm word whenever the user switches workspace tab
      const tabInputs = Array.from(
        showcase.querySelectorAll<HTMLInputElement>('input[name="workspace-feature"]'),
      );
      const tabCleanups = tabInputs.map((input, idx) => {
        const onChange = () => {
          if (!reduced && input.checked) {
            applyWsWord(idx % SHOWCASE_WORDS.length);
            startTimer();
          }
        };
        input.addEventListener('change', onChange);
        return () => input.removeEventListener('change', onChange);
      });

      syncClasses();

      const observer = typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              inView = entry.isIntersecting;
              syncClasses();
              if (inView && !reduced) startTimer();
              else stopTimer();
            },
            { threshold: 0.2 },
          )
        : null;
      observer?.observe(showcase);

      const onVis = () => {
        if (document.hidden) stopTimer();
        else startTimer();
      };
      const onMotion = (e: MediaQueryListEvent) => {
        reduced = e.matches;
        syncClasses();
        if (reduced) {
          stopTimer();
          applyWsWord(0);
        } else {
          startTimer();
        }
      };
      document.addEventListener('visibilitychange', onVis);
      mq?.addEventListener?.('change', onMotion);
      startTimer();

      cleanups.push(() => {
        stopTimer();
        observer?.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        mq?.removeEventListener?.('change', onMotion);
        tabCleanups.forEach((fn) => fn());
        showcase.classList.remove('is-inview', 'is-reduced');
        delete showcase.dataset.vrWsEnhanced;
        if (wsEyebrow) {
          wsEyebrow.classList.remove('vr-ws-eyebrow');
          wsEyebrow.innerHTML = origEyebrowHtml;
        }
        if (wsHeading) wsHeading.innerHTML = origHeadingHtml;
      });
    }

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [rootRef]);

  return null;
}
