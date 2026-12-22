import { useRef, useState } from 'react';
import './editorial-stories.css';

type StoryArt = 'steps' | 'triad' | 'matrix' | 'horizon' | 'sky' | 'compass';

interface EditorialStory {
  id: string;
  art: StoryArt;
  title: string;
  meta: string;
  href: string;
  badge: string;
  halo: string;
}

const STORIES: readonly EditorialStory[] = [
  {
    id: 'unmute',
    art: 'steps',
    title: 'Five minutes before you unmute',
    meta: 'Guide · Preparation',
    href: '/how-it-works',
    badge: '4 min',
    halo: 'rgba(199, 109, 75, 0.14)',
  },
  {
    id: 'desk',
    art: 'triad',
    title: 'Glossaries, briefings, and local checks',
    meta: 'Interpreters · Desk view',
    href: '/interpreters',
    badge: '3 min',
    halo: 'rgba(168, 74, 42, 0.11)',
  },
  {
    id: 'boundaries',
    art: 'matrix',
    title: 'Built for prep, never call hosting',
    meta: 'Privacy · Boundaries',
    href: '/privacy',
    badge: 'Charter',
    halo: 'rgba(120, 108, 88, 0.13)',
  },
  {
    id: 'unrecorded',
    art: 'horizon',
    title: 'Why nothing is ever recorded',
    meta: 'Architecture · Local-first',
    href: '/privacy',
    badge: '2 min',
    halo: 'rgba(184, 137, 42, 0.16)',
  },
  {
    id: 'scripts',
    art: 'sky',
    title: 'Working across scripts & time zones',
    meta: 'Organizations · Multi-script',
    href: '/organizations',
    badge: '5 min',
    halo: 'rgba(43, 105, 140, 0.14)',
  },
  {
    id: 'human',
    art: 'compass',
    title: 'Human judgment, quiet assistance',
    meta: 'FAQ · Philosophy',
    href: '/faq',
    badge: 'Notes',
    halo: 'rgba(130, 96, 68, 0.14)',
  },
];

function StoryArtwork({ art }: { art: StoryArt }) {
  if (art === 'steps') {
    return (
      <div className="es-art es-art--clay" aria-hidden="true">
        <span className="es-art__title es-art__title--ink">
          Calm prep
          <br />
          in steps
        </span>
        <svg className="es-svg es-svg--steps" viewBox="0 0 180 120" fill="none">
          <path
            d="M36 122V92H72V66H108V42H144V22H184V122Z"
            fill="#faf8f3"
          />
          <path
            d="M22 106C28 84 44 74 58 76C68 58 84 52 96 54C106 36 124 28 136 30C146 14 162 10 176 12"
            stroke="#141413"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M36 122V92H72V66H108V42H144V22H184"
            stroke="#141413"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }
  if (art === 'triad') {
    return (
      <div className="es-art es-art--celadon" aria-hidden="true">
        <div className="es-triad">
          <span className="es-mini-card">
            <i className="es-mini-dot es-mini-dot--brass" />
            <b>Terms</b>
          </span>
          <span className="es-mini-card es-mini-card--mid">
            <i className="es-mini-dot es-mini-dot--spruce" />
            <b>Briefs</b>
          </span>
          <span className="es-mini-card">
            <i className="es-mini-dot es-mini-dot--fjord" />
            <b>Audio</b>
          </span>
        </div>
      </div>
    );
  }
  if (art === 'matrix') {
    return (
      <div className="es-art es-art--linen" aria-hidden="true">
        <span className="es-art__kicker">Architecture &amp; Boundaries</span>
        <div className="es-matrix">
          <span style={{ background: '#141413', color: '#faf9f5' }}>ES</span>
          <span style={{ background: '#1b262e', color: '#ecd089' }}>BN</span>
          <span style={{ background: '#9e472d', color: '#fff9f2' }}>AR</span>
          <span style={{ background: '#2b698c', color: '#ffffff' }}>HI</span>
          <span style={{ background: '#e3dfd5', color: '#141413' }}>✓</span>
          <span style={{ background: '#e3dfd5', color: '#141413' }}>.ics</span>
          <span style={{ background: '#e3dfd5', color: '#141413' }}>Mic</span>
          <span style={{ background: '#e3dfd5', color: '#141413' }}>∅</span>
        </div>
      </div>
    );
  }
  if (art === 'horizon') {
    return (
      <div className="es-art es-art--horizon" aria-hidden="true">
        <span className="es-horizon-glow" />
        <span className="es-art__center-serif">Local only</span>
      </div>
    );
  }
  if (art === 'sky') {
    return (
      <div className="es-art es-art--sky" aria-hidden="true">
        <span className="es-cloud es-cloud--a" />
        <span className="es-cloud es-cloud--b" />
        <span className="es-art__center-serif es-art__center-serif--sky">All scripts</span>
      </div>
    );
  }
  return (
    <div className="es-art es-art--sand" aria-hidden="true">
      <svg className="es-svg es-svg--compass" viewBox="0 0 180 120" fill="none">
        <path
          d="M66 106C64 90 50 76 54 52C58 28 76 16 96 18C118 20 126 36 124 48L134 62L122 68C121 82 114 90 104 92V106"
          stroke="#141413"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g stroke="#faf8f3" strokeWidth="1.7" strokeOpacity="0.9">
          <line x1="88" y1="54" x2="72" y2="34" />
          <line x1="88" y1="54" x2="104" y2="32" />
          <line x1="88" y1="54" x2="112" y2="54" />
          <line x1="88" y1="54" x2="102" y2="76" />
          <line x1="88" y1="54" x2="72" y2="72" />
          <line x1="88" y1="54" x2="66" y2="52" />
        </g>
        <g fill="#faf8f3">
          <circle cx="88" cy="54" r="4.5" fill="#a84a2a" />
          <circle cx="72" cy="34" r="3" />
          <circle cx="104" cy="32" r="3" />
          <circle cx="112" cy="54" r="3" />
          <circle cx="102" cy="76" r="3" />
          <circle cx="72" cy="72" r="3" />
          <circle cx="66" cy="52" r="3" />
        </g>
      </svg>
    </div>
  );
}

export function EditorialStoriesShelf() {
  const trackRef = useRef<HTMLUListElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const updateButtons = () => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  const scrollByCards = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(300, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  return (
    <section id="field-notes" className="es-section" aria-labelledby="es-heading">
      <div className="es-head">
        <div>
          <p className="es-eyebrow">Field notes · Guides</p>
          <h2 id="es-heading" className="es-title">
            Inside the <em>practice.</em>
          </h2>
          <p className="es-sub">
            Short illustrated essays on preparation, boundaries, and working across languages with calm focus.
          </p>
        </div>

        <div className="es-nav" role="group" aria-label="Scroll field notes">
          <button
            type="button"
            className="es-arrow"
            aria-label="Scroll left"
            disabled={!canPrev}
            onClick={() => scrollByCards(-1)}
          >
            ←
          </button>
          <button
            type="button"
            className="es-arrow"
            aria-label="Scroll right"
            disabled={!canNext}
            onClick={() => scrollByCards(1)}
          >
            →
          </button>
        </div>
      </div>

      <ul
        ref={trackRef}
        className="es-track"
        onScroll={updateButtons}
        aria-label="Illustrated VoxRelay field notes"
      >
        {STORIES.map((story) => (
          <li
            key={story.id}
            className="es-item"
            style={{ '--es-halo': story.halo } as React.CSSProperties}
          >
            <a className="es-card" href={story.href}>
              <div className="es-frame">
                <StoryArtwork art={story.art} />
                <span className="es-badge">{story.badge}</span>
              </div>
              <div className="es-meta">
                <h3 className="es-card-title">{story.title}</h3>
                <p className="es-card-sub">{story.meta}</p>
              </div>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
