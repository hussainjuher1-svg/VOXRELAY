import { useState } from 'react';
import './briefings-stage.css';

/* ==========================================================================
   Briefings — airy periwinkle-to-linen stage ported from
   voxrelay_quiet_editorial_workspace.html:
   floating pill dock swaps one porcelain desk sheet between Glossaries
   (filter + copy-on-click + pin), Quick notes (ruled pad, cue chips,
   word count), Mic check (precision SVG VU needle gauge, no bars),
   and Quiet schedule (expandable pre-call rules, UTC/local toggle).
   ========================================================================== */

type Mode = 'glossaries' | 'notes' | 'mic' | 'schedule';

const MODES: Array<{ id: Mode; label: string }> = [
  { id: 'glossaries', label: 'Glossaries' },
  { id: 'notes', label: 'Quick notes' },
  { id: 'mic', label: 'Mic check' },
  { id: 'schedule', label: 'Quiet schedule' },
];

interface GlossaryEntry {
  en: string;
  es: string;
  pinned: boolean;
}

const GLOSSARY_INITIAL: GlossaryEntry[] = [
  { en: 'Atrial fibrillation', es: 'fibrilación auricular', pinned: true },
  { en: 'Informed consent', es: 'consentimiento informado', pinned: true },
  { en: 'Outpatient referral', es: 'remisión ambulatoria', pinned: false },
  { en: 'Baseline blood pressure', es: 'presión arterial basal', pinned: false },
  { en: 'Echocardiogram review', es: 'revisión de ecocardiograma', pinned: false },
];

const NOTE_INITIAL =
  'Cardiology intake — 14:00 UTC\n• Confirm baseline 116/74 calmly before medication list.\n• Keep outpatient referral phrasing plain for family member.';

interface ScheduleItem {
  utc: string;
  local: string;
  name: string;
  meta: string;
  pair: string;
  note: string;
}

const SCHEDULE_ITEMS: ScheduleItem[] = [
  {
    utc: '14:00 UTC',
    local: '20:00 Local',
    name: 'St. Jude Cardiology intake',
    meta: '24 terms staged · Starts in 18 min',
    pair: 'EN ↔ ES',
    note: 'Pre-call rule: local-only desk verified; confirm baseline 116/74 calmly.',
  },
  {
    utc: '16:30 UTC',
    local: '22:30 Local',
    name: 'Civil deposition prep',
    meta: 'Exhibit B-14 register note attached',
    pair: 'EN ↔ FR',
    note: 'Pre-call rule: keep settlement phrasing “sous toutes réserves” pinned.',
  },
];

function SheetHead({ title, badge }: { title: string; badge: string }) {
  return (
    <div className="eb-sheet-head">
      <h3 className="eb-sheet-title">{title}</h3>
      <span className="eb-sheet-badge">{badge}</span>
    </div>
  );
}

export function BriefingsStage() {
  const [mode, setMode] = useState<Mode>('glossaries');
  const [glossary, setGlossary] = useState(GLOSSARY_INITIAL);
  const [filter, setFilter] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [noteText, setNoteText] = useState(NOTE_INITIAL);
  const [savedLabel, setSavedLabel] = useState('Saved locally · wipes on close');
  const [vuTested, setVuTested] = useState(false);
  const [useLocalTz, setUseLocalTz] = useState(false);
  const [expandedSched, setExpandedSched] = useState(0);

  const filtered = glossary.filter((x) => {
    const s = filter.trim().toLowerCase();
    return !s || x.en.toLowerCase().includes(s) || x.es.toLowerCase().includes(s);
  });

  const wordCount = noteText.trim().split(/\s+/).filter(Boolean).length;

  const copyTranslation = (es: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(es).catch(() => undefined);
    }
    setCopied(es);
    window.setTimeout(() => setCopied((c) => (c === es ? null : c)), 1800);
  };

  return (
    <section id="briefings" className="eb-briefings" aria-labelledby="eb-briefings-title">
      <div className="eb-wrap">
        <div className="eb-stage-shell">
          <div className="eb-briefings-top">
            <div>
              <p className="eb-kicker">Briefings</p>
              <h2 id="eb-briefings-title" className="eb-display-title">
                From first thought
                <br />
                to quiet close.
              </h2>
            </div>
            <div className="eb-mode-dock" role="tablist" aria-label="Briefing workspace views">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={mode === m.id}
                  className={`eb-dock-btn${mode === m.id ? ' eb-dock-btn--active' : ''}`}
                  onClick={() => setMode(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="eb-split">
            <div className="eb-art-column">
              <img
                className="eb-art-figure"
                src="/images/briefings-ink.jpg"
                alt="Editorial ink illustration of an interpreter preparing notes at a desk"
                width="330"
                height="auto"
              />
              <p className="eb-art-whisper">
                <strong>Synced to your own pace.</strong> Turn rough agenda notes into clear bilingual
                sheets you trust under pressure — without recording a single word of the call.
              </p>
            </div>

            <div className="eb-desk-sheet" key={mode} aria-live="polite">
              {mode === 'glossaries' && (
                <>
                  <SheetHead
                    title="Cardiology intake glossary"
                    badge={copied ? `Copied “${copied}”` : '24 terms · Local'}
                  />
                  <input
                    className="eb-g-input"
                    type="text"
                    placeholder="Filter terms or click any translation to copy..."
                    aria-label="Filter glossary"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  />
                  <table className="eb-g-table">
                    <tbody>
                      {filtered.map((x) => (
                        <tr key={x.en}>
                          <td className="eb-g-en">{x.en}</td>
                          <td className="eb-g-tr" title="Click to copy" onClick={() => copyTranslation(x.es)}>
                            {x.es}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className={`eb-pin-chip${x.pinned ? ' eb-pin-chip--pinned' : ''}`}
                              aria-pressed={x.pinned}
                              onClick={() =>
                                setGlossary((prev) => prev.map((p) => (p.en === x.en ? { ...p, pinned: !p.pinned } : p)))
                              }
                            >
                              {x.pinned ? 'Pinned' : 'Pin'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}

              {mode === 'notes' && (
                <>
                  <SheetHead title="Session scratchpad" badge={savedLabel} />
                  <textarea
                    className="eb-pad-area"
                    aria-label="Local scratchpad"
                    value={noteText}
                    onChange={(e) => {
                      setNoteText(e.target.value);
                      setSavedLabel('Saved locally just now');
                    }}
                  />
                  <div className="eb-pad-tools">
                    <div className="eb-cue-chips">
                      <button
                        type="button"
                        className="eb-cue-chip"
                        onClick={() => {
                          setNoteText((v) => `${v}\n• Pause 2s before medication dosage.`);
                          setSavedLabel('Cue added locally');
                        }}
                      >
                        + Dosage pause
                      </button>
                      <button
                        type="button"
                        className="eb-cue-chip"
                        onClick={() => {
                          setNoteText((v) => `${v}\n• Verify UTC offset before unmute.`);
                          setSavedLabel('Cue added locally');
                        }}
                      >
                        + UTC cue
                      </button>
                    </div>
                    <span className="eb-pad-meta">
                      {wordCount} words · 0 bytes uploaded
                    </span>
                  </div>
                </>
              )}

              {mode === 'mic' && (
                <>
                  <SheetHead
                    title="Studio acoustic check"
                    badge={vuTested ? 'Calibrated · -16 dB optimal' : 'Quiet floor · -48 dB'}
                  />
                  <div className="eb-vu-stage">
                    <svg
                      className="eb-vu-svg"
                      viewBox="0 0 340 144"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      role="img"
                      aria-label="Precision analog VU studio meter"
                    >
                      <path d="M 52 128 A 118 118 0 0 1 288 128" stroke="rgba(24,23,21,0.12)" strokeWidth="2" strokeLinecap="round" />
                      <path d="M 156 11 A 118 118 0 0 1 244 37" stroke="#34694D" strokeWidth="4" strokeLinecap="round" opacity="0.82" />
                      <path d="M 252 44 A 118 118 0 0 1 284 96" stroke="#C85536" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
                      <line x1="58" y1="120" x2="68" y2="121" stroke="rgba(24,23,21,0.35)" strokeWidth="1.3" />
                      <line x1="82" y1="62" x2="90" y2="69" stroke="rgba(24,23,21,0.35)" strokeWidth="1.3" />
                      <line x1="130" y1="22" x2="134" y2="32" stroke="rgba(24,23,21,0.35)" strokeWidth="1.3" />
                      <line x1="170" y1="10" x2="170" y2="21" stroke="#34694D" strokeWidth="1.6" />
                      <line x1="214" y1="20" x2="209" y2="30" stroke="#34694D" strokeWidth="1.5" />
                      <line x1="258" y1="54" x2="250" y2="62" stroke="#C85536" strokeWidth="1.4" />
                      <line x1="282" y1="118" x2="272" y2="120" stroke="rgba(24,23,21,0.35)" strokeWidth="1.3" />
                      <text x="48" y="138" textAnchor="middle" fill="#827C72" fontFamily="DM Sans, sans-serif" fontSize="10">-48</text>
                      <text x="122" y="15" textAnchor="middle" fill="#827C72" fontFamily="DM Sans, sans-serif" fontSize="10">-24</text>
                      <text x="170" y="5" textAnchor="middle" fill="#34694D" fontFamily="DM Sans, sans-serif" fontSize="10" fontWeight="600">-16 dB</text>
                      <text x="268" y="48" textAnchor="middle" fill="#C85536" fontFamily="DM Sans, sans-serif" fontSize="10">-3</text>
                      <text x="296" y="138" textAnchor="middle" fill="#827C72" fontFamily="DM Sans, sans-serif" fontSize="10">0</text>
                      <g
                        className="eb-vu-needle"
                        style={{ transform: `rotate(${vuTested ? 14 : -42}deg)` }}
                      >
                        <line x1="170" y1="128" x2="170" y2="24" stroke="#C85536" strokeWidth="2.2" strokeLinecap="round" />
                        <circle cx="170" cy="128" r="7" fill="#FAF8F3" stroke="#181715" strokeWidth="2" />
                        <circle cx="170" cy="128" r="2.5" fill="#C85536" />
                      </g>
                    </svg>
                  </div>
                  <div className="eb-vu-metrics">
                    <div className="eb-vu-cell">
                      <span className="eb-vu-k">Input device</span>
                      <span className="eb-vu-v">USB-C Studio Headset</span>
                    </div>
                    <div className="eb-vu-cell">
                      <span className="eb-vu-k">Room floor</span>
                      <span className="eb-vu-v eb-vu-v--ok">
                        {vuTested ? '-16 dB · Crisp voice' : '-48 dB · Quiet'}
                      </span>
                    </div>
                    <div className="eb-vu-cell">
                      <span className="eb-vu-k">Audio path</span>
                      <span className="eb-vu-v">Local loopback only</span>
                    </div>
                  </div>
                  <div className="eb-mic-bar">
                    <span>Zero audio leaves your machine during check.</span>
                    <button type="button" className="eb-btn-ghost" onClick={() => setVuTested((v) => !v)}>
                      {vuTested ? 'Reset to floor' : 'Run 2s check'}
                    </button>
                  </div>
                </>
              )}

              {mode === 'schedule' && (
                <>
                  <SheetHead title="Quiet schedule" badge="2 upcoming · No red badges" />
                  <div>
                    {SCHEDULE_ITEMS.map((it, idx) => (
                      <div
                        key={it.name}
                        className="eb-sched-row"
                        onClick={() => setExpandedSched(idx)}
                        role="button"
                        tabIndex={0}
                        aria-expanded={expandedSched === idx}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setExpandedSched(idx);
                          }
                        }}
                      >
                        <span className="eb-sched-t">{useLocalTz ? it.local : it.utc}</span>
                        <div>
                          <span className="eb-sched-name">{it.name}</span>
                          <span className="eb-sched-meta">{it.meta}</span>
                          {expandedSched === idx && <div className="eb-sched-note">{it.note}</div>}
                        </div>
                        <span className="eb-sched-meta">{it.pair}</span>
                      </div>
                    ))}
                  </div>
                  <div className="eb-sched-foot">
                    <button type="button" className="eb-btn-ghost" onClick={() => setUseLocalTz((v) => !v)}>
                      Switch to {useLocalTz ? 'UTC' : 'local time'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
