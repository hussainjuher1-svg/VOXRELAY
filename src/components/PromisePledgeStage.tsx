import { useEffect, useRef, useState, type CSSProperties } from 'react';
import './public-stages.css';

interface PledgeMood {
  id: 'daylight' | 'graphite' | 'clay' | 'ocean' | 'forest';
  label: string;
  swatch: string;
}

const MOODS: readonly PledgeMood[] = [
  { id: 'daylight', label: 'Daylight', swatch: '#f0dfd2' },
  { id: 'graphite', label: 'Graphite', swatch: '#14171a' },
  { id: 'clay', label: 'Clay', swatch: '#9c4e2e' },
  { id: 'ocean', label: 'Fjord', swatch: '#2b698c' },
  { id: 'forest', label: 'Spruce', swatch: '#0f4c45' },
];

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

export function PromisePledgeStage() {
  const sectionRef = useRef<HTMLElement>(null);
  const [mood, setMood] = useState<PledgeMood['id']>('ocean');
  const [inView, setInView] = useState(false);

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
      { threshold: 0.14 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="promise"
      className={`vr-pledge${inView ? ' is-inview' : ''}`}
      data-mood={mood}
      aria-labelledby="vr-pledge-heading"
    >
      <div className="vr-pledge__aurora" aria-hidden="true" />
      <div className="vr-pledge__inner">
        <p className="vr-pledge__eyebrow">Our commitment</p>
        <h2 id="vr-pledge-heading" className="vr-pledge__title">
          Our promise <em>to the room.</em>
        </h2>
        <p className="vr-pledge__lead">
          Built without the parts interpreters never asked for.
        </p>

        <ul className="vr-pledge__list" aria-label="What VoxRelay promises not to do">
          {PLEDGES.map((item, idx) => (
            <li
              key={item.label}
              className="vr-pledge__item"
              style={{ '--pi': idx } as CSSProperties}
            >
              <strong className="vr-pledge__no">NO</strong>
              <span className="vr-pledge__text">{item.label}</span>
              <span className="vr-pledge__note" aria-hidden="true">{item.note}</span>
            </li>
          ))}
        </ul>

        <div className="vr-pledge__dock-wrap">
          <div className="vr-pledge__dock" role="group" aria-label="Adjust atmosphere">
            {MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`vr-pledge__mood${mood === m.id ? ' is-active' : ''}`}
                aria-pressed={mood === m.id}
                onClick={() => setMood(m.id)}
              >
                <span
                  className="vr-pledge__swatch"
                  style={{ backgroundColor: m.swatch }}
                  aria-hidden="true"
                />
                <span>{m.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
