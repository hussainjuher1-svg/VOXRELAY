import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import './catch-a-name.css';

interface Brief {
  id: string;
  tab: string;
  mood: 'honey' | 'mist' | 'blush' | 'sage';
  pair: string;
  dir: string;
  before: string;
  phrase: string;
  after: string;
  tr: string;
  rtl: boolean;
  glossary: string;
  topLines: string[];
  bottomLines: string[];
}

const BRIEFS: readonly Brief[] = [
  {
    id: 'cardiology',
    tab: 'Cardiology',
    mood: 'honey',
    pair: 'EN ↔ ES',
    dir: 'en → es',
    before: 'The patient will need to give ',
    phrase: 'informed consent',
    after: ' before the procedure.',
    tr: 'consentimiento informado',
    rtl: false,
    glossary: 'Cardiology glossary',
    topLines: [
      'St. Jude Outpatient Cardiology · Pre-session brief',
      'Atrial fibrillation · fibrilación auricular',
      'Confirm calm register before reviewing dosage list',
    ],
    bottomLines: [
      'Baseline reading 116/74 · follow-up window 1 week',
      'Outpatient referral · remisión ambulatoria',
      'Saved terms remain strictly inside this browser',
    ],
  },
  {
    id: 'legal',
    tab: 'Legal',
    mood: 'mist',
    pair: 'EN ↔ DE',
    dir: 'en → de',
    before: 'Both counsel agreed to speak ',
    phrase: 'without prejudice',
    after: ' during settlement.',
    tr: 'ohne Präjudiz',
    rtl: false,
    glossary: 'Legal glossary',
    topLines: [
      'Civil Exhibit B-14 · Confidentiality rule verified',
      'Binding stipulation · verbindliche Vereinbarung',
      'Hold neutral cadence across consecutive turns',
    ],
    bottomLines: [
      'Deposition opening · zero meeting bots or capture',
      'Einwilligung · formal written consent on record',
      'Local terminology synced privately to your desk',
    ],
  },
  {
    id: 'intake',
    tab: 'Intake',
    mood: 'blush',
    pair: 'EN ↔ FR',
    dir: 'en → fr',
    before: 'Confirm the patient’s ',
    phrase: 'blood pressure',
    after: ' reading before triage.',
    tr: 'tension artérielle',
    rtl: false,
    glossary: 'Intake glossary',
    topLines: [
      'Clinic Triage Intake · Plain-register check',
      'Resting pulse · fréquence cardiaque au repos',
      'Verify preferred name and pronouns before unmute',
    ],
    bottomLines: [
      'Medication history · antécédents médicamenteux',
      'Zero cloud transcripts · local browser vault only',
      'Wipe scratchpad on close; keep reusable terms',
    ],
  },
  {
    id: 'consult',
    tab: 'Consult',
    mood: 'sage',
    pair: 'EN ↔ AR',
    dir: 'en → ar',
    before: 'Schedule the ',
    phrase: 'outpatient follow-up',
    after: ' one week after review.',
    tr: 'المتابعة في العيادة الخارجية',
    rtl: true,
    glossary: 'Consult glossary',
    topLines: [
      'Oncology Review Consult · Redacted briefing pack',
      'الموافقة المستنيرة · informed consent verified',
      'Pause two seconds before lab values and dates',
    ],
    bottomLines: [
      'ضغط الدم الشرياني · baseline vitals confirmed',
      'Private terminology stays strictly on your machine',
      'Calm preparation · human judgment first',
    ],
  },
];

interface GlossaryEntry {
  src: string;
  tr: string;
  pair: string;
  rtl: boolean;
}

const SEED_ENTRIES: GlossaryEntry[] = [
  { src: 'atrial fibrillation', tr: 'fibrilación auricular', pair: 'EN ↔ ES', rtl: false },
  { src: 'remisión ambulatoria', tr: 'outpatient referral', pair: 'ES ↔ EN', rtl: false },
  { src: 'sous toutes réserves', tr: 'without prejudice', pair: 'FR ↔ EN', rtl: false },
];

const BASE_TERMS = 22;
const CYCLE_MS = 6500;
const SWAP_MS = 260;

type SaveState = 'idle' | 'saving' | 'saved';
type StatusTone = 'live' | 'caught' | 'filed';

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

function isArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

export function CatchANameStage() {
  const sectionRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const timersRef = useRef<number[]>([]);

  const reduced = useReducedMotion();
  const [idx, setIdx] = useState(0);
  const [shownIdx, setShownIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined');
  // Reduced motion rests on the caught state from first paint.
  const [caught, setCaught] = useState(reduced);
  const [swept, setSwept] = useState(reduced);
  const [locked, setLocked] = useState(reduced);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [status, setStatus] = useState<{ tone: StatusTone; text: string }>({
    tone: reduced ? 'caught' : 'live',
    text: reduced ? 'Phrase caught' : 'Live cue',
  });
  const [entries, setEntries] = useState<GlossaryEntry[]>(SEED_ENTRIES);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tickKey, setTickKey] = useState(0);
  const [indicator, setIndicator] = useState<{ width: number; x: number } | null>(null);

  const brief = BRIEFS[idx];
  const shownBrief = BRIEFS[shownIdx];
  const termCount = BASE_TERMS + entries.length;

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.2 });
    io.observe(node);
    return () => io.disconnect();
  }, []);

  const startProgress = useCallback((ms: number) => {
    const fill = progressRef.current;
    if (!fill) return;
    fill.style.transition = 'none';
    fill.style.width = '0%';
    void fill.offsetWidth;
    if (ms > 0) {
      fill.style.transition = `width ${ms}ms linear`;
      fill.style.width = '100%';
    }
  }, []);

  const reveal = useCallback(() => {
    setSwept(true);
    setCaught(true);
    setLocked(true);
    setStatus({ tone: 'caught', text: 'Phrase caught' });
  }, []);

  // Brief swap + auto-cycle sequence. The content swap is always scheduled
  // (manual tab clicks included); the timed sweep/reveal/advance only run
  // while playing, in view, and with motion allowed.
  useEffect(() => {
    const timers = timersRef.current;
    const schedule = (fn: () => void, ms: number) => {
      timers.push(window.setTimeout(fn, ms));
    };
    schedule(() => {
      setShownIdx(idx);
      if (!reduced) {
        setCaught(false);
        setSwept(false);
        setLocked(false);
        setSaveState(savedIds.includes(BRIEFS[idx].id) ? 'saved' : 'idle');
        setStatus({ tone: 'live', text: 'Live cue' });
      }
      if (playing && inView && !reduced) startProgress(CYCLE_MS);
      else startProgress(0);
    }, SWAP_MS);
    if (playing && inView && !reduced) {
      schedule(() => setSwept(true), SWAP_MS + 850);
      schedule(reveal, SWAP_MS + 1900);
      schedule(() => setIdx((i) => (i + 1) % BRIEFS.length), SWAP_MS + CYCLE_MS);
    }
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      startProgress(0);
    };
    // savedIds is read at swap time; including it would restart the cycle
    // whenever a term is filed, which the reference does not do.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, playing, inView, reduced, startProgress, reveal]);

  // Sliding spring pill: measure the active tab after every brief change.
  useLayoutEffect(() => {
    const dock = dockRef.current;
    const active = tabRefs.current[idx];
    if (!dock || !active) return;
    setIndicator({ width: active.offsetWidth, x: active.offsetLeft - 4 });
  }, [idx, shownIdx]);

  useEffect(() => {
    const onResize = () => {
      const dock = dockRef.current;
      const active = tabRefs.current[idx];
      if (!dock || !active) return;
      setIndicator({ width: active.offsetWidth, x: active.offsetLeft - 4 });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [idx]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  const catchPhrase = () => {
    if (caught) return;
    setPlaying(false);
    reveal();
  };

  const saveToGlossary = () => {
    if (!caught) reveal();
    if (savedIds.includes(brief.id)) {
      setDrawerOpen(true);
      return;
    }
    setSaveState('saving');
    setStatus({ tone: 'live', text: 'Filing locally' });
    const timer = window.setTimeout(() => {
      setSavedIds((prev) => [...prev, brief.id]);
      setEntries((prev) => [{ src: brief.phrase, tr: brief.tr, pair: brief.pair, rtl: brief.rtl }, ...prev]);
      setSaveState('saved');
      setLocked(false);
      setStatus({ tone: 'filed', text: 'Filed locally' });
      setTickKey((k) => k + 1);
    }, 440);
    timersRef.current.push(timer);
  };

  const removeEntry = (entryIdx: number) => {
    const removed = entries[entryIdx];
    if (!removed) return;
    setEntries((prev) => prev.filter((_, i) => i !== entryIdx));
    const match = BRIEFS.find((b) => b.phrase === removed.src);
    if (match) {
      setSavedIds((prev) => prev.filter((id) => id !== match.id));
      if (match.id === brief.id) {
        setSaveState('idle');
        setStatus({ tone: 'live', text: 'Live cue' });
      }
    }
  };

  return (
    <section
      ref={sectionRef}
      id="capture"
      className="cn-capture"
      aria-labelledby="cn-heading"
    >
      <div className="cn-inner">
        <svg className="cn-hero-arc" viewBox="0 0 920 220" fill="none" aria-hidden="true">
          <path d="M 40 218 Q 460 -36 880 218" stroke="rgba(23,22,20,0.065)" stroke-width="1" />
        </svg>

        <header className="cn-hero">
          <div className="cn-emblem" aria-hidden="true">
            <svg viewBox="0 0 20 20">
              <path d="M4.2 11.4C5.8 8.2 7.5 8.2 9.1 11.2C10.6 13.8 12.1 13.6 13.4 10.6" stroke="#C65335" stroke-width="1.7" stroke-linecap="round" />
              <circle cx="15.2" cy="6.6" r="1.6" fill="#D8A24A" />
            </svg>
          </div>
          <div className="cn-eyebrow">Private terminology</div>
          <h2 id="cn-heading" className="cn-headline">
            Catch a name. <span className="cn-keep-accent">Keep it.</span>
          </h2>
          <p className="cn-lead">
            One click pulls an unfamiliar phrase straight from your brief into your private desk glossary.
          </p>
        </header>

        <div className="cn-canvas" data-mood={shownBrief.mood} aria-label="Interactive phrase catcher">
          <div className="cn-aura cn-aura--1" aria-hidden="true" />
          <div className="cn-aura cn-aura--2" aria-hidden="true" />

          <div className="cn-sheet">
            <div className="cn-progress-rail" aria-hidden="true">
              <div className="cn-progress-fill" ref={progressRef} />
            </div>

            <div className="cn-sheet-head">
              <div className="cn-head-left">
                <span className="cn-ctx-name">{shownBrief.tab}</span>
                <span className="cn-pair-pill">{shownBrief.pair}</span>
              </div>
              <div className={`cn-status${status.tone === 'caught' ? ' cn-status--caught' : ''}${status.tone === 'filed' ? ' cn-status--filed' : ''}`}>
                <span className="cn-s-dot" aria-hidden="true" />
                <span>{status.text}</span>
              </div>
            </div>

            <div className={`cn-aperture${locked ? ' cn-focus-locked' : ''}`}>
              <div className="cn-film-layer" aria-hidden="true">
                <div className="cn-film-band cn-film-band--top">
                  <div key={`top-${shownIdx}`} className={`cn-film-track${!playing ? ' cn-paused' : ''}`}>
                    {[...shownBrief.topLines, ...shownBrief.topLines].map((line, i) => (
                      <span key={`t-${i}`} className={`cn-film-line${isArabic(line) ? ' cn-film-line--ar' : ''}`}>
                        {line}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="cn-film-band cn-film-band--bottom">
                  <div key={`bottom-${shownIdx}`} className={`cn-film-track cn-film-track--rev${!playing ? ' cn-paused' : ''}`}>
                    {[...shownBrief.bottomLines, ...shownBrief.bottomLines].map((line, i) => (
                      <span key={`b-${i}`} className={`cn-film-line${isArabic(line) ? ' cn-film-line--ar' : ''}`}>
                        {line}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className={`cn-focus-zone${shownIdx !== idx ? ' cn-out' : ''}`}>
                <p className="cn-sentence">
                  {shownBrief.before}
                  <span
                    className={`cn-hl-word${swept ? ' cn-sweep' : ''}${caught ? ' cn-caught' : ''}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`Catch phrase: ${shownBrief.phrase}`}
                    onClick={catchPhrase}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        catchPhrase();
                      }
                    }}
                  >
                    {shownBrief.phrase}
                  </span>
                  {shownBrief.after}
                </p>

                <div className="cn-slip-wrap">
                  <div className={`cn-slip${caught ? ' cn-open' : ''}`} role="status" aria-live="polite">
                    <span className="cn-slip-dir">{shownBrief.dir}</span>
                    <span className={`cn-slip-text${shownBrief.rtl ? ' cn-slip-text--rtl' : ''}`}>
                      {shownBrief.tr}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="cn-sheet-foot">
              <button
                type="button"
                className={`cn-save-btn${saveState === 'saving' ? ' cn-saving' : ''}${saveState === 'saved' ? ' cn-saved' : ''}`}
                onClick={saveToGlossary}
              >
                {saveState === 'saving' ? (
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <circle cx="8" cy="8" r="5" stroke-dasharray="12 10" />
                  </svg>
                ) : saveState === 'saved' ? (
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <polyline points="3 8.4 6.5 11.8 13 4.6" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M8 3v10M3 8h10" />
                  </svg>
                )}
                <span>{saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved to glossary' : 'Save to glossary'}</span>
              </button>

              <button type="button" className="cn-count-chip" onClick={() => setDrawerOpen(true)}>
                <span>{shownBrief.glossary}</span>
                <span aria-hidden="true">·</span>
                <span>
                  <span className="cn-odometer">
                    <span key={tickKey} className={`cn-odo-val${tickKey > 0 ? ' cn-tick' : ''}`}>
                      {termCount}
                    </span>
                  </span>{' '}
                  terms
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="cn-controls-bar">
          <div ref={dockRef} className="cn-seg-dock" role="tablist" aria-label="Sample briefs">
            {indicator && (
              <div
                className="cn-seg-indicator"
                aria-hidden="true"
                style={{ width: indicator.width, transform: `translateX(${indicator.x}px)` }}
              />
            )}
            {BRIEFS.map((b, i) => (
              <button
                key={b.id}
                type="button"
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                role="tab"
                aria-selected={i === idx}
                className={`cn-tab-btn${i === idx ? ' cn-active' : ''}`}
                onClick={() => setIdx(i)}
              >
                {b.tab}
              </button>
            ))}
          </div>
          <button type="button" className="cn-cycle-btn" onClick={() => setPlaying((p) => !p)}>
            {playing ? 'Pause' : 'Play'}
          </button>
        </div>
      </div>

      <div className={`cn-drawer-bg${drawerOpen ? ' cn-open' : ''}`} onClick={() => setDrawerOpen(false)} aria-hidden="true" />
      <aside
        className={`cn-drawer${drawerOpen ? ' cn-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Desk glossary"
        aria-hidden={!drawerOpen}
      >
        <div className="cn-drawer-head">
          <h2>Desk glossary</h2>
          <button type="button" className="cn-drawer-close" onClick={() => setDrawerOpen(false)}>
            Close
          </button>
        </div>
        <div className="cn-drawer-list">
          {entries.length === 0 ? (
            <p className="cn-drawer-empty">No terms yet — catch a phrase to file it here.</p>
          ) : (
            entries.map((entry, i) => (
              <div className="cn-d-row" key={`${entry.src}-${entry.tr}-${i}`}>
                <div>
                  <span className="cn-d-src">{entry.src}</span>
                  <span className={`cn-d-tr${entry.rtl ? ' cn-d-tr--rtl' : ''}`}>{entry.tr}</span>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span className="cn-d-pair">{entry.pair}</span>
                  <br />
                  <button type="button" className="cn-d-rm" onClick={() => removeEntry(i)}>
                    Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </section>
  );
}
