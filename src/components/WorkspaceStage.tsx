import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import bokehUrl from '../assets/workspace-stage/bokeh.webp';
import micUrl from '../assets/workspace-stage/mic.webp';
import './workspace-stage.css';

/*
 * Inside the Workspace — click-driven two-card stage.
 * Replaces the old radio-input showcase entirely: a spring-gliding tab bar
 * drives a written prismatic card (left) and a translucent animated stage
 * (right). Only the active tab's stage is mounted. Fully interactive:
 * prism pills, live glossary, choreographed prep tasks, acoustic sweep,
 * assignment Accept/Pass, and a clickable availability timeline.
 */

type TabKey = 'terminology' | 'device' | 'assignments' | 'availability';

type Segment = { t: string } | { pill: string; label: string };
type PrismInfo = { title: string; sub: string; badge: string };
type TabContent = {
  headerLeft: string;
  headerRight: string;
  heading: string;
  tldrLabel: string;
  cta: string;
  fadeNote: string;
  defaultPrism: string;
  segments: Segment[];
  prisms: Record<string, PrismInfo>;
};

const TAB_CONTENT: Record<TabKey, TabContent> = {
  terminology: {
    headerLeft: 'Private glossary',
    headerRight: 'Local vault',
    heading: 'Terms that stay yours.',
    tldrLabel: 'Private vault equivalent',
    cta: 'Add a term now',
    defaultPrism: 'consent',
    fadeNote:
      'Interpreter notes remain strictly local to your workspace vault. Bidirectional links surface past phrasing automatically when a specialty tag matches.',
    segments: [
      { t: 'During cardiology intake, confirm ' },
      { pill: 'consent', label: 'informed consent' },
      { t: ' before discussing elevated ' },
      { pill: 'bp', label: 'blood pressure' },
      { t: ' readings or scheduling an ' },
      { pill: 'outpatient', label: 'outpatient' },
      { t: ' follow-up.' },
    ],
    prisms: {
      consent: { title: 'consentimiento informado', sub: 'Legal · Medical · Verified for Mercy General intake', badge: 'EN ↔ ES' },
      bp: { title: 'presión arterial', sub: 'Cardiology · Prefer “presión arterial” over “tensión”', badge: 'EN ↔ ES' },
      outpatient: { title: 'paciente ambulatorio', sub: 'Intake & discharge · Standard clinic phrasing', badge: 'EN ↔ ES' },
    },
  },
  device: {
    headerLeft: 'Acoustic check',
    headerRight: '48 kHz · Local',
    heading: 'Hear clearly before you join.',
    tldrLabel: 'Live acoustic spec',
    cta: 'Run 3s acoustic sweep',
    defaultPrism: 'rate',
    fadeNote:
      'Pre-call hardware telemetry stays on your device. The instant sweep catches mic clipping, room echo, and packet loss before the clinician enters.',
    segments: [
      { t: 'Before unmuting, lock ' },
      { pill: 'rate', label: '48 kHz capture' },
      { t: ' with balanced ' },
      { pill: 'gain', label: '-18 dBFS gain' },
      { t: ' and verify ' },
      { pill: 'jitter', label: '14 ms jitter' },
      { t: ' on your studio uplink.' },
    ],
    prisms: {
      rate: { title: 'Shure MV7 · 48 kHz PCM', sub: 'Full-band vocal clarity · Zero browser resampling', badge: 'Locked' },
      gain: { title: '-18 dBFS target · -54 dB floor', sub: 'Adaptive noise gate active · Room echo suppressed', badge: 'Crisp' },
      jitter: { title: '14 ms round-trip · 0% loss', sub: 'Encrypted WebRTC relay · 84 Mbps uplink verified', badge: 'Stable' },
    },
  },
  assignments: {
    headerLeft: 'Dispatch brief',
    headerRight: 'Pre-staged',
    heading: 'Every brief, pre-staged.',
    tldrLabel: 'Staged brief detail',
    cta: 'Accept current brief',
    defaultPrism: 'clinic',
    fadeNote:
      'Every assignment arrives with clinician names, specialty tags, and matched glossary terms in one calm card—never buried in email threads.',
    segments: [
      { t: 'Your next brief for ' },
      { pill: 'clinic', label: 'St. Jude Clinic' },
      { t: ' pairs verified ' },
      { pill: 'pair', label: 'EN ↔ ES' },
      { t: ' terminology inside a ' },
      { pill: 'room', label: 'HIPAA room' },
      { t: ' staged 15 minutes early.' },
    ],
    prisms: {
      clinic: { title: 'St. Jude Pediatric Neurology', sub: 'Dr. Rivera · 45-minute video remote consult', badge: '14:30' },
      pair: { title: 'English ↔ Spanish medical', sub: '4 domain terms auto-pinned from your private vault', badge: 'Matched' },
      room: { title: 'Zero-retention HIPAA room', sub: 'End-to-end encrypted relay · No cloud transcript', badge: 'Private' },
    },
  },
  availability: {
    headerLeft: 'Quiet rhythm',
    headerRight: 'UTC+6',
    heading: 'Guard your quiet hours.',
    tldrLabel: 'Schedule guard',
    cta: 'Cycle morning block',
    defaultPrism: 'buffers',
    fadeNote:
      'Flip any block between Open dispatch, Vocal Buffer, and Protected quiet hours without exposing your personal calendar to outside agencies.',
    segments: [
      { t: 'Protect automatic ' },
      { pill: 'buffers', label: 'Vocal buffers' },
      { t: ' between consults while keeping ' },
      { pill: 'windows', label: 'Open windows' },
      { t: ' synced in ' },
      { pill: 'tz', label: 'UTC+6 local' },
      { t: ' with zero double-booking.' },
    ],
    prisms: {
      buffers: { title: '30-minute vocal recovery padding', sub: 'Automatically inserted after every 45m+ clinical session', badge: 'Auto' },
      windows: { title: '3.5 hours open for dispatch', sub: 'Visible to approved coordinators · Instant pause anytime', badge: 'Live' },
      tz: { title: 'Timezone-locked availability', sub: 'Zero overlap across international hospital dispatches', badge: 'Synced' },
    },
  },
};

const TAB_DEFS: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
  {
    key: 'terminology',
    label: 'Terminology',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
      </svg>
    ),
  },
  {
    key: 'device',
    label: 'Device check',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <line x1="12" x2="12" y1="19" y2="22" />
      </svg>
    ),
  },
  {
    key: 'assignments',
    label: 'Assignments',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect width="18" height="18" x="3" y="4" rx="2" />
        <line x1="16" x2="16" y1="2" y2="6" />
        <line x1="8" x2="8" y1="2" y2="6" />
        <line x1="3" x2="21" y1="10" y2="10" />
      </svg>
    ),
  },
  {
    key: 'availability',
    label: 'Availability',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    ),
  },
];

type HeidiTask = { id: string; text: string; done: boolean; tags: Array<{ l: string; c: string }> };
type Assign = { time: string; pair: string; title: string; meta: string; note: string };
type AvailBlock = { id: string; time: string; label: string; status: 'open' | 'protected' | 'buffer'; meta: string };

const INITIAL_TASKS: HeidiTask[] = [
  { id: 't1', text: 'Pin cardiology glossary for 2:30 PM', done: false, tags: [{ l: '@Dr. Rivera', c: 'vrws-tag-sand' }, { l: 'EN↔ES', c: 'vrws-tag-rose' }] },
  { id: 't2', text: 'Verify regional phrasing for intake', done: false, tags: [{ l: 'Clinic Brief', c: 'vrws-tag-sage' }, { l: 'Verified', c: 'vrws-tag-blue' }] },
  { id: 't3', text: 'Lock HIPAA vault before joining', done: false, tags: [{ l: 'Vault #2712', c: 'vrws-tag-amber' }] },
];

const ASSIGNMENTS: Assign[] = [
  { time: 'Today · 14:30', pair: 'EN ↔ ES', title: 'Pediatric Neurology Consult', meta: '45 min · Video Remote · St. Jude Clinic', note: '4 domain terms auto-pinned from your private vault.' },
  { time: 'Today · 16:00', pair: 'EN ↔ ES', title: 'Orthopedic Follow-Up & X-Ray', meta: '30 min · Voice Only · Mercy Outpatient', note: 'Splint & distal radius brief pre-staged.' },
  { time: 'Tomorrow · 09:15', pair: 'EN ↔ FR', title: 'Immigration Asylum Intake', meta: '60 min · Encrypted Room · Legal Aid', note: 'Zero-retention HIPAA & legal room.' },
];

const AVAIL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

export function WorkspaceStage() {
  const [tab, setTab] = useState<TabKey>('terminology');
  const [prismByTab, setPrismByTab] = useState<Record<TabKey, string>>({
    terminology: 'consent',
    device: 'rate',
    assignments: 'clinic',
    availability: 'buffers',
  });
  const [terms, setTerms] = useState([
    { en: 'informed consent', es: 'consentimiento informado' },
    { en: 'blood pressure', es: 'presión arterial' },
    { en: 'outpatient', es: 'paciente ambulatorio' },
    { en: 'referral', es: 'remisión' },
    { en: 'distal radius', es: 'radio distal' },
    { en: 'discharge summary', es: 'resumen de alta' },
  ]);
  const [newTerm, setNewTerm] = useState('');
  const [heidiTasks, setHeidiTasks] = useState<HeidiTask[]>(INITIAL_TASKS);
  const [morphPhase, setMorphPhase] = useState<'hidden' | 'pill' | 'open'>('hidden');
  const [trackScrolled, setTrackScrolled] = useState(false);
  const [cursor, setCursor] = useState<{ x: number; y: number; scale: number; opacity: number }>({ x: 340, y: 340, scale: 1, opacity: 0 });
  const [clickedTask, setClickedTask] = useState<string | null>(null);
  const [choreoNonce, setChoreoNonce] = useState(0);
  const [assignIndex, setAssignIndex] = useState(0);
  const [assignLeaving, setAssignLeaving] = useState<'keep' | 'pass' | null>(null);
  const [availDay, setAvailDay] = useState('Thu');
  const [availBlocks, setAvailBlocks] = useState<AvailBlock[]>([
    { id: 'b1', time: '09:00 – 11:00', label: 'Morning Clinical Dispatch', status: 'open', meta: '2.0 hrs · EN ↔ ES' },
    { id: 'b2', time: '11:00 – 11:30', label: 'Vocal Recovery Buffer', status: 'buffer', meta: '30 min · Auto-padded' },
    { id: 'b3', time: '14:00 – 16:30', label: 'Deep Prep & Quiet Hours', status: 'protected', meta: '2.5 hrs · Private' },
    { id: 'b4', time: '17:00 – 18:30', label: 'Late Afternoon Relay', status: 'open', meta: '1.5 hrs · Voice Only' },
  ]);
  const [flippedBlock, setFlippedBlock] = useState<string | null>(null);
  const [micLevels, setMicLevels] = useState<number[]>(() => Array.from({ length: 14 }, (_, i) => 10 + ((i * 7) % 20)));
  const [sweepPct, setSweepPct] = useState(100);
  const [sweepStatus, setSweepStatus] = useState('Noise floor -54 dB · Room echo suppressed');
  const [pausedLocal, setPausedLocal] = useState(false);
  const [pausedGlobal, setPausedGlobal] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [toast, setToast] = useState<string | null>(null);

  const barRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const gliderRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const morphRef = useRef<HTMLDivElement>(null);
  const taskRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const termInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const sweepTimersRef = useRef<number[]>([]);
  const assignTimerRef = useRef<number | null>(null);

  const paused = pausedGlobal || pausedLocal;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2300);
  }, []);

  /* Global pause-motion wiring (landing navbar) + hero-card tab deep links. */
  useEffect(() => {
    const onPause = (e: Event) => {
      const d = (e as CustomEvent<{ paused?: boolean }>).detail;
      if (d && typeof d.paused === 'boolean') setPausedGlobal(d.paused);
    };
    const onTab = (e: Event) => {
      const d = (e as CustomEvent<{ tab?: string }>).detail;
      const t = d?.tab;
      if (t === 'terminology' || t === 'device' || t === 'assignments' || t === 'availability') setTab(t);
    };
    window.addEventListener('voxrelay:motion-pause', onPause);
    window.addEventListener('voxrelay:workspace-tab', onTab);
    return () => {
      window.removeEventListener('voxrelay:motion-pause', onPause);
      window.removeEventListener('voxrelay:workspace-tab', onTab);
    };
  }, []);

  /* Spring glider measurement. */
  const positionGlider = useCallback(() => {
    const bar = barRef.current;
    const glider = gliderRef.current;
    const idx = TAB_DEFS.findIndex((t) => t.key === tab);
    const btn = btnRefs.current[idx];
    if (!bar || !glider || !btn) return;
    const barRect = bar.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    glider.style.width = `${btnRect.width}px`;
    glider.style.transform = `translateX(${btnRect.left - barRect.left - 5}px)`;
  }, [tab]);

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

  const cycleAvailBlock = useCallback((id: string) => {
    const order: AvailBlock['status'][] = ['open', 'protected', 'buffer'];
    setAvailBlocks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, status: order[(order.indexOf(b.status) + 1) % order.length] } : b)),
    );
    setFlippedBlock(id);
  }, []);

  const cycleAssignment = useCallback(
    (action: 'keep' | 'pass') => {
      if (assignLeaving) return;
      const cur = ASSIGNMENTS[assignIndex];
      setAssignLeaving(action);
      showToast(`${action === 'keep' ? 'Accepted: ' : 'Passed: '}${cur.title}`);
      assignTimerRef.current = window.setTimeout(() => {
        setAssignIndex((i) => (i + 1) % ASSIGNMENTS.length);
        setAssignLeaving(null);
      }, 240);
    },
    [assignIndex, assignLeaving, showToast],
  );

  const runAcousticSweep = useCallback(() => {
    sweepTimersRef.current.forEach((t) => window.clearTimeout(t));
    setSweepPct(12);
    setSweepStatus('Running 3s acoustic & jitter sweep…');
    sweepTimersRef.current = [
      window.setTimeout(() => setSweepPct(60), 240),
      window.setTimeout(() => {
        setSweepPct(100);
        setSweepStatus('Verified · 48 kHz crisp · 14 ms jitter · Ready to unmute');
        showToast('Acoustic sweep passed · Studio ready');
      }, 880),
    ];
  }, [showToast]);

  useEffect(
    () => () => {
      sweepTimersRef.current.forEach((t) => window.clearTimeout(t));
      if (assignTimerRef.current) window.clearTimeout(assignTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    },
    [],
  );

  /* Heidi choreography (terminology tab only, when motion is live). */
  useEffect(() => {
    if (tab !== 'terminology' || paused) return;
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, ms));
    };
    const posOf = (el: HTMLElement | null, dx: number, dy: number) => {
      const frame = frameRef.current;
      if (!frame || !el) return null;
      const fr = frame.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return { x: r.left - fr.left + dx, y: r.top - fr.top + dy };
    };
    const moveToTask = (i: number, scale = 1, opacity = 1) => {
      const p = posOf(taskRefs.current[i], 10, 8);
      if (p) setCursor({ x: p.x, y: p.y, scale, opacity });
    };

    // Reset on a zero-delay tick so the choreography starts from a clean pose
    // without a synchronous render cascade inside the effect.
    at(0, () => {
      setHeidiTasks((prev) => prev.map((t) => ({ ...t, done: false })));
      setClickedTask(null);
      setTrackScrolled(false);
      setMorphPhase('hidden');
      setCursor({ x: 340, y: 340, scale: 1, opacity: 0 });
    });

    at(700, () => setTrackScrolled(true));
    at(1850, () => {
      setMorphPhase('pill');
      const frame = frameRef.current;
      if (frame) {
        const fr = frame.getBoundingClientRect();
        setCursor({ x: fr.width - 92, y: fr.height - 34, scale: 1, opacity: 1 });
      }
    });
    at(2750, () => {
      setMorphPhase('open');
      moveToTask(0);
    });
    at(3850, () => {
      setHeidiTasks((prev) => prev.map((t, i) => (i === 0 ? { ...t, done: true } : t)));
      setClickedTask('t1');
      moveToTask(0, 0.88);
    });
    at(4550, () => moveToTask(1));
    at(5200, () => {
      setHeidiTasks((prev) => prev.map((t, i) => (i === 1 ? { ...t, done: true } : t)));
      setClickedTask('t2');
      moveToTask(1, 0.88);
    });
    at(5850, () => moveToTask(2));
    at(6500, () => {
      setHeidiTasks((prev) => prev.map((t, i) => (i === 2 ? { ...t, done: true } : t)));
      setClickedTask('t3');
      moveToTask(2, 0.88);
    });
    at(7200, () => moveToTask(2, 1));
    at(8100, () => {
      setCursor((c) => ({ ...c, opacity: 0 }));
      setMorphPhase('pill');
      setTrackScrolled(false);
    });
    at(8900, () => setMorphPhase('hidden'));
    at(10100, () => setChoreoNonce((n) => n + 1));

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [tab, paused, choreoNonce]);

  /* Availability ambient cycle. */
  useEffect(() => {
    if (tab !== 'availability' || paused) return undefined;
    const id = window.setInterval(() => cycleAvailBlock('b3'), 3800);
    return () => window.clearInterval(id);
  }, [tab, paused, cycleAvailBlock]);

  /* Live mic levels. */
  useEffect(() => {
    if (tab !== 'device' || paused) return undefined;
    const id = window.setInterval(() => {
      setMicLevels(Array.from({ length: 14 }, () => 8 + Math.floor(Math.random() * 26)));
    }, 165);
    return () => window.clearInterval(id);
  }, [tab, paused]);

  const content = TAB_CONTENT[tab];
  const activePrism = prismByTab[tab];
  const prismInfo = content.prisms[activePrism] ?? content.prisms[content.defaultPrism];

  const onCta = () => {
    if (tab === 'terminology') {
      termInputRef.current?.focus();
    } else if (tab === 'device') {
      runAcousticSweep();
    } else if (tab === 'assignments') {
      cycleAssignment('keep');
    } else {
      cycleAvailBlock('b1');
    }
  };

  const onAddTerm = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = newTerm.trim();
    if (!raw) return;
    let en = raw;
    let es = 'término guardado';
    if (raw.includes('=')) {
      const parts = raw.split('=');
      en = parts[0].trim();
      es = parts[1].trim() || es;
    }
    setTerms((prev) => [{ en, es }, ...prev]);
    setNewTerm('');
    showToast(`Added “${en}” to your private vault`);
  };

  const toggleTask = (id: string) => {
    setHeidiTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
    setClickedTask(id);
  };

  const curAssign = ASSIGNMENTS[assignIndex];
  const openCount = availBlocks.filter((b) => b.status === 'open').length;
  const protCount = availBlocks.filter((b) => b.status === 'protected').length;
  const doneTaskCount = heidiTasks.filter((t) => t.done).length;

  return (
    <div className={`vrws-root${paused ? ' is-paused' : ''}`}>
      <div className="vrws-grain-section" aria-hidden="true" />

      <div className="vrws-eyebrow">
        <span className="vrws-eyebrow-rule" aria-hidden="true" />
        <span className="vrws-eyebrow-text">03 / Inside the workspace</span>
        <span className="vrws-eyebrow-rule right" aria-hidden="true" />
      </div>
      <h2 className="vrws-headline">
        Everything before the call,<br />
        <span className="accent-word">in one quiet place.</span>
      </h2>
      <p className="vrws-sub">
        Private glossaries, acoustic verification, staged briefs, and protected availability—framed in tactile noisy glass.
      </p>

      <div className="vrws-tab-bar-wrap">
        <div className="vrws-tab-bar" ref={barRef} role="tablist" aria-label="Workspace modules">
          <div className="vrws-tab-glider" ref={gliderRef} aria-hidden="true" />
          {TAB_DEFS.map((t, i) => (
            <button
              key={t.key}
              ref={(el) => {
                btnRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`vrws-tab-${t.key}`}
              aria-selected={tab === t.key}
              aria-controls="vrws-stage-panel"
              className={`vrws-tab-btn${tab === t.key ? ' active' : ''}`}
              onClick={() => setTab(t.key)}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="vrws-stage-grid" id="vrws-stage-panel" role="tabpanel" aria-labelledby={`vrws-tab-${tab}`} aria-live="polite">
        {/* Left: written prismatic card */}
        <article className="vrws-written-card vrws-card-grain">
          <div className="vrws-written-inner" key={tab}>
            <div className="vrws-card-head">
              <span className="left">{content.headerLeft}</span>
              <span className="right">{content.headerRight}</span>
            </div>
            <h3 className="vrws-card-h2">{content.heading}</h3>
            <div className="vrws-prism-paper-box">
              <p>
                {content.segments.map((seg, i) =>
                  't' in seg ? (
                    <span key={i}>{seg.t}</span>
                  ) : (
                    <button
                      key={i}
                      type="button"
                      className={`vrws-prism-pill${activePrism === seg.pill ? ' selected' : ''}`}
                      aria-pressed={activePrism === seg.pill}
                      onClick={() => setPrismByTab((prev) => ({ ...prev, [tab]: seg.pill }))}
                    >
                      {seg.label}
                    </button>
                  ),
                )}
              </p>
              <div className="vrws-prism-tldr pop" key={activePrism}>
                <div>
                  <div className="vrws-tldr-label">{content.tldrLabel}</div>
                  <div className="vrws-tldr-title">{prismInfo.title}</div>
                  <div className="vrws-tldr-sub">{prismInfo.sub}</div>
                </div>
                <span className="vrws-tldr-badge">{prismInfo.badge}</span>
              </div>
              <p className="vrws-paper-fade-note">{content.fadeNote}</p>
            </div>
          </div>
          <div className="vrws-written-footer">
            <button type="button" className="vrws-btn-espresso" onClick={onCta}>
              <span>{content.cta}</span>
              <span className="arrow-icon" aria-hidden="true">→</span>
            </button>
            <span className="vrws-footer-hint">Click any highlighted term above</span>
          </div>
        </article>

        {/* Right: translucent animated stage (only the active tab mounts) */}
        <article className={`vrws-visual-card vrws-card-grain mood-${tab}`}>
          <img
            src={bokehUrl}
            alt=""
            aria-hidden="true"
            className="vrws-stage-photo blurred"
            loading="lazy"
            decoding="async"
            width={1344}
            height={756}
            style={{ opacity: tab === 'device' ? 0 : tab === 'terminology' ? 0.44 : 0.32 }}
          />
          <img
            src={micUrl}
            alt=""
            aria-hidden="true"
            className="vrws-stage-photo sharp-mic"
            loading="lazy"
            decoding="async"
            width={1152}
            height={864}
            style={{ opacity: tab === 'device' ? 1 : 0 }}
          />
          <div className="vrws-aurora-field" aria-hidden="true">
            <div className="vrws-orb vrws-orb-1" />
            <div className="vrws-orb vrws-orb-2" />
            <div className="vrws-orb vrws-orb-3" />
          </div>
          <div className="vrws-sheen firing" key={`sheen-${tab}`} aria-hidden="true" />

          <div className="vrws-visual-mount" key={tab}>
            {tab === 'terminology' && (
              <div className="vrws-heidi-frame" ref={frameRef}>
                <div className="vrws-sheet">
                  <div className="vrws-sheet-top">
                    <span className="vrws-sheet-pill">EN ↔ ES</span>
                    <span className="vrws-sheet-pill" style={{ color: '#A6472B' }}>Detailed</span>
                  </div>
                  <div className="vrws-glossary-head">
                    <span className="vrws-glossary-pair">English ↔ Spanish</span>
                    <span className="vrws-glossary-count">{terms.length} terms</span>
                  </div>
                  <div className="vrws-scroll-viewport">
                    <div className={`vrws-scroll-track${trackScrolled ? ' scrolled' : ''}`}>
                      {terms.map((t) => (
                        <button
                          key={`${t.en}-${t.es}`}
                          type="button"
                          className="vrws-glossary-row"
                          onClick={() => showToast(`Pinned: ${t.en} — ${t.es}`)}
                        >
                          <span className="vrws-term-en">{t.en}</span>
                          <span className="vrws-term-es">{t.es}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <form className="vrws-add-form" onSubmit={onAddTerm}>
                    <input
                      ref={termInputRef}
                      type="text"
                      className="vrws-add-input"
                      placeholder="Add a term (e.g. dosage = dosis)…"
                      value={newTerm}
                      onChange={(e) => setNewTerm(e.target.value)}
                      aria-label="Add a glossary term"
                    />
                    <button type="submit" className="vrws-add-btn">Add</button>
                  </form>
                </div>

                <div className={`vrws-morph-card phase-${morphPhase}`} ref={morphRef}>
                  <div className="vrws-tasks-head">
                    <span className="vrws-tasks-title">Tasks</span>
                    <span className="vrws-tag vrws-tag-sand vrws-count-pill">{doneTaskCount}/{heidiTasks.length}</span>
                  </div>
                  <div className="vrws-tasks-body">
                    {heidiTasks.map((t, i) => (
                      <button
                        key={t.id}
                        ref={(el) => {
                          taskRefs.current[i] = el;
                        }}
                        type="button"
                        className={`vrws-task-item${t.done ? ' done' : ''}${clickedTask === t.id ? ' just-clicked' : ''}`}
                        aria-pressed={t.done}
                        onClick={() => toggleTask(t.id)}
                      >
                        <span className="vrws-task-check" aria-hidden="true">
                          {t.done && (
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" aria-hidden="true">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                        </span>
                        <span>
                          <span className="vrws-task-text">{t.text}</span>
                          <span className="vrws-task-tags">
                            {t.tags.map((tg) => (
                              <span key={tg.l} className={`vrws-tag ${tg.c}`}>{tg.l}</span>
                            ))}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <svg
                  className="vrws-cursor"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  style={{
                    opacity: cursor.opacity,
                    transform: `translate(${cursor.x}px, ${cursor.y}px) scale(${cursor.scale})`,
                  }}
                >
                  <path d="M4.5 2.5L19.5 11.2L12.4 12.9L9.4 19.6L4.5 2.5Z" fill="#141413" stroke="#FFFFFF" strokeWidth="1.8" strokeLinejoin="round" />
                </svg>
              </div>
            )}

            {tab === 'device' && (
              <>
                <div className="vrws-soundwave" aria-hidden="true">
                  <div className="vrws-wave-ring" />
                  <div className="vrws-wave-ring" />
                  <div className="vrws-wave-ring" />
                </div>
                <div className="vrws-device-col">
                  <div className="vrws-device-top">
                    <span className="vrws-tag vrws-tag-glass">48 kHz studio capture</span>
                    <span className="vrws-tag vrws-tag-glass">14 ms · -18 dBFS</span>
                  </div>
                  <div className="vrws-mic-card">
                    <div className="vrws-mic-row">
                      <div>
                        <div className="vrws-mic-name">Shure MV7 · USB-C</div>
                        <div className="vrws-mic-status" aria-live="polite">{sweepStatus}</div>
                      </div>
                      <div className="vrws-wave-bars" aria-hidden="true">
                        {micLevels.map((h, i) => (
                          <span key={i} className="vrws-wave-bar" style={{ height: `${h}px` }} />
                        ))}
                      </div>
                    </div>
                    <div className="vrws-sweep-track">
                      <div className="vrws-sweep-fill" style={{ width: `${sweepPct}%` }} />
                    </div>
                  </div>
                </div>
              </>
            )}

            {tab === 'assignments' && (
              <div className="vrws-assign-wrap">
                <div className="vrws-assign-back" aria-hidden="true" />
                <div
                  className="vrws-sheet vrws-assign-card"
                  style={{
                    transform: assignLeaving === 'keep'
                      ? 'translateX(26px) rotate(2deg)'
                      : assignLeaving === 'pass'
                        ? 'translateX(-26px) rotate(-2deg)'
                        : undefined,
                    opacity: assignLeaving ? 0.28 : undefined,
                  }}
                >
                  <div className="vrws-sheet-top">
                    <span className="vrws-sheet-pill" style={{ color: '#A6472B' }}>{curAssign.time}</span>
                    <span className="vrws-sheet-pill">{curAssign.pair}</span>
                  </div>
                  <div className="vrws-assign-kicker">Staged brief · HIPAA room</div>
                  <div className="vrws-assign-title">{curAssign.title}</div>
                  <div className="vrws-assign-meta">{curAssign.meta}</div>
                  <div className="vrws-assign-note">{curAssign.note}</div>
                </div>
                <div className="vrws-orb-row">
                  <button type="button" className="vrws-orb-btn" onClick={() => cycleAssignment('pass')}>Pass</button>
                  <button type="button" className="vrws-orb-btn keep" onClick={() => cycleAssignment('keep')}>Accept</button>
                </div>
              </div>
            )}

            {tab === 'availability' && (
              <div className="vrws-avail-wrap">
                <div className="vrws-avail-card">
                  <div className="vrws-scan-beam" aria-hidden="true" />
                  <div className="vrws-avail-head">
                    <div>
                      <div className="vrws-avail-title">Weekly calm rhythm</div>
                      <div className="vrws-avail-hint">Click any translucent block to cycle its guard</div>
                    </div>
                    <span className="vrws-tag vrws-tag-glass">UTC+6</span>
                  </div>
                  <div className="vrws-day-strip" role="group" aria-label="Day">
                    {AVAIL_DAYS.map((day) => (
                      <button
                        key={day}
                        type="button"
                        className={`vrws-day-pill${availDay === day ? ' active' : ''}`}
                        aria-pressed={availDay === day}
                        onClick={() => setAvailDay(day)}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                  <div className="vrws-blocks-stack">
                    {availBlocks.map((b) => {
                      const statusLabel = b.status === 'open' ? 'Open' : b.status === 'protected' ? 'Protected' : 'Buffer';
                      const tagClass = b.status === 'open' ? 'vrws-tag-sage' : b.status === 'protected' ? 'vrws-tag-rose' : 'vrws-tag-blue';
                      return (
                        <button
                          key={b.id}
                          type="button"
                          className={`vrws-block-btn status-${b.status}${flippedBlock === b.id ? ' just-flipped' : ''}`}
                          aria-label={`${b.label}, ${b.time}, currently ${statusLabel}. Activate to cycle its guard.`}
                          onClick={() => cycleAvailBlock(b.id)}
                        >
                          <span className="vrws-block-side">
                            <span className="vrws-status-dot" aria-hidden="true" />
                            <span>
                              <span className="vrws-block-when">{availDay} · {b.time}</span>
                              <span className="vrws-block-label">{b.label}</span>
                            </span>
                          </span>
                          <span className={`vrws-tag ${tagClass}`}>{statusLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="vrws-avail-summary" aria-live="polite">
                  <span className="open-count">● {openCount} Open windows</span>
                  <span className="prot-count">● {protCount} Protected</span>
                  <span className="zero-overlap">Zero overlap</span>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            className="vrws-pause-btn"
            aria-label={pausedLocal ? 'Resume stage motion' : 'Pause stage motion'}
            aria-pressed={pausedLocal}
            title="Pause or resume motion"
            onClick={() => setPausedLocal((p) => !p)}
          >
            {pausedLocal ? (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <polygon points="6 4 20 12 6 20 6 4" />
              </svg>
            ) : (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            )}
          </button>
        </article>
      </div>

      <div className={`vrws-toast${toast ? ' show' : ''}`} role="status" aria-live="polite">
        {toast ?? ''}
      </div>
    </div>
  );
}
