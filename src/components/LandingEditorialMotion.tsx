import { useLayoutEffect, type RefObject } from 'react';
import './editorial-spotlight.css';

const ORG_BEATS = [
  { word: 'coordinate', label: 'Coordinate teams' },
  { word: 'protect', label: 'Confidentiality rules' },
  { word: 'brief', label: 'De-identified briefings' },
  { word: 'align', label: 'Availability at a glance' },
] as const;

const ORG_PHRASES = [
  { text: 'Set confidentiality rules', beat: 1 },
  { text: 'share briefings without identifiers', beat: 2 },
  { text: 'see availability at a glance', beat: 3 },
] as const;

const SHOWCASE_WORDS = ['calm', 'clear', 'quiet', 'ready'] as const;

const SVG_NS = 'http://www.w3.org/2000/svg';
const LEFT_ARCH_D = 'M18 140V74a46 46 0 0 1 92 0v66';
const RIGHT_ARCH_D = 'M90 140V90a46 46 0 0 1 92 0v50';

function restartSvgGroup(el: Element | null) {
  if (!el) return;
  const parent = el.parentNode;
  if (!parent) return;
  const clone = el.cloneNode(true);
  parent.replaceChild(clone, el);
}

export function LandingEditorialMotion({ rootRef }: { rootRef: RefObject<HTMLDivElement | null> }) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const cleanups: Array<() => void> = [];
    const mq = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;

    // ------------------------------------------------------------------
    // 02 / FOR ORGANIZATIONS (#organizations) — Unified Storytelling Pass
    // ------------------------------------------------------------------
    const orgCard = root.querySelector<HTMLElement>('#organizations');
    if (orgCard) {
      const eyebrow = orgCard.querySelector<HTMLElement>('.mono');
      const heading = orgCard.querySelector<HTMLHeadingElement>('h2');
      const prose = orgCard.querySelector<HTMLParagraphElement>('.sp');
      const cta = orgCard.querySelector<HTMLAnchorElement>('.ob');
      const inkGroup = orgCard.querySelector<SVGGElement>('.dd2-ink');
      const dot = orgCard.querySelector<SVGCircleElement>('.dd2-dot');

      let reduced = Boolean(mq?.matches);
      let inView = typeof IntersectionObserver === 'undefined';
      let paused = false;
      let beatIdx = 0;
      let prevBeatIdx = -1;
      let timer: number | undefined;

      // Save originals for clean unmount restoration
      const origHeadingHtml = heading?.innerHTML ?? '';
      const origProseHtml = prose?.innerHTML ?? '';
      const eyebrowParent = eyebrow?.parentElement ?? null;
      const origEyebrowHtml = eyebrow?.innerHTML ?? '';

      // 1) Eyebrow row with live terracotta dot + subtle interactive beat ticks
      let tickButtons: HTMLButtonElement[] = [];
      let eyebrowWrap: HTMLDivElement | null = null;
      if (eyebrow && eyebrowParent && !orgCard.dataset.vrOrgEnhanced) {
        eyebrowWrap = document.createElement('div');
        eyebrowWrap.className = 'vr-org-eyebrow';
        eyebrowParent.insertBefore(eyebrowWrap, eyebrow);
        eyebrowWrap.appendChild(eyebrow);

        const dotEl = document.createElement('span');
        dotEl.className = 'vr-org-eyebrow__dot';
        dotEl.setAttribute('aria-hidden', 'true');
        eyebrow.insertBefore(dotEl, eyebrow.firstChild);

        const ticks = document.createElement('div');
        ticks.className = 'vr-org-ticks';
        ticks.setAttribute('role', 'group');
        ticks.setAttribute('aria-label', 'Organization highlights');

        tickButtons = ORG_BEATS.map((beat, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `vr-org-tick${idx === 0 ? ' is-active' : ''}`;
          btn.dataset.orgTick = String(idx);
          btn.setAttribute('aria-label', beat.label);
          btn.setAttribute('aria-pressed', idx === 0 ? 'true' : 'false');
          ticks.appendChild(btn);
          return btn;
        });
        eyebrowWrap.appendChild(ticks);
      }

      // 2) Headline vertical verb switcher with canonical SR text
      let wordEls: HTMLSpanElement[] = [];
      if (heading && !orgCard.dataset.vrOrgEnhanced) {
        const sr = document.createElement('span');
        sr.className = 'vr-sr-only';
        sr.textContent = 'For teams that coordinate interpreters.';

        const visual = document.createElement('span');
        visual.className = 'vr-org-title-visual';
        visual.setAttribute('aria-hidden', 'true');

        const line1 = document.createElement('span');
        line1.className = 'vr-org-title-line';
        line1.appendChild(document.createTextNode('For teams that '));

        const slot = document.createElement('span');
        slot.className = 'vr-org-slot';
        const track = document.createElement('span');
        track.className = 'vr-org-slot__track';

        wordEls = ORG_BEATS.map((beat, idx) => {
          const span = document.createElement('span');
          span.className = `vr-org-slot__word${idx === 0 ? ' is-current' : ''}`;
          span.textContent = beat.word;
          track.appendChild(span);
          return span;
        });

        slot.appendChild(track);
        line1.appendChild(slot);

        const line2 = document.createElement('span');
        line2.className = 'vr-org-title-line vr-org-title-line--sub';
        line2.textContent = 'interpreters.';

        visual.appendChild(line1);
        visual.appendChild(line2);
        heading.innerHTML = '';
        heading.appendChild(sr);
        heading.appendChild(visual);
      }

      // 3) Prose synchronized phrase highlights (click/hover jumps to that beat)
      let phraseEls: HTMLElement[] = [];
      if (prose && !orgCard.dataset.vrOrgEnhanced) {
        let html = origProseHtml;
        for (const p of ORG_PHRASES) {
          if (html.includes(p.text)) {
            html = html.replace(
              p.text,
              `<span class="vr-org-phrase" data-org-phrase="${p.beat}">${p.text}</span>`,
            );
          }
        }
        prose.innerHTML = html;
        phraseEls = Array.from(prose.querySelectorAll<HTMLElement>('.vr-org-phrase'));
      }

      // 4) Interlocking arches SVG choreography (ripples + terracotta relay tracers)
      let motionGroup: SVGGElement | null = null;
      if (inkGroup && dot && !orgCard.querySelector('.vr-org-motion')) {
        motionGroup = document.createElementNS(SVG_NS, 'g');
        motionGroup.setAttribute('class', 'vr-org-motion');
        motionGroup.setAttribute('aria-hidden', 'true');

        const leftTrace = document.createElementNS(SVG_NS, 'path');
        leftTrace.setAttribute('class', 'vr-org-trace vr-org-trace--left');
        leftTrace.setAttribute('pathLength', '1');
        leftTrace.setAttribute('d', LEFT_ARCH_D);

        const rightTrace = document.createElementNS(SVG_NS, 'path');
        rightTrace.setAttribute('class', 'vr-org-trace vr-org-trace--right');
        rightTrace.setAttribute('pathLength', '1');
        rightTrace.setAttribute('d', RIGHT_ARCH_D);

        const innerRipple = document.createElementNS(SVG_NS, 'circle');
        innerRipple.setAttribute('class', 'vr-org-ripple vr-org-ripple--inner');
        innerRipple.setAttribute('cx', '100');
        innerRipple.setAttribute('cy', '54');
        innerRipple.setAttribute('r', '15');

        const outerRipple = document.createElementNS(SVG_NS, 'circle');
        outerRipple.setAttribute('class', 'vr-org-ripple vr-org-ripple--outer');
        outerRipple.setAttribute('cx', '100');
        outerRipple.setAttribute('cy', '54');
        outerRipple.setAttribute('r', '15');

        motionGroup.appendChild(leftTrace);
        motionGroup.appendChild(rightTrace);
        motionGroup.appendChild(innerRipple);
        motionGroup.appendChild(outerRipple);
        // Insert beneath the solid terracotta pivot circle so dot stays crisp on top
        inkGroup.insertBefore(motionGroup, dot);
      }

      orgCard.dataset.vrOrgEnhanced = 'true';

      const applyBeat = (nextIdx: number, replaySvg: boolean) => {
        prevBeatIdx = beatIdx;
        beatIdx = nextIdx;
        orgCard.dataset.orgBeat = String(nextIdx);

        wordEls.forEach((el, idx) => {
          el.classList.remove('is-current', 'is-exit');
          if (idx === nextIdx) {
            // Force reflow only when actively transitioning so the underline/slot replays cleanly
            if (replaySvg && !reduced) void el.offsetWidth;
            el.classList.add('is-current');
          } else if (idx === prevBeatIdx && prevBeatIdx !== nextIdx && !reduced) {
            el.classList.add('is-exit');
          }
        });

        phraseEls.forEach((el) => {
          const target = Number(el.dataset.orgPhrase);
          el.classList.toggle('is-active', target === nextIdx);
        });

        tickButtons.forEach((btn, idx) => {
          const active = idx === nextIdx;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        if (replaySvg && !reduced) {
          const currentMotion = orgCard.querySelector('.vr-org-motion');
          restartSvgGroup(currentMotion);
          if (dot) {
            dot.classList.remove('is-pulsing');
            // Restart pulse cleanly on beat change
            void dot.getBoundingClientRect();
            dot.classList.add('is-pulsing');
          }
        }
      };

      const syncClasses = () => {
        orgCard.classList.toggle('is-inview', inView);
        orgCard.classList.toggle('is-reduced', reduced);
      };

      const stopTimer = () => {
        if (timer !== undefined) {
          window.clearInterval(timer);
          timer = undefined;
        }
      };

      const startTimer = () => {
        stopTimer();
        if (reduced || !inView || paused || document.hidden) return;
        timer = window.setInterval(() => {
          if (document.hidden || paused || reduced) return;
          applyBeat((beatIdx + 1) % ORG_BEATS.length, true);
        }, 3400);
      };

      // Initial state
      orgCard.dataset.orgBeat = '0';
      syncClasses();

      // Interactive tick buttons & prose phrases
      const tickCleanups: Array<() => void> = [];
      tickButtons.forEach((btn, idx) => {
        const onClick = () => {
          applyBeat(idx, true);
          startTimer();
        };
        btn.addEventListener('click', onClick);
        tickCleanups.push(() => btn.removeEventListener('click', onClick));
      });

      phraseEls.forEach((el) => {
        const beat = Number(el.dataset.orgPhrase);
        const onEnter = () => {
          paused = true;
          stopTimer();
          applyBeat(beat, true);
        };
        const onLeave = () => {
          paused = false;
          startTimer();
        };
        el.addEventListener('mouseenter', onEnter);
        el.addEventListener('mouseleave', onLeave);
        el.addEventListener('click', onEnter);
        tickCleanups.push(() => {
          el.removeEventListener('mouseenter', onEnter);
          el.removeEventListener('mouseleave', onLeave);
          el.removeEventListener('click', onEnter);
        });
      });

      const onCardEnter = () => { paused = true; stopTimer(); };
      const onCardLeave = () => { paused = false; startTimer(); };
      if (heading) {
        heading.addEventListener('mouseenter', onCardEnter);
        heading.addEventListener('mouseleave', onCardLeave);
      }

      const onCtaEnter = () => orgCard.classList.add('is-cta-hover');
      const onCtaLeave = () => orgCard.classList.remove('is-cta-hover');
      if (cta) {
        cta.addEventListener('mouseenter', onCtaEnter);
        cta.addEventListener('mouseleave', onCtaLeave);
        cta.addEventListener('focus', onCtaEnter);
        cta.addEventListener('blur', onCtaLeave);
      }

      const observer = typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              inView = entry.isIntersecting;
              syncClasses();
              if (inView && !reduced) {
                startTimer();
              } else {
                stopTimer();
              }
            },
            { threshold: 0.25 },
          )
        : null;
      observer?.observe(orgCard);

      const onVis = () => {
        if (document.hidden) stopTimer();
        else startTimer();
      };
      const onMotion = (e: MediaQueryListEvent) => {
        reduced = e.matches;
        syncClasses();
        if (reduced) {
          stopTimer();
          applyBeat(0, false);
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
        tickCleanups.forEach((fn) => fn());
        heading?.removeEventListener('mouseenter', onCardEnter);
        heading?.removeEventListener('mouseleave', onCardLeave);
        if (cta) {
          cta.removeEventListener('mouseenter', onCtaEnter);
          cta.removeEventListener('mouseleave', onCtaLeave);
          cta.removeEventListener('focus', onCtaEnter);
          cta.removeEventListener('blur', onCtaLeave);
        }
        orgCard.classList.remove('is-inview', 'is-reduced', 'is-cta-hover');
        delete orgCard.dataset.orgBeat;
        delete orgCard.dataset.vrOrgEnhanced;
        orgCard.querySelector('.vr-org-motion')?.remove();
        dot?.classList.remove('is-pulsing');
        if (eyebrow && eyebrowWrap && eyebrowParent) {
          eyebrow.innerHTML = origEyebrowHtml;
          eyebrowParent.insertBefore(eyebrow, eyebrowWrap);
          eyebrowWrap.remove();
        }
        if (heading) heading.innerHTML = origHeadingHtml;
        if (prose) prose.innerHTML = origProseHtml;
      });
    }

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
