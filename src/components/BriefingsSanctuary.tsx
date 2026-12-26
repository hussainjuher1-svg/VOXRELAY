import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import deskArtUrl from '../assets/briefings-sanctuary/desk-art.webp';
import './briefings-sanctuary.css';

/*
 * Briefings — "From first thought to quiet close."
 * Replaces the old BriefingsStage portal in place. A translucent watercolor
 * sanctuary: editorial narrative (left) + gliding chapter tabs driving a
 * double-framed glass sheet (right). Chapters: Glossaries, Quick notes,
 * Quiet close, Quiet schedule. Only the active chapter's sheet mounts.
 */

type ChapterKey = 'glossaries' | 'notes' | 'close' | 'rhythm';

const CHAPTERS: Array<{ key: ChapterKey; label: string }> = [
  { key: 'glossaries', label: 'Glossaries' },
  { key: 'notes', label: 'Quick notes' },
  { key: 'close', label: 'Quiet close' },
  { key: 'rhythm', label: 'Quiet schedule' },
];

const NARRATIVE: Record<ChapterKey, { kicker: string; lead: string; rest: string }> = {
  glossaries: {
    kicker: 'Briefings',
    lead: 'Synced to your own pace.',
    rest: 'Turn rough agenda notes into clear bilingual sheets you trust under pressure — without recording a single word of the call.',
  },
  notes: {
    kicker: 'Scratchpad',
    lead: 'Think on paper, speak with calm.',
    rest: 'Tap any highlighted term inside your briefing notes to surface verified bilingual phrasing straight from your private vault.',
  },
  close: {
    kicker: 'Quiet close',
    lead: 'Leave the session cleanly.',
    rest: 'Wipe temporary scratchpads, keep only the terms you pinned, and close the room with zero PHI left behind.',
  },
  rhythm: {
    kicker: 'Quiet schedule',
    lead: 'Room to breathe between calls.',
    rest: 'Automatic vocal recovery pauses guard your focus after high-stakes clinical sessions.',
  },
};

const NOTE_CUES: Record<string, { kicker: string; title: string; sub: string; meta: string }> = {
  consent: {
    kicker: 'Private vault equivalent',
    title: 'consentimiento informado',
    sub: 'Legal & Medical · Verified for Mercy General intake',
    meta: 'EN ↔ ES',
  },
  bp: {
    kicker: 'Private vault equivalent',
    title: 'presión arterial basal',
    sub: 'Cardiology · Pinned to your active session sheet',
    meta: 'EN ↔ ES',
  },
  outpatient: {
    kicker: 'Private vault equivalent',
    title: 'remisión ambulatoria',
    sub: 'Clinic discharge · Preferred regional phrasing',
    meta: 'EN ↔ ES',
  },
};

type GlossaryTerm = { id: string; en: string; es: string; pinned: boolean };
type CloseKey = 'wipe' | 'pin' | 'log';

export function BriefingsSanctuary() {
  const [chapter, setChapter] = useState<ChapterKey>('close');
  const [pausedGlobal, setPausedGlobal] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [filterText, setFilterText] = useState('');
  const [terms, setTerms] = useState<GlossaryTerm[]>([
    { id: 'g1', en: 'Atrial fibrillation', es: 'fibrilación auricular', pinned: true },
    { id: 'g2', en: 'Informed consent', es: 'consentimiento informado', pinned: true },
    { id: 'g3', en: 'Outpatient referral', es: 'remisión ambulatoria', pinned: false },
    { id: 'g4', en: 'Baseline blood pressure', es: 'presión arterial basal', pinned: false },
    { id: 'g5', en: 'Echocardiogram review', es: 'revisión de ecocardiograma', pinned: false },
  ]);
  const [activeCueKey, setActiveCueKey] = useState('consent');
  const [notesDistilled, setNotesDistilled] = useState(true);
  const [closeChecks, setCloseChecks] = useState<Record<CloseKey, boolean>>({ wipe: true, pin: false, log: false });
  const [rhythmExtraMin, setRhythmExtraMin] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const tabsRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const gliderRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const ritualTimersRef = useRef<number[]>([]);

  const paused = pausedGlobal;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(() => {
    const onPause = (e: Event) => {
      const d = (e as CustomEvent<{ paused?: boolean }>).detail;
      if (d && typeof d.paused === 'boolean') setPausedGlobal(d.paused);
    };
    window.addEventListener('voxrelay:motion-pause', onPause);
    return () => {
      window.removeEventListener('voxrelay:motion-pause', onPause);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      ritualTimersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  /* Glider measurement. */
  const positionGlider = useCallback(() => {
    const bar = tabsRef.current;
    const glider = gliderRef.current;
    const idx = CHAPTERS.findIndex((c) => c.key === chapter);
    const btn = btnRefs.current[idx];
    if (!bar || !glider || !btn) return;
    const barRect = bar.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    glider.style.width = `${btnRect.width}px`;
    glider.style.transform = `translateX(${btnRect.left - barRect.left - 5}px)`;
  }, [chapter]);

  useLayoutEffect(positionGlider, [positionGlider]);
  useEffect(() => {
    positionGlider();
    const onResize = () => positionGlider();
    window.addEventListener('resize', onResize);
    let cancelled = false;
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) positionGlider();
      }).catch(() => undefined);
    }
    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
    };
  }, [positionGlider]);

  const copyText = (text: string) => {
    const done = () => showToast(`Copied “${text}”`);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => {
        fallbackCopy(text);
        done();
      });
    } else {
      fallbackCopy(text);
      done();
    }
  };

  const fallbackCopy = (text: string) => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      /* clipboard unavailable — toast still confirms intent visually */
    }
    document.body.removeChild(ta);
  };

  const runQuietClose = () => {
    ritualTimersRef.current.forEach((t) => window.clearTimeout(t));
    if (closeChecks.wipe && closeChecks.pin && closeChecks.log) {
      setCloseChecks({ wipe: false, pin: false, log: false });
      return;
    }
    setCloseChecks((prev) => ({ ...prev, wipe: true }));
    ritualTimersRef.current = [
      window.setTimeout(() => setCloseChecks((prev) => ({ ...prev, pin: true })), 360),
      window.setTimeout(() => {
        setCloseChecks((prev) => ({ ...prev, log: true }));
        showToast('Quiet close complete · Zero PHI retained');
      }, 720),
    ];
  };

  const narrative = NARRATIVE[chapter];
  const cue = NOTE_CUES[activeCueKey];
  const q = filterText.trim().toLowerCase();
  const filteredTerms = terms.filter((t) => !q || t.en.toLowerCase().includes(q) || t.es.toLowerCase().includes(q));
  const pinnedCount = terms.filter((t) => t.pinned).length;
  const doneCount = [closeChecks.wipe, closeChecks.pin, closeChecks.log].filter(Boolean).length;
  const allDone = doneCount === 3;
  const pauseLen = 20 + rhythmExtraMin;

  const closeSteps: Array<{ key: CloseKey; title: string; sub: string }> = [
    { key: 'wipe', title: 'Wipe ephemeral call scratchpad', sub: 'Clears temporary patient notes from local memory' },
    { key: 'pin', title: 'Keep 2 pinned cardiology terms', sub: 'Saved privately to your English–Spanish vault' },
    { key: 'log', title: 'Log zero-PHI session duration (42 min)', sub: 'Clean billing receipt with zero transcript stored' },
  ];

  return (
    <div className={`vrbs-root${paused ? ' is-paused' : ''}`}>
      <section id="briefings" className={`vrbs-sanctuary vrbs-card-grain vrbs-ch-${chapter}`} aria-label="Briefings sanctuary">
        <div className="vrbs-grain-section" aria-hidden="true" />
        <div className="vrbs-watercolor-field" aria-hidden="true">
          <div className="vrbs-wc-orb vrbs-wc-1" />
          <div className="vrbs-wc-orb vrbs-wc-2" />
          <div className="vrbs-wc-orb vrbs-wc-3" />
        </div>
        <div className="vrbs-sheen firing" key={chapter} aria-hidden="true" />

        <div className="vrbs-grid">
          <div className="vrbs-left-narrative">
            <div>
              <div className="vrbs-kicker">{narrative.kicker}</div>
              <h2 className="vrbs-title">
                From first thought<br />
                to quiet close.
              </h2>
            </div>

            <div className="vrbs-illustration-wrap">
              <img
                src={deskArtUrl}
                alt="Interpreter writing calmly at a wooden desk with headphones and a warm ceramic mug"
                className="vrbs-watercolor-art"
                loading="lazy"
                decoding="async"
                width={1152}
                height={864}
              />
            </div>

            <p className="vrbs-caption" key={chapter}>
              <strong>{narrative.lead}</strong> {narrative.rest}
            </p>
          </div>

          <div className="vrbs-right-workspace">
            <div className="vrbs-chapter-tabs-wrap">
              <div className="vrbs-chapter-tabs" ref={tabsRef} role="tablist" aria-label="Briefing chapters">
                <div className="vrbs-chapter-glider" ref={gliderRef} aria-hidden="true" />
                {CHAPTERS.map((c, i) => (
                  <button
                    key={c.key}
                    ref={(el) => {
                      btnRefs.current[i] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={chapter === c.key}
                    className={`vrbs-chapter-btn${chapter === c.key ? ' active' : ''}`}
                    onClick={() => setChapter(c.key)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="vrbs-sheet-frame">
              <div className="vrbs-sheet" key={chapter} aria-live="polite">
                {chapter === 'glossaries' && (
                  <>
                    <div>
                      <div className="vrbs-sheet-head">
                        <h3 className="vrbs-sheet-title">Cardiology intake glossary</h3>
                        <span className="vrbs-sheet-meta">24 terms · Local</span>
                      </div>
                      <div className="vrbs-filter-row">
                        <input
                          type="text"
                          className="vrbs-filter-input"
                          placeholder="Filter terms or click any translation to copy…"
                          value={filterText}
                          onChange={(e) => setFilterText(e.target.value)}
                          aria-label="Filter glossary terms"
                        />
                      </div>
                      <ul className="vrbs-gloss-list">
                        {filteredTerms.map((t) => (
                          <li key={t.id} className={`vrbs-gloss-row${t.pinned ? ' is-pinned' : ''}`}>
                            <span className="vrbs-gloss-en">{t.en}</span>
                            <button
                              type="button"
                              className="vrbs-gloss-es"
                              title="Click to copy"
                              aria-label={`Copy translation ${t.es}`}
                              onClick={() => copyText(t.es)}
                            >
                              {t.es}
                            </button>
                            <button
                              type="button"
                              className={`vrbs-pin-btn${t.pinned ? ' pinned' : ''}`}
                              aria-pressed={t.pinned}
                              onClick={() => {
                                setTerms((prev) => prev.map((x) => (x.id === t.id ? { ...x, pinned: !x.pinned } : x)));
                                showToast(t.pinned ? `Unpinned “${t.en}”` : `Pinned “${t.en}”`);
                              }}
                            >
                              {t.pinned ? 'Pinned' : 'Pin'}
                            </button>
                          </li>
                        ))}
                        {filteredTerms.length === 0 && (
                          <li className="vrbs-gloss-empty">No matching terms in this local sheet.</li>
                        )}
                      </ul>
                    </div>
                    <div className="vrbs-sheet-footer">
                      <span>{pinnedCount} pinned to call view</span>
                      <span>Stored locally · Never recorded</span>
                    </div>
                  </>
                )}

                {chapter === 'notes' && (
                  <>
                    <div>
                      <div className="vrbs-sheet-head">
                        <h3 className="vrbs-sheet-title">{notesDistilled ? 'Structured bilingual call cues' : 'Pre-call scratchpad'}</h3>
                        <span className="vrbs-sheet-meta">{notesDistilled ? 'Distilled · Local' : 'Draft · Ephemeral'}</span>
                      </div>

                      {notesDistilled ? (
                        <div className="vrbs-sentence-box">
                          <p>
                            During cardiology intake, confirm{' '}
                            <button
                              type="button"
                              className={`vrbs-prism-pill${activeCueKey === 'consent' ? ' selected' : ''}`}
                              aria-pressed={activeCueKey === 'consent'}
                              onClick={() => setActiveCueKey('consent')}
                            >
                              informed consent
                            </button>{' '}
                            before discussing elevated{' '}
                            <button
                              type="button"
                              className={`vrbs-prism-pill${activeCueKey === 'bp' ? ' selected' : ''}`}
                              aria-pressed={activeCueKey === 'bp'}
                              onClick={() => setActiveCueKey('bp')}
                            >
                              blood pressure
                            </button>{' '}
                            readings or scheduling an{' '}
                            <button
                              type="button"
                              className={`vrbs-prism-pill${activeCueKey === 'outpatient' ? ' selected' : ''}`}
                              aria-pressed={activeCueKey === 'outpatient'}
                              onClick={() => setActiveCueKey('outpatient')}
                            >
                              outpatient
                            </button>{' '}
                            follow-up.
                          </p>

                          <div className="vrbs-spotlight" key={activeCueKey}>
                            <div>
                              <div className="vrbs-spot-kicker">{cue.kicker}</div>
                              <div className="vrbs-spot-title">{cue.title}</div>
                              <div className="vrbs-spot-sub">{cue.sub}</div>
                            </div>
                            <span className="vrbs-spot-meta">{cue.meta}</span>
                          </div>

                          <p className="vrbs-faded-whisper">
                            Interpreter notes remain strictly local to your workspace vault. Bidirectional links surface past phrasing automatically when a specialty tag matches.
                          </p>
                        </div>
                      ) : (
                        <div className="vrbs-ritual-stack">
                          {[
                            { n: 'Note 1', title: 'Dr. Rivera moves quickly on dosage changes — keep titration phrasing ready' },
                            { n: 'Note 2', title: 'Confirm informed consent before reviewing baseline blood pressure readings' },
                            { n: 'Note 3', title: 'Remind patient about one-week outpatient follow-up and referral slip' },
                          ].map((note) => (
                            <div key={note.n} className="vrbs-ritual-step vrbs-note-step">
                              <div className="vrbs-step-text-wrap">
                                <div className="vrbs-step-sub">{note.n}</div>
                                <div className="vrbs-step-title">{note.title}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="vrbs-sheet-footer">
                      <button
                        type="button"
                        className="vrbs-btn-dark"
                        onClick={() => {
                          setNotesDistilled((d) => !d);
                          showToast(notesDistilled ? 'Viewing rough notes' : 'Distilled into prismatic cues');
                        }}
                      >
                        {notesDistilled ? 'View rough notes' : 'Distill into call cues →'}
                      </button>
                      <span>Clears automatically at close</span>
                    </div>
                  </>
                )}

                {chapter === 'close' && (
                  <>
                    <div>
                      <div className="vrbs-sheet-head">
                        <h3 className="vrbs-sheet-title">Post-call quiet close</h3>
                        <span className="vrbs-sheet-meta">
                          {allDone ? 'Room closed · 0 bytes PHI' : `${doneCount} of 3 complete`}
                        </span>
                      </div>

                      <div className="vrbs-ritual-stack">
                        {closeSteps.map((step) => (
                          <button
                            key={step.key}
                            type="button"
                            className={`vrbs-ritual-step${closeChecks[step.key] ? ' done' : ''}`}
                            aria-pressed={closeChecks[step.key]}
                            onClick={() =>
                              setCloseChecks((prev) => ({ ...prev, [step.key]: !prev[step.key] }))
                            }
                          >
                            <span className="vrbs-step-text-wrap">
                              <span className="vrbs-step-title">{step.title}</span>
                              <span className="vrbs-step-sub">{step.sub}</span>
                            </span>
                            <span className="vrbs-ritual-orb" aria-hidden="true">
                              {closeChecks[step.key] ? '✓' : ''}
                            </span>
                          </button>
                        ))}
                      </div>

                      {allDone ? (
                        <div className="vrbs-spotlight">
                          <div>
                            <div className="vrbs-spot-kicker">Session closed cleanly</div>
                            <div className="vrbs-spot-title">Take a breath before your next call.</div>
                            <div className="vrbs-spot-sub">Next window opens in 20 minutes after your vocal pause.</div>
                          </div>
                          <span className="vrbs-spot-meta">0 bytes PHI</span>
                        </div>
                      ) : (
                        <p className="vrbs-faded-whisper">
                          Click any step or run the quiet close ritual below. Temporary call context clears from local memory immediately—never written to disk or cloud.
                        </p>
                      )}
                    </div>

                    <div className="vrbs-sheet-footer">
                      <button type="button" className="vrbs-btn-dark" onClick={runQuietClose}>
                        {allDone ? 'Reset quiet close' : 'Run quiet close ritual →'}
                      </button>
                      <span>Zero audio stored</span>
                    </div>
                  </>
                )}

                {chapter === 'rhythm' && (
                  <>
                    <div>
                      <div className="vrbs-sheet-head">
                        <h3 className="vrbs-sheet-title">Today’s quiet rhythm</h3>
                        <span className="vrbs-sheet-meta">Paced · UTC+6</span>
                      </div>
                      <div className="vrbs-rhythm-wrap">
                        <div className="vrbs-rhythm-row">
                          <div>
                            <div className="vrbs-rhythm-time">9:30 – 10:15</div>
                            <div className="vrbs-step-title">Cardiology Intake · Mercy General</div>
                          </div>
                          <span className="vrbs-rhythm-status">English ↔ Spanish</span>
                        </div>
                        <div className="vrbs-rhythm-row is-pause">
                          <div>
                            <div className="vrbs-rhythm-time">Vocal recovery</div>
                            <div className="vrbs-step-title vrbs-rhythm-pause-title">{pauseLen}-minute quiet recovery pause</div>
                          </div>
                          <span className="vrbs-rhythm-status">Protected</span>
                        </div>
                        <div className="vrbs-rhythm-row">
                          <div>
                            <div className="vrbs-rhythm-time">11:00 – 11:45</div>
                            <div className="vrbs-step-title">Pediatric Follow-Up · St. Jude</div>
                          </div>
                          <span className="vrbs-rhythm-status">Staged</span>
                        </div>
                        <div className="vrbs-rhythm-row is-pause">
                          <div>
                            <div className="vrbs-rhythm-time">12:00 – 1:00</div>
                            <div className="vrbs-step-title vrbs-rhythm-pause-title">Unplugged midday quiet hour</div>
                          </div>
                          <span className="vrbs-rhythm-status">Private</span>
                        </div>
                      </div>
                    </div>
                    <div className="vrbs-sheet-footer">
                      <button
                        type="button"
                        className="vrbs-btn-dark"
                        onClick={() => {
                          setRhythmExtraMin(rhythmExtraMin === 0 ? 10 : 0);
                          showToast(rhythmExtraMin === 0 ? 'Vocal pause extended to 30 minutes' : 'Vocal pause set to 20 minutes');
                        }}
                      >
                        {rhythmExtraMin === 0 ? 'Extend vocal pause (+10 min)' : 'Reset to 20 min pause'}
                      </button>
                      <span>No double-booking</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className={`vrbs-toast${toast ? ' show' : ''}`} role="status" aria-live="polite">
        {toast ?? ''}
      </div>
    </div>
  );
}
