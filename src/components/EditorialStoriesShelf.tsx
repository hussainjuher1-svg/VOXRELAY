import './editorial-stories.css';

type MarkId = 'cadence' | 'desk' | 'bounds' | 'local' | 'scripts' | 'judgment';

interface PracticeNote {
  id: string;
  mark: MarkId;
  title: string;
  meta: string;
  summary: string;
  href: string;
}

const NOTES: readonly PracticeNote[] = [
  {
    id: 'unmute',
    mark: 'cadence',
    title: 'Five minutes before you unmute',
    meta: 'Guide · 4 min read',
    summary: 'A quiet sequence for audio levels, key names, and register checks before opening a live line.',
    href: '/how-it-works',
  },
  {
    id: 'desk',
    mark: 'desk',
    title: 'Glossaries, briefings, and local checks',
    meta: 'Interpreters · 3 min read',
    summary: 'Keeping session sheets beside you in one calm desk view without switching tabs under pressure.',
    href: '/interpreters',
  },
  {
    id: 'boundaries',
    mark: 'bounds',
    title: 'Built for prep, never call hosting',
    meta: 'Charter · 3 min read',
    summary: 'Where VoxRelay stops by design — clear boundaries separating preparation from the live call itself.',
    href: '/privacy',
  },
  {
    id: 'unrecorded',
    mark: 'local',
    title: 'Why nothing is ever recorded',
    meta: 'Architecture · 2 min read',
    summary: 'Local-first storage keeps terminology and notes strictly inside your browser with zero cloud listeners.',
    href: '/privacy',
  },
  {
    id: 'scripts',
    mark: 'scripts',
    title: 'Working across scripts & time zones',
    meta: 'Organizations · 5 min read',
    summary: 'Typography and scheduling details that respect English, French, Arabic, and Japanese side by side.',
    href: '/organizations',
  },
  {
    id: 'human',
    mark: 'judgment',
    title: 'Human judgment, quiet assistance',
    meta: 'FAQ · 2 min read',
    summary: 'Technology should support recall and readiness while leaving nuance, tone, and ethics firmly human.',
    href: '/faq',
  },
];

/* Minimalist monochrome stippled/ink spot marks inspired by editorial research indexes */
function PracticeMark({ id }: { id: MarkId }) {
  const common = {
    viewBox: '0 0 36 36',
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };

  if (id === 'cadence') {
    return (
      <svg {...common}>
        <circle cx="8" cy="18" r="1.6" fill="currentColor" stroke="none" />
        <circle cx="14" cy="12" r="1.6" fill="currentColor" stroke="none" />
        <circle cx="14" cy="24" r="1.6" fill="currentColor" stroke="none" />
        <circle cx="21" cy="9" r="1.6" fill="currentColor" stroke="none" />
        <circle cx="21" cy="18" r="2.1" fill="currentColor" stroke="none" />
        <circle cx="21" cy="27" r="1.6" fill="currentColor" stroke="none" />
        <circle cx="28" cy="14" r="1.6" fill="currentColor" stroke="none" />
        <circle cx="28" cy="22" r="1.6" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (id === 'desk') {
    return (
      <svg {...common}>
        <rect x="6" y="7" width="10" height="10" rx="2" strokeWidth="1.5" strokeDasharray="2 2.4" />
        <rect x="20" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none" />
        <rect x="6" y="21" width="24" height="8" rx="2" strokeWidth="1.5" />
      </svg>
    );
  }
  if (id === 'bounds') {
    return (
      <svg {...common}>
        <path d="M18 5v26" strokeWidth="1.5" strokeDasharray="2.2 2.8" />
        <circle cx="11" cy="14" r="2.2" fill="currentColor" stroke="none" />
        <circle cx="11" cy="22" r="2.2" strokeWidth="1.5" />
        <circle cx="25" cy="14" r="2.2" strokeWidth="1.5" />
        <circle cx="25" cy="22" r="2.2" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (id === 'local') {
    return (
      <svg {...common}>
        <circle cx="18" cy="18" r="11" strokeWidth="1.4" strokeDasharray="1.5 3" />
        <circle cx="18" cy="18" r="6" strokeWidth="1.5" />
        <circle cx="18" cy="18" r="2.2" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (id === 'scripts') {
    return (
      <svg {...common}>
        <path d="M7 11h10M7 18h22M19 25h10" strokeWidth="1.6" />
        <circle cx="23" cy="11" r="2.1" fill="currentColor" stroke="none" />
        <circle cx="29" cy="11" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="9" cy="25" r="2.1" fill="currentColor" stroke="none" />
        <circle cx="14" cy="25" r="1.4" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="18" cy="8" r="1.7" fill="currentColor" stroke="none" />
      <circle cx="11" cy="13" r="1.7" fill="currentColor" stroke="none" />
      <circle cx="25" cy="13" r="1.7" fill="currentColor" stroke="none" />
      <path d="M11 19c2.5 5 11.5 5 14 0" strokeWidth="1.6" />
      <circle cx="18" cy="28" r="1.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function EditorialStoriesShelf() {
  return (
    <section id="field-notes" className="es-section" aria-labelledby="es-heading">
      <div className="es-inner">
        <div className="es-eyebrow-row">
          <span>Field notes</span>
          <span>06 essays</span>
        </div>
        <div className="es-head">
          <h2 id="es-heading" className="es-title">
            <strong className="es-title__lead">Notes from the practice.</strong>{' '}
            <span className="es-title__serif">
              How we think about calm preparation, local privacy, and working across languages.
            </span>
          </h2>
        </div>

        <ul className="es-grid" aria-label="VoxRelay practice essays">
          {NOTES.map((note, idx) => (
            <li key={note.id} className="es-cell">
              <a className="es-entry" href={note.href}>
                <span className="es-mark">
                  <PracticeMark id={note.mark} />
                </span>
                <p className="es-entry__meta">
                  <b>{String(idx + 1).padStart(2, '0')}</b> · {note.meta}
                </p>
                <div className="es-entry__head">
                  <h3 className="es-entry__title">{note.title}</h3>
                  <span className="es-entry__arrow" aria-hidden="true">→</span>
                </div>
                <p className="es-entry__summary">{note.summary}</p>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
