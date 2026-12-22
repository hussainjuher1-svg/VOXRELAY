import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import './voxrelay-opening.css';

interface TermCard {
  term: string;
  gloss: string;
  lang: string;
  tag: string;
  tone: 'card' | 'blush' | 'mist' | 'paper';
  x: string;
  y: string;
  r: string;
  delay: string;
}

const TERM_CARDS: readonly TermCard[] = [
  {
    term: 'consentimiento informado',
    gloss: 'informed consent',
    lang: 'ES',
    tag: 'Medical',
    tone: 'card',
    x: '-18vw',
    y: '-18vh',
    r: '-7deg',
    delay: '0s',
  },
  {
    term: 'sin perjuicio',
    gloss: 'without prejudice',
    lang: 'ES',
    tag: 'Legal',
    tone: 'blush',
    x: '19vw',
    y: '-16vh',
    r: '6deg',
    delay: '-1.3s',
  },
  {
    term: 'অবহিত সম্মতি',
    gloss: 'informed consent',
    lang: 'BN',
    tag: 'Intake',
    tone: 'mist',
    x: '-17vw',
    y: '8vh',
    r: '4.5deg',
    delay: '-2.6s',
  },
  {
    term: 'রক্তচাপ',
    gloss: 'blood pressure',
    lang: 'BN',
    tag: 'Cardiology',
    tone: 'paper',
    x: '17vw',
    y: '10vh',
    r: '-5.5deg',
    delay: '-3.8s',
  },
];

const CYCLE_MS = 10_000;
const MANUAL_PAUSE_MS = 4_000;

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/** Compute normalized settling progress (0 = noisy pre-session, 1 = calm ready). */
function cycleProgress(elapsedMs: number): number {
  const t = ((elapsedMs % CYCLE_MS) + CYCLE_MS) % CYCLE_MS;
  if (t < 4_000) return smoothstep(t / 4_000);
  if (t < 7_500) return 1;
  if (t < 9_000) return 1 - smoothstep((t - 7_500) / 1_500);
  return 0;
}

function formatCountdown(progress: number): string {
  if (progress >= 0.94) return 'You’re on.';
  const remainingSec = Math.max(0, Math.round((1 - progress) * 300));
  const m = Math.floor(remainingSec / 60);
  const s = String(remainingSec % 60).padStart(2, '0');
  return `${m}:${s} until you unmute`;
}

export function VoxRelayOpening() {
  const [osReduced, setOsReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [userPaused, setUserPaused] = useState(false);
  const [progress, setProgress] = useState<number>(() => (osReduced ? 1 : 0));
  const [inView, setInView] = useState(true);

  const stageRef = useRef<HTMLElement>(null);
  const pausedUntilRef = useRef<number>(0);
  const elapsedRef = useRef<number>(0);
  const lastFrameRef = useRef<number | null>(null);

  const motionDisabled = osReduced || userPaused;

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const onChange = (event: MediaQueryListEvent) => {
      setOsReduced(event.matches);
      if (event.matches) {
        setProgress(1);
      }
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const node = stageRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.05 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (motionDisabled || !inView) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (document.hidden) {
        lastFrameRef.current = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const delta = Math.min(100, now - lastFrameRef.current);
      lastFrameRef.current = now;

      if (now >= pausedUntilRef.current) {
        elapsedRef.current = (elapsedRef.current + delta) % CYCLE_MS;
        setProgress(cycleProgress(elapsedRef.current));
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      lastFrameRef.current = null;
    };
  }, [motionDisabled, inView]);

  const handleScrub = useCallback((value: number) => {
    const next = Math.max(0, Math.min(1, value));
    pausedUntilRef.current = performance.now() + MANUAL_PAUSE_MS;
    elapsedRef.current = next * 4_000;
    setProgress(next);
  }, []);

  const handleTogglePreset = useCallback(() => {
    const target = progress < 0.6 ? 1 : 0;
    pausedUntilRef.current = performance.now() + MANUAL_PAUSE_MS;
    elapsedRef.current = target === 1 ? 5_000 : 0;
    setProgress(target);
  }, [progress]);

  const handleToggleMotion = useCallback(() => {
    setUserPaused((prev) => {
      const next = !prev;
      if (next && progress < 0.6) {
        setProgress(1);
      }
      return next;
    });
  }, [progress]);

  const isCalm = progress >= 0.58;
  const countdownText = formatCountdown(progress);

  const stageStyle = useMemo(
    () => ({ '--p': progress.toFixed(4), '--pct': `${Math.round(progress * 100)}%` }) as CSSProperties,
    [progress]
  );

  const chaosWords = ['Too', 'many', 'words', 'at', 'once.'];
  const calmWords = ['Ready', 'before', 'the', 'first', 'word.'];

  return (
    <section
      ref={stageRef}
      className={`vro-section${isCalm ? ' vro-calm' : ''}${motionDisabled ? ' vro-still' : ''}`}
      style={stageStyle}
      aria-label="Five minutes before you unmute — interactive preparation preview"
    >
      <div className="vro-shell">
        <div className="vro-stage" role="group" aria-label="Preparation settling transition">
          <div className="vro-photo" aria-hidden="true" />
          <div className="vro-veil" aria-hidden="true" />
          <div className="vro-grain" aria-hidden="true" />

          <div className="vro-hud-top">
            <span className="vro-status-pill">
              <span className="vro-dot" aria-hidden="true" />
              <span className="vro-timer">{countdownText}</span>
            </span>

            <div className="vro-hud-actions">
              <button
                type="button"
                className="vro-chip-btn"
                onClick={handleTogglePreset}
              >
                {isCalm ? 'Replay arrival' : 'Settle now'}
              </button>
              <button
                type="button"
                id="mo"
                className="vro-chip-btn vro-chip-btn--ghost"
                aria-pressed={userPaused}
                onClick={handleToggleMotion}
                disabled={osReduced}
                title={osReduced ? 'Reduced motion enabled in system preferences' : 'Pause or resume ambient motion'}
              >
                {osReduced ? 'Reduced motion' : userPaused ? 'Motion paused' : 'Pause motion'}
              </button>
            </div>
          </div>

          <div className="vro-center">
            <h2 className="vro-headline">
              <span className="vro-line vro-line--chaos" aria-hidden={isCalm}>
                {chaosWords.map((word, idx) => (
                  <span
                    key={`c-${word}`}
                    className="vro-w"
                    style={{ '--i': idx } as CSSProperties}
                  >
                    {word}
                  </span>
                ))}
              </span>
              <span className="vro-line vro-line--calm" aria-hidden={!isCalm}>
                {calmWords.map((word, idx) => (
                  <span
                    key={`r-${word}`}
                    className={`vro-w${word === 'first' ? ' vro-em' : ''}`}
                    style={{ '--i': idx } as CSSProperties}
                  >
                    {word}
                  </span>
                ))}
              </span>
            </h2>

            <p className="vro-sub">
              {isCalm
                ? 'Glossaries, briefing notes, and a quiet microphone check — all settled in one place before anyone speaks.'
                : 'Drag the timeline or watch five hurried minutes clear into a calm, sunlit desk before your session begins.'}
            </p>
          </div>

          <div className="vro-dock" aria-label="Sample bilingual terminology cards">
            {TERM_CARDS.map((card, idx) => (
              <div
                key={card.term}
                className={`vro-card vro-card--${card.tone}`}
                style={
                  {
                    '--x': card.x,
                    '--y': card.y,
                    '--r': card.r,
                    '--delay': card.delay,
                    '--ci': idx,
                  } as CSSProperties
                }
              >
                <div className="vro-card__meta">
                  <span className="vro-card__lang">{card.lang}</span>
                  <span className="vro-card__tag">{card.tag}</span>
                </div>
                <strong className="vro-card__term">{card.term}</strong>
                <span className="vro-card__gloss">{card.gloss}</span>
              </div>
            ))}
          </div>

          <div className="vro-controls">
            <div className="vro-eq-pill" aria-hidden="true">
              <span className="vro-eq">
                <i />
                <i />
                <i />
                <i />
                <i />
              </span>
              <span className="vro-eq-label">{isCalm ? 'Mic clear · local only' : 'Preparing room…'}</span>
            </div>

            <label className="vro-scrubber" htmlFor="r">
              <span className="vro-scrubber__edge">5:00</span>
              <input
                id="r"
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(progress * 100)}
                aria-label="Scrub preparation transition from five minutes before to ready"
                onChange={(e) => handleScrub(Number(e.target.value) / 100)}
              />
              <span className="vro-scrubber__edge">Live</span>
            </label>
          </div>
        </div>
      </div>
    </section>
  );
}
