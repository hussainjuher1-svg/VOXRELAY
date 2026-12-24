import { useEffect, useRef, useState } from 'react';
import './public-stages.css';

interface PledgeItem {
  label: string;
  note: string;
}

const PLEDGES: readonly PledgeItem[] = [
  { label: 'recordings', note: 'Live audio stays strictly local' },
  { label: 'transcripts', note: 'Never captured or stored' },
  { label: 'call hosting', note: 'Your platforms stay yours' },
  { label: 'job handouts', note: 'Preparation, not a marketplace' },
  { label: 'AI replacing you', note: 'Judgment remains human' },
];


/* Single-word roll in the headline ("Our promise to the room."). */
const PLEDGE_WORDS = ['room.', 'desk.', 'call.', 'booth.'] as const;

export function PromisePledgeStage() {
  const sectionRef = useRef<HTMLElement>(null);
  const rowSvgRefs = useRef<Array<SVGSVGElement | null>>([]);
  const rowPathRefs = useRef<Array<SVGPathElement | null>>([]);
  const [inView, setInView] = useState(false);
  const [wordIdx, setWordIdx] = useState(0);
  const [prevWordIdx, setPrevWordIdx] = useState<number | null>(null);
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setInView(true);
      },
      { threshold: 0.05 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  const draw = () => {
    rowPathRefs.current.forEach((path) => {
      if (!path) return;
      /* Upward arch, matching the reference arc(): Q control point 1.5×h above the baseline. */
      path.setAttribute('d', 'M 20 48 Q 280 3 540 48');
    });
  };

  useEffect(() => {
    draw();
    // Re-measure after webfonts arrive so textPath centering stays exact.
    if (document.fonts?.ready) {
      document.fonts.ready.then(draw).catch(() => undefined);
    }
  }, []);

  // Single-word roll in the headline, on the same cadence as the hero.
  useEffect(() => {
    if (!inView || reduced) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setWordIdx((curr) => {
        setPrevWordIdx(curr);
        return (curr + 1) % PLEDGE_WORDS.length;
      });
    }, 2800);
    return () => window.clearInterval(id);
  }, [inView, reduced]);

  return (
    <section
      ref={sectionRef}
      id="promise"
      className={`vr-pledge${inView ? ' is-inview' : ''}`}
      data-mood="clay"
      aria-labelledby="vr-pledge-heading"
    >
      <div className="vr-pledge__inner">
        <p className="vr-pledge__eyebrow">Our commitment</p>
        <h2 id="vr-pledge-heading" className="vr-pledge__title">
          Our promise <em>to the{' '}
            <span className="vr-pledge__slot">
              <span className="vr-sr-only">room.</span>
              <span className="vr-pledge__slot-track" aria-hidden="true">
                {PLEDGE_WORDS.map((word, idx) => (
                  <span
                    key={word}
                    className={`vr-pledge__slot-item${idx === wordIdx ? ' is-current' : idx === prevWordIdx ? ' is-exit' : ''}`}
                  >
                    {word}
                  </span>
                ))}
              </span>
            </span>
          </em>
        </h2>
        <p className="vr-pledge__lead">
          Built without the parts interpreters never asked for.
        </p>

        <div className="vr-pledge__stage">
          <ul className="vr-pledge__list" aria-label="What VoxRelay promises not to do">
            {PLEDGES.map((item, idx) => (
              <li
                key={item.label}
                className="vr-pledge__item"
                style={{ '--pi': idx } as React.CSSProperties}
              >
                <svg
                  ref={(el) => { rowSvgRefs.current[idx] = el; }}
                  className="vr-pledge__row"
                  viewBox="0 0 560 96"
                  aria-hidden="true"
                >
                  <path
                    ref={(el) => { rowPathRefs.current[idx] = el; }}
                    id={`vr-pledge-arc-${idx}`}
                    fill="none"
                  />
                  <text className="vr-pledge__row-text">
                    <textPath
                      href={`#vr-pledge-arc-${idx}`}
                      startOffset="50%"
                      textAnchor="middle"
                    >
                      <tspan className="vr-pledge__no">NO</tspan>
                      <tspan dx="28">{item.label}</tspan>
                    </textPath>
                  </text>
                </svg>
                <span className="vr-pledge__note" aria-hidden="true">{item.note}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
