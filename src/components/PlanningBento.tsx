import { useCallback, useEffect, useRef, useState } from 'react';
import './planning-bento.css';

/* ==========================================================================
   Planning — 4-tile editorial bento ported from
   voxrelay_quiet_editorial_workspace.html:
   1. Sunlit honey calendar (Mon–Fri pills, frosted crossfade preview)
   2. Blush clay scalloped checklist (SVG check draw + strikethrough)
   3. Lavender glossary (ES/FR/AR segmented toggle, blur-to-sharp terms)
   4. Sage reminders (serif quote + local-vault toggle)
   A choreographed vector cursor cycles Calendar -> Checklist -> Glossary,
   pauses on hover and via the navbar "Pause motion" button.
   ========================================================================== */

interface Day {
  dow: string;
  dom: string;
  time: string;
  title: string;
  note: string;
}

const DAYS: Day[] = [
  { dow: 'Mon', dom: '23', time: '09:30 UTC', title: 'Civil deposition prep', note: 'FR ↔ EN · Exhibit B-14 register note pinned.' },
  { dow: 'Tue', dom: '24', time: 'Today · 14:00 UTC', title: 'St. Jude Cardiology intake', note: 'ES ↔ EN · 24 clinical terms staged locally.' },
  { dow: 'Wed', dom: '25', time: '16:15 UTC', title: 'Oncology follow-up consult', note: 'AR ↔ EN · Redacted brief received.' },
  { dow: 'Thu', dom: '26', time: '11:00 UTC', title: 'Quiet desk · No calls', note: 'Reserved for glossary cleanup and review.' },
  { dow: 'Fri', dom: '27', time: '15:30 UTC', title: 'Pediatric neurology review', note: 'ES ↔ EN · Confidentiality rule verified.' },
];

const CHECKS_INITIAL = [
  { text: 'Headset microphone level', done: true },
  { text: 'Cardiology glossary set', done: true },
  { text: 'Local-only room confirmed', done: false },
  { text: 'Silence desktop alerts', done: false },
];

type LangKey = 'es' | 'fr' | 'ar';

const TERMS: Record<LangKey, Array<[string, string]>> = {
  es: [
    ['Informed consent', 'consentimiento informado'],
    ['Atrial fibrillation', 'fibrilación auricular'],
    ['Outpatient referral', 'remisión ambulatoria'],
  ],
  fr: [
    ['Without prejudice', 'sous toutes réserves'],
    ['Informed consent', 'consentement éclairé'],
    ['Follow-up window', 'délai de suivi'],
  ],
  ar: [
    ['Informed consent', 'الموافقة المستنيرة'],
    ['Blood pressure', 'ضغط الدم الشرياني'],
    ['Outpatient clinic', 'العيادة الخارجية'],
  ],
};

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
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

export function PlanningBento() {
  const stageRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const weekRef = useRef<HTMLDivElement>(null);
  const checksRef = useRef<HTMLUListElement>(null);
  const langRefs = useRef<Partial<Record<LangKey, HTMLButtonElement>>>({});

  const [selDay, setSelDay] = useState(1);
  const [displayDay, setDisplayDay] = useState(1);
  const [swapping, setSwapping] = useState(false);
  const [checks, setChecks] = useState(CHECKS_INITIAL);
  const [lang, setLang] = useState<LangKey>('es');
  const [sageOn, setSageOn] = useState(true);
  const [motionPaused, setMotionPaused] = useState(false);
  // Without IntersectionObserver (jsdom/tests) the stage counts as in view.
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined');
  const hoveringRef = useRef(false);
  const pausedRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const reduced = useReducedMotion();

  const selectDay = useCallback(
    (i: number, animate = true) => {
      setSelDay(i);
      if (!animate) {
        setDisplayDay(i);
        return;
      }
      setSwapping(true);
      window.setTimeout(() => {
        setDisplayDay(i);
        setSwapping(false);
      }, 150);
    },
    [],
  );

  const toggleCheck = useCallback((i: number) => {
    setChecks((prev) => prev.map((c, idx) => (idx === i ? { ...c, done: !c.done } : c)));
  }, []);

  // Navbar "Pause motion" button -> voxrelay:motion-pause event.
  useEffect(() => {
    const onMotionEvent = (event: Event) => {
      const paused = (event as CustomEvent<{ paused: boolean }>).detail?.paused ?? false;
      setMotionPaused(paused);
      pausedRef.current = paused;
    };
    window.addEventListener('voxrelay:motion-pause', onMotionEvent);
    return () => window.removeEventListener('voxrelay:motion-pause', onMotionEvent);
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const el = stageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => setInView(entries[0].isIntersecting),
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Choreographed cursor: Calendar -> Checklist -> Glossary -> back.
  useEffect(() => {
    if (reduced || motionPaused || hoveringRef.current || !inView) return;
    const stage = stageRef.current;
    const cursor = cursorRef.current;
    if (!stage || !cursor) return;

    const later = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      timersRef.current.push(id);
      return id;
    };

    const moveCursorTo = (el: HTMLElement | null, onArrive: () => void) => {
      if (!el || pausedRef.current || hoveringRef.current) return;
      const sRect = stage.getBoundingClientRect();
      const eRect = el.getBoundingClientRect();
      const x = eRect.left - sRect.left + eRect.width * 0.56 - 4;
      const y = eRect.top - sRect.top + eRect.height * 0.54 - 3;
      cursor.classList.add('ep-cursor--visible');
      cursor.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      later(() => {
        if (pausedRef.current || hoveringRef.current) return;
        cursor.classList.add('ep-cursor--clicking');
        onArrive();
        later(() => cursor.classList.remove('ep-cursor--clicking'), 320);
      }, 880);
    };

    const steps: Array<{ getEl: () => HTMLElement | null; act: () => void }> = [
      { getEl: () => weekRef.current?.querySelector<HTMLElement>('[data-i="2"]') ?? null, act: () => selectDay(2) },
      {
        getEl: () => checksRef.current?.querySelector<HTMLElement>('[data-i="2"]') ?? null,
        act: () => setChecks((prev) => prev.map((c, idx) => (idx === 2 ? { ...c, done: true } : c))),
      },
      { getEl: () => langRefs.current.fr ?? null, act: () => setLang('fr') },
      { getEl: () => langRefs.current.es ?? null, act: () => setLang('es') },
      { getEl: () => weekRef.current?.querySelector<HTMLElement>('[data-i="1"]') ?? null, act: () => selectDay(1) },
      {
        getEl: () => checksRef.current?.querySelector<HTMLElement>('[data-i="2"]') ?? null,
        act: () => setChecks((prev) => prev.map((c, idx) => (idx === 2 ? { ...c, done: false } : c))),
      },
    ];

    let stepIdx = 0;
    const runChoreo = () => {
      if (pausedRef.current || hoveringRef.current || !inView) return;
      const step = steps[stepIdx % steps.length];
      stepIdx++;
      moveCursorTo(step.getEl(), step.act);
      later(runChoreo, 2900);
    };
    const startTimer = later(runChoreo, 1400);
    timersRef.current.push(startTimer);

    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      cursor.classList.remove('ep-cursor--visible');
    };
  }, [reduced, motionPaused, inView, selectDay]);

  const onStageEnter = () => {
    hoveringRef.current = true;
    cursorRef.current?.classList.remove('ep-cursor--visible');
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };
  const onStageLeave = () => {
    hoveringRef.current = false;
  };

  const doneCount = checks.filter((c) => c.done).length;
  const shownDay = DAYS[displayDay];

  return (
    <section id="planning" className="ep-planning" aria-labelledby="ep-planning-title">
      <div className="ep-wrap">
        <div className="ep-planning-header">
          <div>
            <p className="ep-kicker">Planning</p>
            <h2 id="ep-planning-title" className="ep-display-title">
              Preparation that doesn&rsquo;t<br />
              feel like work.
            </h2>
          </div>
          <p className="ep-lead">
            Every part of your pre-session desk has its own calm, sunlit place — weekly cadence, tear-off
            checklist, instant glossary, and quiet local vault.
          </p>
        </div>

        <div
          className="ep-bento ep-stage-relative"
          id="planningStage"
          ref={stageRef}
          onMouseEnter={onStageEnter}
          onMouseLeave={onStageLeave}
        >
          <div className="ep-cursor" ref={cursorRef} aria-hidden="true">
            <span className="ep-cursor-ripple" />
            <svg viewBox="0 0 24 24" fill="none">
              <path
                d="M5.5 3.5L19 12.2L12.6 13.7L9.8 19.8L5.5 3.5Z"
                fill="#181715"
                stroke="#FFFFFF"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          {/* 1. Sunlit honey calendar */}
          <div className="ep-tile ep-tile--honey">
            <div>
              <p className="ep-m-label">Calendar · December</p>
              <h2 className="ep-m-heading">Quiet weekly cadence</h2>
              <div className="ep-honey-week" ref={weekRef} role="tablist" aria-label="Select day">
                {DAYS.map((d, i) => (
                  <button
                    key={d.dow}
                    type="button"
                    className={`ep-h-day${i === selDay ? ' ep-h-day--active' : ''}`}
                    data-i={i}
                    role="tab"
                    aria-selected={i === selDay}
                    onClick={() => selectDay(i)}
                  >
                    <span className="ep-h-day__dow">{d.dow}</span>
                    <span className="ep-h-day__dom">{d.dom}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className={`ep-honey-glass${swapping ? ' ep-honey-glass--swap' : ''}`} aria-live="polite">
              <span className="ep-hf-time">{shownDay.time}</span>
              <div className="ep-hf-title">{shownDay.title}</div>
              <p className="ep-hf-note">{shownDay.note}</p>
            </div>
          </div>

          {/* 2. Blush clay checklist */}
          <div className="ep-tile ep-tile--clay">
            <div>
              <p className="ep-m-label">
                Checklist · {doneCount} of {checks.length} ready
              </p>
              <h2 className="ep-m-heading">Before you unmute</h2>
            </div>
            <div className="ep-scalloped-note">
              <ul className="ep-check-list" ref={checksRef}>
                {checks.map((c, i) => (
                  <li key={c.text}>
                    <button
                      type="button"
                      className={`ep-check-row${c.done ? ' ep-check-row--done' : ''}`}
                      data-i={i}
                      aria-pressed={c.done}
                      onClick={() => toggleCheck(i)}
                    >
                      <span className="ep-check-dot" aria-hidden="true">
                        <svg viewBox="0 0 12 10">
                          <polyline points="1.5 5.2 4.5 8.2 10.5 1.8" />
                        </svg>
                      </span>
                      <span className="ep-check-txt">{c.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* 3. Lavender glossary */}
          <div className="ep-tile ep-tile--lavender">
            <div className="ep-lav-head">
              <div>
                <p className="ep-m-label">Glossary · 24 terms</p>
                <h2 className="ep-m-heading">Instant recall</h2>
              </div>
              <div className="ep-lang-seg" role="tablist" aria-label="Language pair">
                {(Object.keys(TERMS) as LangKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    ref={(el) => {
                      langRefs.current[key] = el ?? undefined;
                    }}
                    className={`ep-lang-pill${lang === key ? ' ep-lang-pill--active' : ''}`}
                    data-lang={key}
                    role="tab"
                    aria-selected={lang === key}
                    onClick={() => setLang(key)}
                  >
                    {key.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="ep-lav-sheet" key={lang}>
              {TERMS[lang].map(([en, tr], idx) => (
                <div className="ep-lav-term" key={en} style={{ animationDelay: `${idx * 55}ms` }}>
                  <span className="ep-lav-en">{en}</span>
                  <span className="ep-lav-tr" dir={lang === 'ar' ? 'rtl' : undefined}>
                    {tr}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Sage reminders */}
          <div className="ep-tile ep-tile--sage">
            <div>
              <p className="ep-m-label">Reminders · Pre-call register cue</p>
              <p className="ep-sage-quote">
                &ldquo;Hold a calm two-second pause before medication dosages; confirm baseline 116/74 clearly.&rdquo;
              </p>
            </div>
            <button
              type="button"
              className="ep-sage-toggle"
              aria-pressed={sageOn}
              onClick={() => setSageOn((v) => !v)}
            >
              <span className="ep-sw-track" aria-hidden="true" />
              <span>{sageOn ? 'Local vault only' : 'Reminders paused'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
