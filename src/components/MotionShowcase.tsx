import { useEffect, useRef, useState } from 'react';
import './motion-showcase.css';

/* ==========================================================================
   Motion Showcase — single-surface 2-row choreographed computer-use stages.
   Ported from voxrelay_extraordinary_material_motion_study.html:
   1. Full-width golden-olive brief + morphing checklist (wide)
   2. Periwinkle linked terms, glossary docked below (left half)
   3. Apricot paper highlight sweep + save cue (right half)
   Each stage has a bottom-right Play/Pause button; reduced-motion renders
   static resting states and hides the buttons.
   ========================================================================== */

interface Timeline {
  paused: boolean;
  timers: number[];
  clear: () => void;
  at: (ms: number, fn: () => void) => void;
  start: () => void;
  setPaused: (v: boolean) => void;
}

function createTimeline(runFn: (t: Timeline) => void): Timeline {
  const ctrl: Timeline = {
    paused: false,
    timers: [],
    clear() {
      this.timers.forEach((id) => window.clearTimeout(id));
      this.timers = [];
    },
    at(ms, fn) {
      const id = window.setTimeout(() => {
        if (!ctrl.paused) fn();
      }, ms);
      ctrl.timers.push(id);
    },
    start() {
      this.clear();
      if (!ctrl.paused) runFn(ctrl);
    },
    setPaused(val) {
      this.paused = val;
      if (val) this.clear();
      else this.start();
    },
  };
  return ctrl;
}

function moveCursorTo(
  stageEl: HTMLElement,
  cursorEl: HTMLElement,
  targetEl: HTMLElement,
  alignX = 0.5,
  alignY = 0.5,
) {
  const sRect = stageEl.getBoundingClientRect();
  const tRect = targetEl.getBoundingClientRect();
  const x = tRect.left - sRect.left + tRect.width * alignX - 4;
  const y = tRect.top - sRect.top + tRect.height * alignY - 3;
  cursorEl.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

function positionToolbarAbove(sceneEl: HTMLElement, toolbarEl: HTMLElement, targetEl: HTMLElement) {
  const pRect = sceneEl.getBoundingClientRect();
  const tRect = targetEl.getBoundingClientRect();
  const tbWidth = toolbarEl.offsetWidth || 190;
  const left = Math.max(12, Math.min(pRect.width - tbWidth - 12, tRect.left - pRect.left + tRect.width / 2 - tbWidth / 2));
  const top = tRect.top - pRect.top - 44;
  toolbarEl.style.left = `${Math.round(left)}px`;
  toolbarEl.style.top = `${Math.round(top)}px`;
}

function triggerClickFX(cursorEl: HTMLElement) {
  cursorEl.classList.add('ms-cursor--pressing');
  cursorEl.classList.remove('ms-cursor--ripple');
  void cursorEl.offsetWidth;
  cursorEl.classList.add('ms-cursor--ripple');
  window.setTimeout(() => cursorEl.classList.remove('ms-cursor--pressing'), 150);
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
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

function useStageVisibility(stageRef: React.RefObject<HTMLDivElement | null>, ctrlRef: React.RefObject<Timeline | null>, reduced: boolean, setPaused: (v: boolean) => void) {
  useEffect(() => {
    if (reduced || typeof IntersectionObserver === 'undefined') return;
    const el = stageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting) {
          setPaused(false);
          ctrlRef.current?.setPaused(false);
        } else {
          setPaused(true);
          ctrlRef.current?.setPaused(true);
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [stageRef, ctrlRef, reduced, setPaused]);
}

const PAUSE_ICON = (
  <svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
    <rect x="2.5" y="2" width="3" height="10" rx="1" />
    <rect x="8.5" y="2" width="3" height="10" rx="1" />
  </svg>
);

const PLAY_ICON = (
  <svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
    <path d="M4 2.5L11.5 7L4 11.5V2.5Z" />
  </svg>
);

function StageButton({ paused, onToggle, label }: { paused: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      className="ms-stage-btn"
      onClick={onToggle}
      aria-label={paused ? `Play ${label}` : `Pause ${label}`}
      aria-pressed={paused}
    >
      {paused ? PLAY_ICON : PAUSE_ICON}
    </button>
  );
}

function Cursor({ innerRef }: { innerRef: React.RefObject<HTMLDivElement | null> }) {
  return (
    <div className="ms-cursor" ref={innerRef} aria-hidden="true">
      <span className="ms-ripple" />
      <svg className="ms-cursor__svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M5.5 3.2L18.8 11.4L12.6 13.1L9.8 19.2L5.5 3.2Z"
          fill="#151514"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
      <svg className="ms-cursor__ibeam" viewBox="0 0 14 22" fill="none" aria-hidden="true">
        <path d="M3 2H11M3 20H11M7 2V20" stroke="#151514" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </div>
  );
}

/* ================= Stage 1: brief + morphing checklist ================= */

type Phase = 'scroll' | 'morph' | 'check' | 'settle';
type PopoverState = 'hidden' | 'pill' | 'expanded';

const TASKS: ReadonlyArray<{ text: string; tags: ReadonlyArray<{ label: string; tone: 'stone' | 'plum' | 'amber' }> }> = [
  {
    text: 'Confirm headset microphone level',
    tags: [
      { label: '@Local', tone: 'stone' },
      { label: 'Audio', tone: 'plum' },
      { label: 'Ready', tone: 'amber' },
    ],
  },
  {
    text: 'Stage Cardiology EN ↔ ES glossary',
    tags: [
      { label: '24 terms', tone: 'stone' },
      { label: 'Cardiology', tone: 'plum' },
    ],
  },
  {
    text: 'Lock local-only desk & UTC offset',
    tags: [
      { label: 'Zero upload', tone: 'stone' },
      { label: '14:00 UTC', tone: 'amber' },
    ],
  },
];

const ALL_DONE: ReadonlySet<number> = new Set([0, 1, 2]);

function BriefStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const ctrlRef = useRef<Timeline | null>(null);
  const [phase, setPhase] = useState<Phase>('scroll');
  const [popover, setPopover] = useState<PopoverState>('hidden');
  const [topPills, setTopPills] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  const [flash, setFlash] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const stage = stageRef.current;
    const cursor = cursorRef.current;
    if (!stage || !cursor) return;
    const circles = Array.from(stage.querySelectorAll<HTMLElement>('.ms-task-circle'));

    const markDone = (i: number) => {
      setDone((prev) => new Set(prev).add(i));
      setFlash(i);
      window.setTimeout(() => setFlash((f) => (f === i ? null : f)), 520);
    };
    const moveToCircle = (i: number) => {
      if (circles[i]) moveCursorTo(stage, cursor, circles[i], 0.5, 0.5);
    };

    const ctrl = createTimeline((t) => {
      setScrolled(false);
      setPopover('hidden');
      setTopPills(false);
      cursor.classList.remove('ms-cursor--visible', 'ms-cursor--pressing', 'ms-cursor--ripple');
      setDone(new Set());
      setFlash(null);
      setPhase('scroll');

      t.at(350, () => setScrolled(true));
      t.at(1550, () => {
        setPhase('morph');
        setPopover('pill');
      });
      t.at(2150, () => setPopover('expanded'));
      t.at(2950, () => {
        setPhase('check');
        moveToCircle(0);
        cursor.classList.add('ms-cursor--visible');
      });
      t.at(3600, () => {
        triggerClickFX(cursor);
        markDone(0);
      });
      t.at(4200, () => moveToCircle(1));
      t.at(4850, () => {
        triggerClickFX(cursor);
        markDone(1);
      });
      t.at(5450, () => moveToCircle(2));
      t.at(6100, () => {
        triggerClickFX(cursor);
        markDone(2);
      });
      t.at(6950, () => {
        setPhase('settle');
        cursor.classList.remove('ms-cursor--visible');
        setPopover('pill');
      });
      t.at(7550, () => {
        setPopover('hidden');
        setScrolled(false);
        setTopPills(true);
      });
      t.at(10600, () => t.start());
    });
    ctrlRef.current = ctrl;
    return () => ctrl.clear();
  }, [reduced]);

  useStageVisibility(stageRef, ctrlRef, reduced, setPaused);

  const toggle = () => {
    const next = !paused;
    setPaused(next);
    ctrlRef.current?.setPaused(next);
  };

  const effDone = reduced ? ALL_DONE : done;
  const effTopPills = reduced ? true : topPills;
  const effPhase = reduced ? 'settle' : phase;

  return (
    <section className="ms-card ms-card--wide" aria-labelledby="ms-brief-heading">
      <div className="ms-stage" ref={stageRef}>
        <div className="ms-bokeh ms-bokeh--gold" aria-hidden="true" />

        <div className="ms-doc-shell">
          <div className={`ms-doc-top-pills${effTopPills ? ' ms-doc-top-pills--visible' : ''}`}>
            <span className="ms-doc-meta-pill">Cardiology brief</span>
            <span className="ms-doc-meta-pill">EN ↔ ES</span>
          </div>

          <div className="ms-doc-card">
            <div className="ms-doc-scroll-track" ref={trackRef} style={{ transform: scrolled ? 'translateY(-155px)' : undefined }}>
              <div className="ms-doc-section-head">Context</div>
              <p className="ms-doc-bullet">
                Outpatient cardiology follow-up, 14:00 UTC. Consecutive mode with patient &amp; attending clinician.
              </p>
              <p className="ms-doc-bullet">
                Focus on medication adherence, <span className="ms-doc-term-inline">informed consent</span>, and dosage adjustments.
              </p>

              <div className="ms-doc-section-head">Terminology Watchlist</div>
              <p className="ms-doc-bullet">
                Blood pressure — <span className="ms-doc-term-inline">presión arterial</span> (baseline 116/74).
              </p>
              <p className="ms-doc-bullet">
                Atrial fibrillation — <span className="ms-doc-term-inline">fibrilación auricular</span>.
              </p>
              <p className="ms-doc-bullet">
                Outpatient referral — <span className="ms-doc-term-inline">remisión ambulatoria</span>.
              </p>

              <div className="ms-doc-section-head">Pre-Session Protocol</div>
              <p className="ms-doc-bullet">Confirm headset gain and quiet room acoustics before unmuting.</p>
              <p className="ms-doc-bullet">Keep notes strictly inside browser local vault — zero cloud upload.</p>

              <div className="ms-doc-section-head">Closing &amp; Handoff</div>
              <p className="ms-doc-bullet">Verify follow-up window (1 week post-echocardiogram) in plain register.</p>
              <p className="ms-doc-bullet">Wipe session scratchpad on close; keep reusable terms in desk glossary.</p>
            </div>
          </div>

          <div
            className={`ms-tasks-popover${popover === 'pill' ? ' ms-tasks-popover--pill' : ''}${popover === 'expanded' ? ' ms-tasks-popover--expanded' : ''}`}
            aria-label="Pre-call tasks"
          >
            <div className="ms-tasks-header">
              <span>Before you unmute</span>
              <span className="ms-tasks-sub-badge">Local</span>
            </div>
            <div className="ms-tasks-list">
              {TASKS.map((task, idx) => (
                <button
                  key={task.text}
                  type="button"
                  className={`ms-task-row${effDone.has(idx) ? ' ms-task-row--done' : ''}${flash === idx ? ' ms-task-row--just-checked' : ''}`}
                  onClick={() =>
                    setDone((prev) => {
                      const next = new Set(prev);
                      if (next.has(idx)) next.delete(idx);
                      else next.add(idx);
                      return next;
                    })
                  }
                >
                  <span className="ms-task-circle" aria-hidden="true">
                    <svg viewBox="0 0 12 12">
                      <path d="M2.2 6.4L4.8 9L9.8 3.2" />
                    </svg>
                  </span>
                  <span className="ms-task-body">
                    <span className="ms-task-text">{task.text}</span>
                    <span className="ms-task-tags">
                      {task.tags.map((tag) => (
                        <span key={tag.label} className={`ms-mini-tag ms-mini-tag--${tag.tone}`}>
                          {tag.label}
                        </span>
                      ))}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <Cursor innerRef={cursorRef} />
        <StageButton paused={paused} onToggle={toggle} label="stage 1" />
      </div>

      <div className="ms-meta">
        <div>
          <h2 id="ms-brief-heading">Notes that keep up with the brief</h2>
          <p>Checklists morph smoothly beside each brief, tick off before you unmute, and tuck away so your notes stay unobstructed.</p>
        </div>
        <div className="ms-phase-pills" aria-label="Animation phases">
          {(['scroll', 'morph', 'check', 'settle'] as Phase[]).map((p) => (
            <span key={p} className={`ms-phase-pill${effPhase === p ? ' ms-phase-pill--active' : ''}`}>
              {p === 'scroll' ? 'Scroll' : p === 'morph' ? 'Morph' : p === 'check' ? 'Check' : 'Settle'}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ================= Stage 2: linked terms ================= */

type TermKey = 'consent' | 'prejudice';

const TERM_MAP: Record<TermKey, { pair: string; word: string; note: string }> = {
  consent: { pair: 'EN ↔ ES · Cardiology', word: 'consentimiento informado', note: 'Linked to Cardiology #408' },
  prejudice: { pair: 'EN ↔ FR · Deposition', word: 'sous toutes réserves', note: 'Linked to Civil Exhibit B-14' },
};

function TermsStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const pill1Ref = useRef<HTMLButtonElement>(null);
  const pill2Ref = useRef<HTMLButtonElement>(null);
  const pinRef = useRef<HTMLButtonElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const ctrlRef = useRef<Timeline | null>(null);
  const [activeTerm, setActiveTerm] = useState<TermKey | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const stage = stageRef.current;
    const cursor = cursorRef.current;
    if (!stage || !cursor) return;

    const showTerm = (key: TermKey) => {
      setActiveTerm(key);
      setCardOpen(true);
      setPinned(false);
    };

    const ctrl = createTimeline((t) => {
      setActiveTerm(null);
      setCardOpen(false);
      setPinned(false);
      cursor.classList.remove('ms-cursor--visible');

      t.at(400, () => {
        if (pill1Ref.current) moveCursorTo(stage, cursor, pill1Ref.current, 0.5, 0.55);
        cursor.classList.add('ms-cursor--visible');
      });
      t.at(1150, () => {
        triggerClickFX(cursor);
        showTerm('consent');
      });
      t.at(2150, () => {
        if (pinRef.current) moveCursorTo(stage, cursor, pinRef.current, 0.5, 0.5);
      });
      t.at(2850, () => {
        triggerClickFX(cursor);
        setPinned(true);
      });
      t.at(4100, () => {
        if (pill2Ref.current) moveCursorTo(stage, cursor, pill2Ref.current, 0.5, 0.55);
      });
      t.at(4850, () => {
        triggerClickFX(cursor);
        showTerm('prejudice');
      });
      t.at(6800, () => {
        cursor.classList.remove('ms-cursor--visible');
        setCardOpen(false);
        setActiveTerm(null);
      });
      t.at(8100, () => t.start());
    });
    ctrlRef.current = ctrl;
    return () => ctrl.clear();
  }, [reduced]);

  useStageVisibility(stageRef, ctrlRef, reduced, setPaused);

  const toggle = () => {
    const next = !paused;
    setPaused(next);
    ctrlRef.current?.setPaused(next);
  };

  const effTerm = reduced ? 'consent' : activeTerm;
  const effOpen = reduced ? true : cardOpen;
  const effPinned = reduced ? true : pinned;
  const term = effTerm ? TERM_MAP[effTerm] : TERM_MAP.consent;

  return (
    <section className="ms-card" aria-labelledby="ms-terms-heading">
      <div className="ms-stage" ref={stageRef}>
        <div className="ms-bokeh ms-bokeh--periwinkle" aria-hidden="true" />

        <div className="ms-bl-stack">
          <div className="ms-bl-doc">
            <div className="ms-bl-doc-header">
              <span>Intake brief</span>
              <span>2 linked terms</span>
            </div>
            Confirm{' '}
            <button
              type="button"
              ref={pill1Ref}
              className={`ms-bl-pill${effTerm === 'consent' ? ' ms-bl-pill--active' : ''}`}
              onClick={() => {
                setActiveTerm('consent');
                setCardOpen(true);
                setPinned(false);
              }}
            >
              informed consent
            </button>{' '}
            prior to intake, keep phrasing{' '}
            <button
              type="button"
              ref={pill2Ref}
              className={`ms-bl-pill ms-bl-pill--alt${effTerm === 'prejudice' ? ' ms-bl-pill--active' : ''}`}
              onClick={() => {
                setActiveTerm('prejudice');
                setCardOpen(true);
                setPinned(false);
              }}
            >
              without prejudice
            </button>
            , and verify baseline readings calmly.
          </div>

          <div className={`ms-bl-connector${effOpen ? ' ms-bl-connector--open' : ''}`} aria-hidden="true">
            <span />
          </div>

          <div className={`ms-bl-float-card${effOpen ? ' ms-bl-float-card--open' : ''}`}>
            <div className="ms-bl-float-top">
              <span>{term.pair}</span>
              <span>Local vault</span>
            </div>
            <div className="ms-bl-float-word">{term.word}</div>
            <div className="ms-bl-float-foot">
              <span>{term.note}</span>
              <button
                type="button"
                ref={pinRef}
                className={`ms-bl-pin-btn${effPinned ? ' ms-bl-pin-btn--pinned' : ''}`}
                onClick={() => setPinned((p) => !p)}
              >
                {effPinned ? '✓ Pinned' : '+ Pin term'}
              </button>
            </div>
          </div>
        </div>

        <Cursor innerRef={cursorRef} />
        <StageButton paused={paused} onToggle={toggle} label="stage 2" />
      </div>

      <div className="ms-meta">
        <div>
          <h3 id="ms-terms-heading">Terms that point back</h3>
          <p>Click any highlighted phrase to reveal its paired glossary entry cleanly below without obscuring your brief.</p>
        </div>
      </div>
    </section>
  );
}

/* ================= Stage 3: clean paper ================= */

function PaperStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLSpanElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const saveBtnRef = useRef<HTMLButtonElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const ctrlRef = useRef<Timeline | null>(null);
  const [swept, setSwept] = useState(false);
  const [toolbarOpen, setToolbarOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveActive, setSaveActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const stage = stageRef.current;
    const scene = sceneRef.current;
    const highlight = highlightRef.current;
    const toolbar = toolbarRef.current;
    const cursor = cursorRef.current;
    if (!stage || !scene || !highlight || !toolbar || !cursor) return;

    const ctrl = createTimeline((t) => {
      setSwept(false);
      setToolbarOpen(false);
      setSaveActive(false);
      setSaved(false);
      cursor.classList.remove('ms-cursor--visible', 'ms-cursor--ibeam');

      t.at(450, () => {
        positionToolbarAbove(scene, toolbar, highlight);
        moveCursorTo(stage, cursor, highlight, 0.03, 0.55);
        cursor.classList.add('ms-cursor--visible', 'ms-cursor--ibeam');
      });
      t.at(1050, () => {
        moveCursorTo(stage, cursor, highlight, 0.97, 0.55);
        setSwept(true);
      });
      t.at(1950, () => {
        cursor.classList.remove('ms-cursor--ibeam');
        setToolbarOpen(true);
      });
      t.at(2550, () => {
        if (saveBtnRef.current) moveCursorTo(stage, cursor, saveBtnRef.current, 0.5, 0.5);
      });
      t.at(3250, () => {
        triggerClickFX(cursor);
        setSaveActive(true);
        setSaved(true);
      });
      t.at(4350, () => {
        setToolbarOpen(false);
        cursor.classList.remove('ms-cursor--visible');
      });
      t.at(6700, () => t.start());
    });
    ctrlRef.current = ctrl;
    return () => ctrl.clear();
  }, [reduced]);

  useStageVisibility(stageRef, ctrlRef, reduced, setPaused);

  const toggle = () => {
    const next = !paused;
    setPaused(next);
    ctrlRef.current?.setPaused(next);
  };

  const effSwept = reduced ? true : swept;
  const effSaved = reduced ? true : saved;

  return (
    <section className="ms-card" aria-labelledby="ms-paper-heading">
      <div className="ms-stage" ref={stageRef}>
        <div className="ms-bokeh ms-bokeh--apricot" aria-hidden="true" />

        <div className="ms-paper-scene" ref={sceneRef}>
          <div ref={toolbarRef} className={`ms-select-toolbar${toolbarOpen ? ' ms-select-toolbar--open' : ''}`}>
            <span className="ms-tb-item">Plain register</span>
            <button
              type="button"
              ref={saveBtnRef}
              className={`ms-tb-item${saveActive ? ' ms-tb-item--active' : ''}`}
              onClick={() => {
                setSaved(true);
                setSaveActive(true);
              }}
            >
              + Save cue
            </button>
          </div>

          <div className="ms-paper-sheet">
            <div className="ms-paper-kicker">Register note</div>
            <h4>Four registers: what shifts between clinic and court</h4>
            <p className="ms-paper-body">
              Pick out one unfamiliar term inside a crowded sentence and{' '}
              <span ref={highlightRef} className={`ms-sweep-highlight${effSwept ? ' ms-sweep-highlight--swept' : ''}`}>
                hold its exact tone calmly.
              </span>{' '}
              Good prep filters clutter so the room gets your full attention.
            </p>
            <div className="ms-paper-footer-bar">
              <span className="ms-paper-register-tag">Local focus sheet</span>
              <span className={`ms-paper-saved-pill${effSaved ? ' ms-paper-saved-pill--visible' : ''}`}>
                ✓ Saved to desk cues
              </span>
            </div>
          </div>
        </div>

        <Cursor innerRef={cursorRef} />
        <StageButton paused={paused} onToggle={toggle} label="stage 3" />
      </div>

      <div className="ms-meta">
        <div>
          <h3 id="ms-paper-heading">Clean paper, no chrome</h3>
          <p>Sweep across any phrase on calm cotton paper to highlight register cues and save them in one click.</p>
        </div>
      </div>
    </section>
  );
}

export function MotionShowcase() {
  return (
    <section className="ms-root" id="desk-index" aria-label="Motion showcase">
      <div className="ms-container">
        <div className="ms-grid">
          <BriefStage />
          <TermsStage />
          <PaperStage />
        </div>
      </div>
    </section>
  );
}
