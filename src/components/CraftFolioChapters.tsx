import { useEffect, useRef, useState } from 'react';
import { EditorialMotionArtwork } from './EditorialMotion';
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

const PILLARS: readonly Pillar[] = [
  { id: 'glossaries', label: 'Glossaries', target: 'folio-sage' },
  { id: 'briefings', label: 'Briefings', target: 'folio-linen' },
  { id: 'audio', label: 'Audio check', target: 'folio-sage' },
  { id: 'availability', label: 'Availability', target: 'folio-linen' },
  { id: 'notes', label: 'Daily notes', target: 'folio-fjord' },
];

const SCRIPT_BADGES = [
  { glyph: 'Ñ', code: 'ES', bg: 'rgba(255, 255, 255, 0.88)', fg: '#1b1f27', label: 'Spanish' },
  { glyph: 'Ä', code: 'DE', bg: 'rgba(235, 240, 250, 0.88)', fg: '#23304a', label: 'German' },
  { glyph: 'ع', code: 'AR', bg: 'rgba(252, 232, 224, 0.88)', fg: '#8f341b', label: 'Arabic' },
  { glyph: 'あ', code: 'JA', bg: 'rgba(225, 239, 246, 0.88)', fg: '#1e4f6b', label: 'Japanese' },
  { glyph: 'É', code: 'FR', bg: 'rgba(241, 237, 248, 0.88)', fg: '#3b2d54', label: 'French' },
  { glyph: '字', code: 'ZH', bg: 'rgba(248, 237, 224, 0.88)', fg: '#6b3e1f', label: 'Mandarin' },
  { glyph: 'Ã', code: 'PT', bg: 'rgba(228, 243, 236, 0.88)', fg: '#1f4f3c', label: 'Portuguese' },
  { glyph: 'À', code: 'IT', bg: 'rgba(246, 234, 239, 0.88)', fg: '#622e42', label: 'Italian' },
];

const QUICK_DECKS = [
  'Cardiology Intake',
  'Legal Deposition',
  'Hospital Triage',
  'Conference Keynote',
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
  const sectionRef = useRef<HTMLElement>(null);
  const [activePillar, setActivePillar] = useState<PillarId | null>(null);
  const [activeDeck, setActiveDeck] = useState<string | null>(null);
  const [wordIdx, setWordIdx] = useState(0);
  const [prevWordIdx, setPrevWordIdx] = useState<number | null>(null);
  const [activeMicro, setActiveMicro] = useState(0);
  const [microPaused, setMicroPaused] = useState(false);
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
              Explore workflow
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

      {/* Craft 175404 — Botanical Sage Cotton-Rag Paper Folio */}
      <article id="folio-sage" className="cf-folio cf-folio--sage">
        <div className="cf-folio__paper" aria-hidden="true" />
        <div className="cf-folio__grid">
          <div className="cf-folio__copy">
            <p className="cf-folio__kicker">Languages</p>
            <h3 className="cf-folio__h3">
              Every script, settled before you speak
            </h3>
            <p className="cf-folio__p">
              Organize bilingual terminology in plain sight across English, French, Spanish, Arabic, and Japanese — ready locally without cloud transcripts.
            </p>
            <a className="cf-folio__cta" href="/interpreters">
              For interpreters
            </a>
          </div>

          <div className="cf-sage-stack">
            <div className="cf-sage-row">
              <div className="cf-tile cf-tile--wide">
                <div className="cf-tile__head">
                  <span className="cf-mini-icon"><PillarIcon id="glossaries" /></span>
                  <strong>Script pairs</strong>
                </div>
                <div className="cf-badge-grid" aria-label="Supported language scripts">
                  {SCRIPT_BADGES.map((b) => (
                    <span
                      key={b.code}
                      data-code={b.code}
                      className="cf-script-badge"
                      style={{ backgroundColor: b.bg, color: b.fg }}
                      title={b.label}
                    >
                      <b className="cf-script-badge__glyph">{b.glyph}</b>
                      <small className="cf-script-badge__code">{b.code}</small>
                    </span>
                  ))}
                </div>
                <p className="cf-badge-note">8 scripts ready locally · zero cloud lookup</p>
              </div>

              <div className="cf-tile">
                <div className="cf-tile__head">
                  <span className="cf-mini-icon"><PillarIcon id="audio" /></span>
                  <strong>Desk tools</strong>
                </div>
                <div className="cf-tool-grid">
                  <span className="cf-tool-key">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
                    Mic check
                  </span>
                  <span className="cf-tool-key">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8" /><path d="M12 8v4l2.8 1.8" /></svg>
                    .ics timing
                  </span>
                  <span className="cf-tool-key">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>
                    Glossary
                  </span>
                  <span className="cf-tool-key">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 14h8" /></svg>
                    Notes
                  </span>
                </div>
              </div>
            </div>

            <div className="cf-tile cf-tile--decks">
              <div className="cf-tile__head">
                <span className="cf-mini-icon"><PillarIcon id="notes" /></span>
                <strong>Start Preparing</strong>
              </div>
              <div className="cf-deck-grid">
                {QUICK_DECKS.map((deck) => (
                  <button
                    key={deck}
                    type="button"
                    className={`cf-deck-btn${activeDeck === deck ? ' is-active' : ''}`}
                    aria-pressed={activeDeck === deck}
                    onClick={() => setActiveDeck((prev) => (prev === deck ? null : deck))}
                  >
                    {deck}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </article>

      {/* Craft 175358 — Glacial Fjord Cotton-Rag Paper Folio + Overlapping macOS Windows */}
      <article id="folio-fjord" className="cf-folio cf-folio--fjord">
        <div className="cf-folio__paper" aria-hidden="true" />
        <div className="cf-folio__grid cf-folio__grid--reverse">
          <div className="cf-windows" aria-label="Overlapping preparation document preview">
            <div className="cf-win cf-win--back">
              <div className="cf-win__bar" aria-hidden="true">
                <i /><i /><i />
                <span className="cf-win__pill">Session</span>
              </div>
              <div className="cf-win__body">
                <p className="cf-win__item"><span className="cf-win__sq" />Confirm audio channel <span className="cf-tag">Audio</span></p>
                <p className="cf-win__item"><span className="cf-win__sq" />Review medication names <span className="cf-tag">Clinic</span></p>
                <p className="cf-win__item"><span className="cf-win__sq" />Verify time zone offset <span className="cf-tag">UTC</span></p>
              </div>
            </div>

            <div className="cf-win cf-win--front">
              <div className="cf-win__bar" aria-hidden="true">
                <i /><i /><i />
                <span className="cf-win__pill cf-win__pill--warm">Cardiology Consent Brief</span>
              </div>
              <div className="cf-win__body">
                <h4>Cardiology Intake</h4>
                <p className="cf-win__row"><span className="cf-win__sq" />informed consent — consentimiento informado</p>
                <p className="cf-win__row"><span className="cf-win__sq" />blood pressure — tension artérielle</p>
                <p className="cf-win__row"><span className="cf-win__sq" />outpatient referral — remisión ambulatoria</p>
                <p className="cf-win__row"><span className="cf-win__sq" />dosage schedule — جدول الجرعات</p>
                <p className="cf-win__foot">
                  Private local briefing. Kept strictly on your desk before you unmute.
                </p>
              </div>
            </div>
          </div>

          <div className="cf-folio__copy">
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

      {/* Studio folio — showcases the live multi-plane interpreter illustration in the same folio format */}
      <article id="folio-studio" className="cf-folio cf-folio--studio">
        <div className="cf-folio__paper" aria-hidden="true" />
        <div className="cf-folio__grid">
          <div className="cf-folio__copy">
            <p className="cf-folio__kicker">The Desk</p>
            <h3 className="cf-folio__h3">
              Human presence, quietly prepared
            </h3>
            <p className="cf-folio__p">
              When the call opens, your notes, headset check, and bilingual brief stay calm beside you — designed around close listening, never around recording or replacing your judgment.
            </p>
            <a className="cf-folio__cta" href="/interpreters">
              For interpreters
            </a>
          </div>

          <figure className="cf-art-plate" aria-hidden="true">
            <div className="cf-art-plate__canvas">
              <EditorialMotionArtwork
                src="/images/editorial-ink/interpreter-at-work.webp"
                layers="study-interpreter"
                paths={['M202 175c26-23 55-36 87-40', 'M217 202c21-17 44-25 70-28']}
                lazy
              />
            </div>
            <figcaption className="cf-art-plate__caption">
              <span>THE PRACTICE / 01</span>
              <span>VOXRELAY</span>
            </figcaption>
          </figure>
        </div>
      </article>
    </section>
  );
}
