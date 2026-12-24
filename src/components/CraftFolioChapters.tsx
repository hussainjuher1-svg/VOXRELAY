import { useEffect, useRef, useState } from 'react';
import { EditorialMotionArtwork } from './EditorialMotion';
import courtroomDesk from '../assets/desk-workflows/courtroom-legal-prep.jpg';
import medicalTerminology from '../assets/desk-workflows/medical-terminology.jpg';
import audioChecks from '../assets/desk-workflows/pre-session-audio-checks.jpg';
import shiftBlocks from '../assets/desk-workflows/availability-shift-blocks.jpg';
import icsTiming from '../assets/desk-workflows/calendar-ics-timing.jpg';
import localNotes from '../assets/desk-workflows/private-local-notes.jpg';
import './craft-folio.css';

type PillarId = 'glossaries' | 'briefings' | 'audio' | 'availability' | 'notes';

const SESSION_WORDS = ['session.', 'context.', 'meeting.', 'routine.'] as const;

const MICRO_FEATURES: ReadonlyArray<{
  id: PillarId;
  label: string;
  status: string;
}> = [
  { id: 'glossaries', label: 'Glossaries', status: '24 terms' },
  { id: 'notes', label: 'Quick notes', status: 'Saved locally' },
  { id: 'audio', label: 'Mic check', status: 'Signal ready' },
  { id: 'availability', label: 'Quiet schedule', status: '2 upcoming' },
];

interface Pillar {
  id: PillarId;
  label: string;
  target: 'folio-linen' | 'folio-sage' | 'folio-fjord';
}

const PREP_ITEMS = [
  { id: 'audio', label: 'Confirm audio channel' },
  { id: 'meds', label: 'Review medication names' },
  { id: 'tz', label: 'Verify time zone offset' },
  { id: 'consent', label: 'Stage cardiology consent clauses' },
  { id: 'notes', label: 'Lock local-only desk notes' },
] as const;

const SCRIPT_PILLS = [
  { code: 'ES', glyph: 'Ñ', rtl: false },
  { code: 'FR', glyph: 'É', rtl: false },
  { code: 'AR', glyph: 'ع', rtl: true },
  { code: 'JA', glyph: 'あ', rtl: false },
] as const;

const SCRIPT_PAIRINGS: Record<'ES' | 'FR' | 'AR' | 'JA', ReadonlyArray<{ en: string; tr: string }>> = {
  ES: [
    { en: 'informed consent', tr: 'consentimiento informado' },
    { en: 'blood pressure', tr: 'presión arterial' },
    { en: 'outpatient referral', tr: 'remisión ambulatoria' },
    { en: 'vital signs', tr: 'signos vitales' },
  ],
  FR: [
    { en: 'informed consent', tr: 'consentement éclairé' },
    { en: 'blood pressure', tr: 'tension artérielle' },
    { en: 'outpatient referral', tr: 'référence ambulatoire' },
    { en: 'vital signs', tr: 'signes vitaux' },
  ],
  AR: [
    { en: 'informed consent', tr: 'الموافقة المستنيرة' },
    { en: 'blood pressure', tr: 'ضغط الدم' },
    { en: 'outpatient referral', tr: 'الإحالة الخارجية' },
    { en: 'vital signs', tr: 'العلامات الحيوية' },
  ],
  JA: [
    { en: 'informed consent', tr: 'インフォームド・コンセント' },
    { en: 'blood pressure', tr: '血圧' },
    { en: 'outpatient referral', tr: '外来紹介' },
    { en: 'vital signs', tr: 'バイタルサイン' },
  ],
};

const ORBIT_PRINTS = [
  { label: 'Shift blocks', src: shiftBlocks, depth: 14 },
  { label: '.ics timing', src: icsTiming, depth: 22 },
  { label: 'Local notes', src: localNotes, depth: 30 },
] as const;

const OBJECT_TOASTS: Record<string, string> = {
  quote: 'ES · INTAKE — consentimiento informado',
  book: 'Booth monograph — VOX',
  sleeve: 'Studio sleeve — acoustic disc peeking out',
  film: '35mm frame — courtroom interpreter desk',
};

const PILLARS: readonly Pillar[] = [
  { id: 'glossaries', label: 'Glossaries', target: 'folio-sage' },
  { id: 'briefings', label: 'Briefings', target: 'folio-linen' },
  { id: 'audio', label: 'Mic check', target: 'folio-sage' },
  { id: 'availability', label: 'Quiet schedule', target: 'folio-linen' },
  { id: 'notes', label: 'Local notes', target: 'folio-fjord' },
];

function PillarIcon({ id }: { id: PillarId }) {
  const common = {
    viewBox: '0 0 36 36',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.85,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };
  if (id === 'glossaries') {
    return (
      <svg {...common}>
        <path d="M9.5 6.8h12.2l4.8 4.8v17.4c0 .9-.7 1.6-1.6 1.6H9.6c-.9 0-1.6-.7-1.6-1.6V8.4c0-.9.6-1.6 1.5-1.6Z" />
        <path d="M21 7v5.2h5.2" />
        <path d="M12.8 18.2h10.2M12.8 22.8h7.4" />
      </svg>
    );
  }
  if (id === 'briefings') {
    return (
      <svg {...common}>
        <path d="M18 6.8a11.2 11.2 0 1 0 0 22.4 11.2 11.2 0 0 0 0-22.4Z" />
        <path d="m13.2 18.5 3.1 3.2 6.8-7" />
      </svg>
    );
  }
  if (id === 'audio') {
    return (
      <svg {...common}>
        <rect x="13.2" y="6.8" width="9.6" height="14.6" rx="4.8" />
        <path d="M9.6 18.6a8.4 8.4 0 0 0 16.8 0" />
        <path d="M18 27v3.6M13.5 30.6h9" />
      </svg>
    );
  }
  if (id === 'availability') {
    return (
      <svg {...common}>
        <rect x="7.2" y="9.2" width="21.6" height="20" rx="3.4" />
        <path d="M12.4 6.6v5M23.6 6.6v5M7.4 15.2h21.2" />
        <path d="M13 21.4h.01M18 21.4h.01M23 21.4h.01M13 25.4h.01M18 25.4h.01" strokeWidth="2.8" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="m23.8 7.6 4.6 4.6L14.2 26.4l-6 1.4 1.4-6L23.8 7.6Z" />
      <path d="m21.2 10.2 4.6 4.6" />
    </svg>
  );
}

export function CraftFolioChapters() {
  const cardsSectionRef = useRef<HTMLElement>(null);
  const [cardsInView, setCardsInView] = useState(false);

  useEffect(() => {
    const node = cardsSectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setCardsInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setCardsInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);
  const sectionRef = useRef<HTMLElement>(null);
  const [activePillar, setActivePillar] = useState<PillarId | null>(null);
  const [prepChecks, setPrepChecks] = useState<Record<string, boolean>>({ audio: true, tz: true });
  const [activeScript, setActiveScript] = useState<'ES' | 'FR' | 'AR' | 'JA'>('ES');
  const [frontPrint, setFrontPrint] = useState(2);
  const [liftedObj, setLiftedObj] = useState<string | null>(null);
  const [hoveredObj, setHoveredObj] = useState<string | null>(null);
  const [wordIdx, setWordIdx] = useState(0);
  const [prevWordIdx, setPrevWordIdx] = useState<number | null>(null);
  const [activeMicro, setActiveMicro] = useState(0);
  const [microPaused, setMicroPaused] = useState(false);
  const orbitSceneRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [checked, setChecked] = useState<Record<string, boolean>>({
    mic: true,
    terms: false,
    room: false,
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
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.08 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || reduced) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setWordIdx((curr) => {
        setPrevWordIdx(curr);
        return (curr + 1) % SESSION_WORDS.length;
      });
    }, 2800);
    return () => window.clearInterval(id);
  }, [inView, reduced]);

  // Gentle sequential activity relay across the 2x2 workspace cues (image-215)
  useEffect(() => {
    if (!inView || reduced || microPaused) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setActiveMicro((curr) => (curr + 1) % MICRO_FEATURES.length);
    }, 2400);
    return () => window.clearInterval(id);
  }, [inView, reduced, microPaused]);

  const handlePillarClick = (pillar: Pillar) => {
    setActivePillar(pillar.id);
    const el = document.getElementById(pillar.target);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const toggleCheck = (key: string) => {
    setChecked((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section
      ref={sectionRef}
      className={`cf-wrap${inView ? ' is-inview' : ''}${reduced ? ' is-reduced' : ''}`}
      aria-label="VoxRelay preparation chapters"
    >
      {/* Craft 175352 — Quiet editorial statement + 5 hand-inked monoline icons */}
      <div className="cf-intro">
        <h2 className="cf-intro__title">
          <span className="cf-intro__line">VoxRelay isn’t just for one moment,</span>
          <br />
          <span className="cf-intro__line cf-intro__line--delay">
            it’s for <em className="cf-intro__em">your</em>{' '}
            <span className="cf-slot-word">
              <span className="cf-sr-only">session.</span>
              <span className="cf-slot-word__track" aria-hidden="true">
                {SESSION_WORDS.map((word, idx) => (
                  <span
                    key={word}
                    className={`cf-slot-word__item${idx === wordIdx ? ' is-current' : idx === prevWordIdx ? ' is-exit' : ''}`}
                  >
                    {word}
                  </span>
                ))}
              </span>
            </span>
          </span>
        </h2>

        <div className="cf-pillars" role="group" aria-label="Explore VoxRelay chapters">
          {PILLARS.map((pillar) => (
            <button
              key={pillar.id}
              type="button"
              className={`cf-pillar${activePillar === pillar.id ? ' is-active' : ''}`}
              aria-pressed={activePillar === pillar.id}
              onClick={() => handlePillarClick(pillar)}
            >
              <span className="cf-pillar__icon">
                <PillarIcon id={pillar.id} />
              </span>
              <span className="cf-pillar__label">{pillar.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tactile 2x2 feature cards — physical objects on curated pastel paper */}
      <section ref={cardsSectionRef} id="folio-sage" className="cf-cards-section" aria-labelledby="cf-cards-title">
        <div className="cf-cards-inner">
        <div className={`cf-cards-head${cardsInView ? ' is-inview' : ''}`}>
          <h2 id="cf-cards-title" className="cf-cards-title">
            <span className="cf-cards-line">
              <span className="cf-cards-line__inner">Every script, settled</span>
            </span>
            <span className="cf-cards-line">
              <span className="cf-cards-line__inner cf-cards-line__inner--muted">before you speak.</span>
            </span>
          </h2>
          <p className="cf-cards-sub">
            Organize bilingual terminology, pre-session checks, and private desk notes in
            plain sight — ready locally, without cloud transcripts.
          </p>
        </div>

        <div className="cf-cards-grid">
          {/* Card 1 — Warm Cream: tear-sheet readiness checklist */}
          <article className="cf-card cf-card--cream" aria-labelledby="cf-card-prep-title">
            <div className="cf-tear-sheet" role="group" aria-label="Readiness checklist">
              <p className="cf-tear-sheet__heading">before entering the room:</p>
              {PREP_ITEMS.map((item) => {
                const done = Boolean(prepChecks[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`cf-prep-row${done ? ' is-done' : ''}`}
                    aria-pressed={done}
                    onClick={() =>
                      setPrepChecks((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                    }
                  >
                    <span className="cf-prep-box" aria-hidden="true">
                      <svg viewBox="0 0 12 12" focusable="false">
                        <path d="M2 6.5 4.8 9 10 3.2" />
                      </svg>
                    </span>
                    <span className="cf-prep-text">{item.label}</span>
                  </button>
                );
              })}
            </div>
            <footer className="cf-card__foot">
              <p className="cf-card__kicker">Session prep</p>
              <h3 id="cf-card-prep-title" className="cf-card__title">Frictionless session prep</h3>
              <p className="cf-card__desc">A calm pre-session tear sheet right beside your brief — tap any check to mark it settled.</p>
            </footer>
          </article>

          {/* Card 2 — Soft Mist: four overlapping physical objects */}
          <article className="cf-card cf-card--mist" aria-labelledby="cf-card-scripts-title">
            <div className="cf-scene" aria-label="Physical glossary objects">
              <div className="cf-artifacts-stage">
                <button
                  type="button"
                  className={`cf-obj cf-obj--quote${liftedObj === 'quote' ? ' is-lifted' : ''}`}
                  aria-label="Clinical Spanish quote card: consentimiento informado"
                  aria-pressed={liftedObj === 'quote'}
                  onClick={() => setLiftedObj((prev) => (prev === 'quote' ? null : 'quote'))}
                    onMouseEnter={() => setHoveredObj('quote')}
                    onMouseLeave={() => setHoveredObj(null)}
                    onFocus={() => setHoveredObj('quote')}
                    onBlur={() => setHoveredObj(null)}
                >
                  <span className="cf-obj-quote-top">
                    <span className="cf-obj-quote-tag">ES · INTAKE</span>
                    <span className="cf-obj-quote-text">consentimiento informado</span>
                  </span>
                  <span className="cf-obj-quote-img" aria-hidden="true">
                    <img src={medicalTerminology} alt="" loading="lazy" />
                  </span>
                </button>

                <button
                  type="button"
                  className={`cf-obj cf-obj--book${liftedObj === 'book' ? ' is-lifted' : ''}`}
                  aria-label="Interpreter booth monograph"
                  aria-pressed={liftedObj === 'book'}
                  onClick={() => setLiftedObj((prev) => (prev === 'book' ? null : 'book'))}
                    onMouseEnter={() => setHoveredObj('book')}
                    onMouseLeave={() => setHoveredObj(null)}
                    onFocus={() => setHoveredObj('book')}
                    onBlur={() => setHoveredObj(null)}
                >
                  <img src={medicalTerminology} alt="" loading="lazy" />
                  <span className="cf-book-masthead" aria-hidden="true">VOX</span>
                </button>

                <button
                  type="button"
                  className={`cf-obj cf-obj--sleeve${liftedObj === 'sleeve' ? ' is-lifted' : ''}`}
                  aria-label="Studio audio sleeve with acoustic disc"
                  aria-pressed={liftedObj === 'sleeve'}
                  onClick={() => setLiftedObj((prev) => (prev === 'sleeve' ? null : 'sleeve'))}
                    onMouseEnter={() => setHoveredObj('sleeve')}
                    onMouseLeave={() => setHoveredObj(null)}
                    onFocus={() => setHoveredObj('sleeve')}
                    onBlur={() => setHoveredObj(null)}
                >
                  <span className="cf-peeking-disc" aria-hidden="true" />
                  <span className="cf-sleeve-cover">
                    <img src={audioChecks} alt="" loading="lazy" />
                  </span>
                </button>

                <button
                  type="button"
                  className={`cf-obj cf-obj--film${liftedObj === 'film' ? ' is-lifted' : ''}`}
                  aria-label="Filmstrip frame of the courtroom desk"
                  aria-pressed={liftedObj === 'film'}
                  onClick={() => setLiftedObj((prev) => (prev === 'film' ? null : 'film'))}
                    onMouseEnter={() => setHoveredObj('film')}
                    onMouseLeave={() => setHoveredObj(null)}
                    onFocus={() => setHoveredObj('film')}
                    onBlur={() => setHoveredObj(null)}
                >
                  <img src={courtroomDesk} alt="" loading="lazy" />
                  <span className="cf-film-sprockets cf-film-sprockets--left" aria-hidden="true" />
                  <span className="cf-film-sprockets cf-film-sprockets--right" aria-hidden="true" />
                </button>
                {(hoveredObj ?? liftedObj) ? (
                  <p className="cf-obj-toast" role="status">
                    {OBJECT_TOASTS[hoveredObj ?? liftedObj ?? ''] ?? ''}
                  </p>
                ) : null}
              </div>
            </div>
            <footer className="cf-card__foot">
              <p className="cf-card__kicker">Glossaries</p>
              <h3 id="cf-card-scripts-title" className="cf-card__title">Eight scripts, settled locally</h3>
              <p className="cf-card__desc">Glossaries, booth audio checks, and hearing dossiers staged as tangible objects — click any layer to inspect.</p>
            </footer>
          </article>

          {/* Card 3 — Soft Sage: manuscript with live script pairings */}
          <article className="cf-card cf-card--sage" aria-labelledby="cf-card-terminology-title">
            <div className="cf-manuscript-wrap">
              <div className="cf-manuscript">
                <p className="cf-manuscript__kicker">voxrelay · cardiology</p>
                <h4 className="cf-manuscript__title">Cardiology Intake: Consent &amp; Vitals</h4>
                <dl className="cf-pair-list">
                  {SCRIPT_PAIRINGS[activeScript].map((pair) => (
                    <div className="cf-pair" key={pair.en}>
                      <dt>{pair.en}</dt>
                      <dd dir={activeScript === 'AR' ? 'rtl' : undefined}>{pair.tr}</dd>
                    </div>
                  ))}
                </dl>
                <p className="cf-manuscript__foot">Kept strictly on your device — never synced.</p>
              </div>
              <div className="cf-pillbar" role="group" aria-label="Switch script pairing">
                {SCRIPT_PILLS.map((pill) => (
                  <button
                    key={pill.code}
                    type="button"
                    className={`cf-pill${activeScript === pill.code ? ' is-active' : ''}`}
                    aria-pressed={activeScript === pill.code}
                    dir={pill.rtl ? 'rtl' : undefined}
                    onClick={() => setActiveScript(pill.code)}
                  >
                    <span className="cf-pill__glyph" aria-hidden="true">{pill.glyph}</span>
                    <span className="cf-pill__code">{pill.code}</span>
                  </button>
                ))}
              </div>
            </div>
            <footer className="cf-card__foot">
              <p className="cf-card__kicker">Terminology</p>
              <h3 id="cf-card-terminology-title" className="cf-card__title">Terminology in plain sight</h3>
              <p className="cf-card__desc">Switch the script and the pairing follows — nothing leaves your device.</p>
            </footer>
          </article>

          {/* Card 4 — Soft Blush: ring of photography prints */}
          <article className="cf-card cf-card--blush" aria-labelledby="cf-card-orbit-title">
            <div
              ref={orbitSceneRef}
              className="cf-orbit"
              onMouseMove={(event) => {
                const el = orbitSceneRef.current;
                if (!el) return;
                const rect = el.getBoundingClientRect();
                const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
                const y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
                el.style.setProperty('--cf-par-x', x.toFixed(3));
                el.style.setProperty('--cf-par-y', y.toFixed(3));
              }}
              onMouseLeave={() => {
                const el = orbitSceneRef.current;
                if (!el) return;
                el.style.setProperty('--cf-par-x', '0');
                el.style.setProperty('--cf-par-y', '0');
              }}
            >
              <span className="cf-orbit__ring" aria-hidden="true" />
              {ORBIT_PRINTS.map((print, idx) => (
                <button
                  key={print.label}
                  type="button"
                  className={`cf-print cf-print--${idx}${frontPrint === idx ? ' is-front' : ''}`}
                  style={{ ['--cf-depth' as string]: print.depth }}
                  aria-pressed={frontPrint === idx}
                  aria-label={`${print.label} print — bring to front`}
                  onClick={() => setFrontPrint(idx)}
                >
                  <img src={print.src} alt="" loading="lazy" />
                  <span className="cf-print__caption">{print.label}</span>
                </button>
              ))}
            </div>
            <footer className="cf-card__foot">
              <p className="cf-card__kicker">Desk tools</p>
              <h3 id="cf-card-orbit-title" className="cf-card__title">Every desk tool, one orbit</h3>
              <p className="cf-card__desc">Move the cursor; tap a print to bring it forward.</p>
            </footer>
          </article>
        </div>
        </div>
      </section>


      {/* Craft 175412 — Warm Champagne Linen Tactile Paper Folio */}
      <article id="folio-linen" className="cf-folio cf-folio--linen">
        <div className="cf-folio__paper" aria-hidden="true" />
        <div className="cf-folio__grid">
          <div className="cf-folio__copy">
            <p className="cf-folio__kicker">Planning</p>
            <h3 className="cf-folio__h3">
              Preparation that doesn’t feel like work
            </h3>
            <p className="cf-folio__p">
              Keep timings, checklists, and session terms together where they belong — calm, private, and settled before anyone joins the call.
            </p>
            <a className="cf-folio__cta" href="/how-it-works">
              Walk a session, end to end
            </a>
          </div>

          <div className="cf-bento">
            <div className="cf-tile">
              <div className="cf-tile__head">
                <span className="cf-mini-icon"><PillarIcon id="availability" /></span>
                <strong>Calendar</strong>
              </div>
              <div className="cf-date-card">
                <span className="cf-date-card__num">22 Dec</span>
                <span className="cf-date-card__today">Today</span>
                <span className="cf-date-card__day">Tuesday</span>
              </div>
            </div>

            <div className="cf-tile">
              <div className="cf-tile__head">
                <span className="cf-mini-icon"><PillarIcon id="briefings" /></span>
                <strong>Checklist</strong>
              </div>
              <ul className="cf-checks">
                {[
                  { key: 'mic', text: 'Check headset mic', tag: 'Local' },
                  { key: 'terms', text: 'Load Cardiology set', tag: 'ES' },
                  { key: 'room', text: 'Silence notifications', tag: 'Today' },
                ].map((row) => (
                  <li key={row.key}>
                    <button
                      type="button"
                      className={`cf-check-btn${checked[row.key] ? ' is-done' : ''}`}
                      onClick={() => toggleCheck(row.key)}
                    >
                      <span className="cf-box" aria-hidden="true">{checked[row.key] ? '✓' : ''}</span>
                      <span className="cf-check-text">{row.text}</span>
                      <span className={`cf-tag${row.key === 'room' ? ' cf-tag--sky' : ''}`}>{row.tag}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="cf-tile">
              <div className="cf-tile__head">
                <span className="cf-mini-icon"><PillarIcon id="glossaries" /></span>
                <strong>Glossary</strong>
              </div>
              <div className="cf-note-peek">
                <span className="cf-note-peek__k">EN ↔ ES</span>
                <strong>consentimiento informado</strong>
              </div>
            </div>

            <div className="cf-tile">
              <div className="cf-tile__head">
                <span className="cf-mini-icon"><PillarIcon id="audio" /></span>
                <strong>Reminders</strong>
              </div>
              <div className="cf-note-peek">
                <span className="cf-note-peek__k">09:00 · Local only</span>
                <strong>Outpatient clinic brief</strong>
              </div>
            </div>
          </div>
        </div>
      </article>

      {/* Craft 175358 — Glacial Fjord Cotton-Rag Paper Folio + Overlapping macOS Windows */}
      <article id="folio-fjord" className="cf-folio cf-folio--fjord">
        <div className="cf-folio__paper" aria-hidden="true" />
        <div className="cf-folio__grid cf-folio__grid--reverse">
          <div className="cf-folio__copy">
            <div className="cf-briefings-head">
              <div className="cf-briefings-head__text">
                <p className="cf-folio__kicker">Briefings</p>
                <h3 className="cf-folio__h3">
                  From first thought to quiet close
                </h3>
                <p className="cf-folio__p">
                  Turn rough agenda notes into clear bilingual sheets you trust under pressure — synced to your own pace without recording a single word of the call.
                </p>
                <a className="cf-folio__cta" href="/organizations">
                  For organizations
                </a>
              </div>

              <figure className="cf-art-plate cf-art-plate--side" aria-hidden="true">
                <div className="cf-art-plate__canvas">
                  <EditorialMotionArtwork
                    src="/images/editorial-ink/interpreter-at-work.webp"
                    layers="study-interpreter"
                    paths={['M202 175c26-23 55-36 87-40', 'M217 202c21-17 44-25 70-28']}
                    lazy
                  />
                </div>
              </figure>
            </div>

            <div
              className="cf-micro-features"
              role="group"
              aria-label="Workspace utilities"
              onMouseEnter={() => setMicroPaused(true)}
              onMouseLeave={() => setMicroPaused(false)}
            >
              {MICRO_FEATURES.map((feat, idx) => {
                const isActive = idx === activeMicro;
                return (
                  <button
                    key={feat.id}
                    type="button"
                    className={`cf-micro-item cf-micro-item--${feat.id}${isActive ? ' is-active' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => setActiveMicro(idx)}
                  >
                    <span className="cf-micro-item__icon" aria-hidden="true">
                      <PillarIcon id={feat.id} />
                      {feat.id === 'audio' ? <span className="cf-micro-item__ring" /> : null}
                      {feat.id === 'availability' ? <span className="cf-micro-item__dot" /> : null}
                    </span>
                    <span className="cf-micro-item__text">
                      <span className="cf-micro-item__label">{feat.label}</span>
                      <span className="cf-micro-item__status">{feat.status}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </article>
    </section>
  );
}
