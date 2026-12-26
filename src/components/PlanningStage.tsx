import { useEffect, useMemo, useRef, useState } from 'react';
import bokehUrl from '../assets/workspace-stage/bokeh.webp';
import './planning-stage.css';

/* ==========================================================================
   Planning — Apple Liquid Glass stage ported from
   voxrelay_planning_apple_liquid_glass.html.

   Two-column layout: an expandable prismatic glass rail on the left and a
   sunlit bokeh viewport with two floating frosted-glass cards on the right.
   All four live modules (weekly cadence, pre-unmute checklist, instant
   recall glossary, pre-call register cue) are preserved and fully
   interactive. Motion honours the navbar Pause motion event and
   prefers-reduced-motion.
   ========================================================================== */

type PlanningFocus = 'cadence' | 'checklist' | 'recall' | 'vault';
type LangKey = 'es' | 'fr' | 'ar';

interface WeekDay {
  id: string;
  name: string;
  num: string;
  time: string;
  title: string;
  sub: string;
  pair: string;
}

const WEEK_DATA: WeekDay[] = [
  { id: 'mon', name: 'Mon', num: '23', time: 'Monday · 10:30 UTC', title: 'Mercy General Intake', sub: '18 outpatient terms staged locally · 15-min exhale buffer.', pair: 'EN ↔ ES' },
  { id: 'tue', name: 'Tue', num: '24', time: 'Today · 14:00 UTC', title: 'St. Jude Cardiology intake', sub: '24 clinical terms staged locally · Zero cloud recording.', pair: 'ES ↔ EN' },
  { id: 'wed', name: 'Wed', num: '25', time: 'Wednesday · 09:15 UTC', title: 'Immigration Asylum Intake', sub: 'Encrypted room · 31 procedural terms pinned locally.', pair: 'EN ↔ FR' },
  { id: 'thu', name: 'Thu', num: '26', time: 'Thursday · 15:00 UTC', title: 'Pediatric Follow-Up', sub: 'Dosage phrasing & discharge cues staged in vault.', pair: 'EN ↔ ES' },
  { id: 'fri', name: 'Fri', num: '27', time: 'Friday · 11:00 UTC', title: 'Quiet glossary curation', sub: 'Protected focus morning · No live calls scheduled.', pair: 'Protected' },
];

const GLOSSARIES: Record<LangKey, Array<{ en: string; tr: string }>> = {
  es: [
    { en: 'Informed consent', tr: 'consentimiento informado' },
    { en: 'Atrial fibrillation', tr: 'fibrilación auricular' },
    { en: 'Outpatient referral', tr: 'remisión ambulatoria' },
  ],
  fr: [
    { en: 'Informed consent', tr: 'consentement éclairé' },
    { en: 'Atrial fibrillation', tr: 'fibrillation auriculaire' },
    { en: 'Outpatient referral', tr: 'orientation ambulatoire' },
  ],
  ar: [
    { en: 'Informed consent', tr: 'الموافقة المستنيرة' },
    { en: 'Atrial fibrillation', tr: 'الرجفان الأذيني' },
    { en: 'Outpatient referral', tr: 'تحويل للعيادة الخارجية' },
  ],
};

const INITIAL_CHECKS = [
  { id: 'c1', label: 'Headset microphone level', done: true },
  { id: 'c2', label: 'Cardiology glossary set', done: true },
  { id: 'c3', label: 'Local-only room confirmed', done: false },
  { id: 'c4', label: 'Silence desktop alerts', done: false },
];

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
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

export function PlanningStage() {
  const [focus, setFocus] = useState<PlanningFocus>('cadence');
  const [selectedDay, setSelectedDay] = useState('tue');
  const [lang, setLang] = useState<LangKey>('es');
  const [vaultOnly, setVaultOnly] = useState(true);
  const [checks, setChecks] = useState(INITIAL_CHECKS);
  const [motionPaused, setMotionPaused] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [sheenKey, setSheenKey] = useState(0);
  const toastTimer = useRef<number | null>(null);
  const reduced = useReducedMotion();
  const paused = motionPaused || reduced;

  useEffect(() => {
    const onMotionEvent = (event: Event) => {
      const nextPaused = (event as CustomEvent<{ paused: boolean }>).detail?.paused ?? false;
      setMotionPaused(nextPaused);
    };
    window.addEventListener('voxrelay:motion-pause', onMotionEvent);
    return () => window.removeEventListener('voxrelay:motion-pause', onMotionEvent);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2100);
  };

  const copyText = async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
    } catch {
      /* Clipboard access can be unavailable; the toast still confirms intent. */
    }
    showToast(`Copied “${text}”`);
  };

  const doneCount = checks.filter((c) => c.done).length;
  const allDone = doneCount === checks.length;
  const curDay = WEEK_DATA.find((d) => d.id === selectedDay) ?? WEEK_DATA[1];
  const isRtl = lang === 'ar';

  const railItems = useMemo(
    () => [
      {
        key: 'cadence' as PlanningFocus,
        num: '01',
        title: 'Quiet weekly cadence',
        meta: 'Dec 23 – 27',
        desc: 'Sunlit weekly rhythm with automatic 20-minute vocal recovery buffers.',
      },
      {
        key: 'checklist' as PlanningFocus,
        num: '02',
        title: 'Before you unmute',
        meta: allDone ? 'Ready' : `${doneCount} of 4`,
        desc: 'Four calm acoustic and privacy checks before entering any clinical room.',
      },
      {
        key: 'recall' as PlanningFocus,
        num: '03',
        title: 'Instant recall',
        meta: 'ES · FR · AR',
        desc: 'Verified bilingual phrasing ready to copy with a single tap—zero cloud lookup.',
      },
      {
        key: 'vault' as PlanningFocus,
        num: '04',
        title: 'Pre-call register cue',
        meta: 'Local vault',
        desc: 'Private pacing notes that remain strictly in local memory and vanish at close.',
      },
    ],
    [allDone, doneCount],
  );

  const selectFocus = (next: PlanningFocus) => {
    if (next === focus) return;
    setFocus(next);
    setSheenKey((value) => value + 1);
  };

  const toggleCheck = (id: string) => {
    setChecks((prev) => prev.map((c) => (c.id === id ? { ...c, done: !c.done } : c)));
  };

  const toggleVault = () => {
    setVaultOnly((prev) => {
      showToast(prev ? 'Switched to ephemeral tab draft' : 'Local vault lock active');
      return !prev;
    });
  };

  let backTitle = '';
  let backMeta = '';
  let front: React.ReactNode = null;

  if (focus === 'cadence') {
    backTitle = 'December · Protected rhythm';
    backMeta = '20-min vocal buffers active';
    front = (
      <>
        <div className="vrplan-mod-head">
          <h3 className="vrplan-mod-title">Quiet weekly cadence</h3>
          <span className="vrplan-mod-meta">UTC · Local</span>
        </div>
        <div className="vrplan-days-row" role="tablist" aria-label="Select day">
          {WEEK_DATA.map((d) => (
            <button
              key={d.id}
              type="button"
              role="tab"
              aria-selected={d.id === selectedDay}
              className={`vrplan-day-btn${d.id === selectedDay ? ' is-selected' : ''}`}
              onClick={() => setSelectedDay(d.id)}
            >
              <span className="vrplan-day-w">{d.name}</span>
              <span className="vrplan-day-n">{d.num}</span>
            </button>
          ))}
        </div>
        <div className="vrplan-session-panel" aria-live="polite">
          <div>
            <div className="vrplan-sess-t">{curDay.time}</div>
            <div className="vrplan-sess-h">{curDay.title}</div>
            <div className="vrplan-sess-s">{curDay.sub}</div>
          </div>
          <span className="vrplan-sess-p">{curDay.pair}</span>
        </div>
      </>
    );
  } else if (focus === 'checklist') {
    backTitle = 'Pre-session acoustic & privacy check';
    backMeta = allDone ? 'Desk verified' : `${4 - doneCount} remaining`;
    front = (
      <>
        <div className="vrplan-mod-head">
          <h3 className="vrplan-mod-title">Before you unmute</h3>
          <span className={`vrplan-mod-meta${allDone ? ' is-sage' : ''}`}>
            {allDone ? 'Ready to unmute' : `${doneCount} of 4 ready`}
          </span>
        </div>
        <div className="vrplan-check-stack">
          {checks.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`vrplan-chk-row${c.done ? ' is-done' : ''}`}
              role="checkbox"
              aria-checked={c.done}
              onClick={() => toggleCheck(c.id)}
            >
              <span className="vrplan-chk-lbl">{c.label}</span>
              <span className={`vrplan-orb${c.done ? ' is-checked' : ''}`} aria-hidden="true">
                {c.done ? '✓' : ''}
              </span>
            </button>
          ))}
        </div>
      </>
    );
  } else if (focus === 'recall') {
    backTitle = 'Cardiology bilingual vault';
    backMeta = 'Tap any term to copy';
    front = (
      <>
        <div className="vrplan-mod-head">
          <h3 className="vrplan-mod-title">Instant recall</h3>
          <div className="vrplan-lang-pills" role="tablist" aria-label="Language pair">
            {(['es', 'fr', 'ar'] as LangKey[]).map((l) => (
              <button
                key={l}
                type="button"
                role="tab"
                aria-selected={lang === l}
                className={`vrplan-lang-p${lang === l ? ' is-active' : ''}`}
                onClick={() => setLang(l)}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <ul className="vrplan-gloss-stack">
          {GLOSSARIES[lang].map((it) => (
            <li key={it.en}>
              <button
                type="button"
                className="vrplan-gl-row"
                onClick={() => void copyText(it.tr)}
                aria-label={`Copy ${it.tr}`}
              >
                <span className="vrplan-gl-en">{it.en}</span>
                <span className="vrplan-gl-tr" dir={isRtl ? 'rtl' : 'ltr'}>
                  {it.tr}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  } else {
    backTitle = 'Zero-cloud session memory';
    backMeta = vaultOnly ? '0 bytes synced' : 'Ephemeral tab';
    front = (
      <>
        <div className="vrplan-mod-head">
          <h3 className="vrplan-mod-title">Pre-call register cue</h3>
          <span className="vrplan-mod-meta is-sage">
            {vaultOnly ? 'Local vault active' : 'Draft mode'}
          </span>
        </div>
        <p className="vrplan-register-quote">
          “Hold a calm two-second pause before medication dosages; confirm baseline 116/74
          clearly.”
        </p>
        <p className="vrplan-faded-note">
          Stored strictly in your browser memory—never written to cloud servers, call logs, or
          session transcripts.
        </p>
        <div className="vrplan-vault-foot">
          <span className="vrplan-vault-foot-label">
            {vaultOnly ? 'Protected locally' : 'Clears on close'}
          </span>
          <button
            type="button"
            className="vrplan-vault-toggle"
            aria-pressed={vaultOnly}
            onClick={toggleVault}
          >
            <span className={`vrplan-sw-track${vaultOnly ? ' is-on' : ''}`} aria-hidden="true">
              <span className="vrplan-sw-knob" />
            </span>
            <span>Local vault only</span>
          </button>
        </div>
      </>
    );
  }

  const prismFront =
    (focus === 'vault' && vaultOnly) || (focus === 'checklist' && allDone);

  return (
    <section
      id="planning"
      className={`vrplan-root${paused ? ' is-paused' : ''}`}
      aria-labelledby="vrplan-title"
    >
      <div className="vrplan-shell">
        <div className="vrplan-copy">
          <p className="vrplan-eyebrow">Planning</p>
          <h2 id="vrplan-title" className="vrplan-hero-h2">
            Preparation that doesn’t feel like work.
          </h2>
          <p className="vrplan-hero-sub">
            Every part of your pre-session desk has its own calm, sunlit place — weekly cadence,
            checklist, instant glossary, and quiet local vault.
          </p>

          <div className="vrplan-rail" role="tablist" aria-label="Planning layers">
            {railItems.map((item) => {
              const active = focus === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls="vrplan-front-panel"
                  className={`vrplan-rail-card${active ? ' is-active' : ''}`}
                  onClick={() => selectFocus(item.key)}
                >
                  <span className="vrplan-rail-top">
                    <span className="vrplan-rail-left">
                      <span className="vrplan-rail-num">{item.num}</span>
                      <span className="vrplan-rail-title">{item.title}</span>
                    </span>
                    <span className="vrplan-rail-meta">{item.meta}</span>
                  </span>
                  {active ? <span className="vrplan-rail-desc">{item.desc}</span> : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="vrplan-viewport noise-layer">
          <img src={bokehUrl} alt="" className="vrplan-bokeh-bg" aria-hidden="true" loading="lazy" decoding="async" width={1344} height={756} />
          <div
            key={sheenKey}
            className={`vrplan-sheen${sheenKey > 0 && !paused ? ' is-firing' : ''}`}
            aria-hidden="true"
          />
          <div className="vrplan-layers">
            <div className="vrplan-back-glass">
              <span className="vrplan-back-title">{backTitle}</span>
              <span className="vrplan-back-meta">{backMeta}</span>
            </div>
            <div
              id="vrplan-front-panel"
              role="tabpanel"
              className={`vrplan-front-glass${prismFront ? ' is-prism-border' : ''}`}
            >
              {front}
            </div>
          </div>
        </div>
      </div>

      <div className={`vrplan-toast${toast ? ' is-show' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </section>
  );
}
