import { useEffect, useRef, useState } from 'react';
import '../components/notes.css';

interface EssaySection {
  h: string;
  p: string;
}

interface Essay {
  num: string;
  title: string;
  summary: string;
  lead: string;
  callout: string;
  sections: EssaySection[];
}

const ESSAYS: Essay[] = [
  {
    num: '01',
    title: 'Five minutes before you unmute',
    summary: 'A quiet sequence for audio levels, key names, and register checks before opening a live line.',
    lead: 'Most interpretation stumbles happen before the first word is ever spoken—in the frantic ninety seconds of hunting for a patient name, checking a headset input, and guessing the formality of the room.',
    callout:
      'A calm five-minute ritual replaces scrambling with readiness: verify input gain once, scan proper nouns once, and enter the call unhurried.',
    sections: [
      {
        h: 'Check your chain before the room fills',
        p: 'Run a quick local loopback check inside your browser so you hear your own mic floor before any participant joins. No recordings leave your machine; the meter simply confirms clean headroom.',
      },
      {
        h: 'Lock proper nouns and register early',
        p: 'Highlight unfamiliar names, drug dosages, or institutional titles right inside your brief. Saving a term once places it in your private desk sheet so your eyes never leave the conversation.',
      },
    ],
  },
  {
    num: '02',
    title: 'Glossaries, briefings, and local checks',
    summary: 'Keeping session sheets beside you in one calm desk view without switching tabs under pressure.',
    lead: 'When a live conversation accelerates, every extra browser tab steals cognitive bandwidth. Your glossary, briefing context, and pronunciation cues belong on one quiet surface.',
    callout:
      'One desk view, zero tab-hunting: terms stay pinned beside your brief and fade out of the way the second you no longer need them.',
    sections: [
      {
        h: 'Structured for peripheral glance',
        p: 'High-contrast upright typography lets you catch a technical equivalent in a fraction of a second without losing eye contact or breaking vocal cadence.',
      },
    ],
  },
  {
    num: '03',
    title: 'Built for prep, never call hosting',
    summary: 'Where VoxRelay stops by design — clear boundaries separating preparation from the live call itself.',
    lead: 'Tools fail interpreters when they try to become the meeting room. VoxRelay draws a hard architectural boundary: it prepares you before the call and steps back while you work.',
    callout:
      'No meeting bots, no hijacked calendars, and no silent audio capture—just a focused desk built strictly for preparation.',
    sections: [
      {
        h: 'Works beside any platform you already use',
        p: 'Whether your assignment runs on Zoom, Teams, a hospital telehealth cart, or a courtroom phone bridge, VoxRelay stays neatly beside it without ever joining the call.',
      },
    ],
  },
  {
    num: '04',
    title: 'Why nothing is ever recorded',
    summary: 'Local-first storage keeps terminology and notes strictly inside your browser with zero cloud listeners.',
    lead: 'Medical, legal, and diplomatic work depends on absolute confidentiality. The simplest way to protect sensitive audio and briefing notes is to never upload or record them in the first place.',
    callout:
      'Your glossaries and pre-session checks remain strictly on your device—nothing is streamed, logged, or retained on external servers.',
    sections: [
      {
        h: 'Privacy by absence, not policy',
        p: 'Instead of asking interpreters to trust lengthy compliance promises, VoxRelay removes the recording pipeline altogether. Audio meters inspect your mic locally and discard every sample immediately.',
      },
    ],
  },
  {
    num: '05',
    title: 'Working across scripts & time zones',
    summary: 'Typography and scheduling details that respect English, French, Arabic, and Japanese side by side.',
    lead: 'Multilingual desks rarely live in one script or one clock. Right-to-left Arabic phrases, accented French terminology, and Japanese honorifics deserve the same typographic dignity as English.',
    callout:
      'Every sheet balances bidirectional text cleanly and displays session windows clearly across local and remote time zones.',
    sections: [
      {
        h: 'Honest spacing for every script',
        p: 'Line heights, numerals, and script fallbacks are tuned so mixed-script glossaries stay effortless to scan—never cramped, never clipped, and never forced into Latin-only proportions.',
      },
    ],
  },
  {
    num: '06',
    title: 'Human judgment, quiet assistance',
    summary: 'Technology should support recall and readiness while leaving nuance, tone, and ethics firmly human.',
    lead: 'An interpreter is never just swapping dictionary words—they are carrying hesitation, warmth, legal precision, and cultural dignity across a fragile conversation.',
    callout: 'Software should stay quiet in the background so human judgment can stay unmistakable in the foreground.',
    sections: [
      {
        h: 'Assist recall, never replace voice',
        p: 'VoxRelay holds terminology, surfaces register cues, and calms the edges of preparation—leaving every spoken choice strictly in the interpreter’s hands.',
      },
    ],
  },
];

const ARROW_SVG = (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M3 8h10" />
    <path d="M9.5 4.5L13 8l-3.5 3.5" />
  </svg>
);

export function Notes() {
  const [activeId, setActiveId] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const active = activeId === null ? null : ESSAYS[activeId];

  const openEssay = (id: number, opener?: HTMLElement | null) => {
    returnFocusRef.current = opener ?? (document.activeElement as HTMLElement | null);
    setProgress(0);
    setActiveId(id);
  };

  const closeEssay = () => setActiveId(null);

  // Lock page scroll and move focus into the drawer while it is open.
  useEffect(() => {
    if (activeId === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      returnFocusRef.current?.focus();
    };
  }, [activeId]);

  useEffect(() => {
    if (activeId === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeEssay();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeId]);

  const handleGridPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const card = (event.target as Element).closest<HTMLElement>('.notes-card');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
    card.style.setProperty('--my', `${event.clientY - rect.top}px`);
  };

  const handleCardKeyDown = (event: React.KeyboardEvent<HTMLElement>, id: number) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    openEssay(id, event.currentTarget);
  };

  const handleReaderScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const el = event.currentTarget;
    const max = el.scrollHeight - el.clientHeight;
    setProgress(max > 0 ? Math.min(100, Math.max(0, (el.scrollTop / max) * 100)) : 100);
  };

  return (
    <div className="notes-page">
      <div className="notes-grain" aria-hidden="true" />
      <div className="notes-inner">
        <header className="notes-header">
          <h1 className="notes-headline">Notes from the practice.</h1>
          <p className="notes-subhead">
            How we think about calm preparation, local privacy, and working across languages.
          </p>
        </header>

        <div
          className="notes-grid"
          id="pressGrid"
          aria-label="Field notes"
          ref={gridRef}
          onPointerMove={handleGridPointerMove}
        >
          {/* Spec: press cards are articles acting as buttons (keyboard + pointer). */}
          {/* eslint-disable jsx-a11y/no-noninteractive-element-to-interactive-role -- article-as-button press cards per spec */}
          {ESSAYS.map((essay, id) => (
            <article
              key={essay.num}
              className="notes-card"
              role="button"
              tabIndex={0}
              aria-label={`${essay.num} — ${essay.title}`}
              onClick={(event) => openEssay(id, event.currentTarget)}
              onKeyDown={(event) => handleCardKeyDown(event, id)}
            >
              <div className="notes-card-top">
                <span className="notes-card-index" aria-hidden="true">
                  {essay.num}
                </span>
                <span className="notes-card-arrow" aria-hidden="true">
                  {ARROW_SVG}
                </span>
              </div>
              <div className="notes-card-body">
                <h2 className="notes-card-title">{essay.title}</h2>
                <p className="notes-card-desc">{essay.summary}</p>
              </div>
            </article>
          ))}
          {/* eslint-enable jsx-a11y/no-noninteractive-element-to-interactive-role */}
        </div>
      </div>

      {active !== null && activeId !== null && (
        <>
          <div className="notes-reader-bg" onClick={closeEssay} aria-hidden="true" />
          <aside
            className="notes-reader-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="notes-reader-title"
          >
            <div className="notes-reader-progress" style={{ width: `${progress}%` }} />
            <div className="notes-reader-head">
              <span className="notes-reader-num" aria-label={`Note ${active.num} of 0${ESSAYS.length}`}>
                {active.num} / 0{ESSAYS.length}
              </span>
              <button
                type="button"
                className="notes-reader-close"
                ref={closeRef}
                onClick={closeEssay}
              >
                Close
              </button>
            </div>
            <div
              className="notes-reader-body"
              key={activeId}
              onScroll={handleReaderScroll}
            >
              <h2 className="notes-reader-title" id="notes-reader-title">
                {active.title}
              </h2>
              <p className="notes-reader-lead">{active.lead}</p>
              <div className="notes-reader-callout">{active.callout}</div>
              {active.sections.map((section) => (
                <div key={section.h}>
                  <h3>{section.h}</h3>
                  <p>{section.p}</p>
                </div>
              ))}
            </div>
            <div className="notes-reader-foot">
              <button
                type="button"
                className="notes-reader-prev"
                onClick={() => {
                  setProgress(0);
                  setActiveId((activeId - 1 + ESSAYS.length) % ESSAYS.length);
                }}
              >
                ← Previous
              </button>
              <button
                type="button"
                className="notes-reader-next"
                onClick={() => {
                  setProgress(0);
                  setActiveId((activeId + 1) % ESSAYS.length);
                }}
              >
                Next note →
              </button>
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
