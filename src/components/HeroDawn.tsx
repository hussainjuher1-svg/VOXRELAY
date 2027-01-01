import { useEffect, useState } from 'react';
import { BookOpen, CalendarDays, ClipboardList, Languages, Mic, Play, ShieldCheck } from 'lucide-react';
import { WalkthroughModal } from './WalkthroughModal';
import './hero-dawn.css';

const CHECK_ORDER = ['Terms', 'Brief', 'Microphone', 'Hours'] as const;
const SESSIONS = [
  { id: 'cardiology', label: 'Cardiology intake · 2:00' },
  { id: 'asylum', label: 'Asylum hearing · 4:15' },
  { id: 'board', label: 'Board briefing · 9:30' },
] as const;
const LIGHT_LABELS = [
  'Pre-dawn quiet',
  'First light · 25%',
  'Warming · 50%',
  'Almost there · 75%',
  'Full light · Ready',
] as const;
type SessionId = (typeof SESSIONS)[number]['id'];

const HERO_CARDS = [
  {
    Icon: BookOpen,
    title: 'Bilingual glossaries',
    desc: 'Stage terminology in your language pair before every session.',
    href: '/for-interpreters',
    featured: false,
  },
  {
    Icon: ClipboardList,
    title: 'Session briefs',
    desc: 'Names, citations, and context settled in quiet before dial-in.',
    href: '/how-it-works',
    featured: true,
  },
  {
    Icon: Mic,
    title: 'Device check',
    desc: 'A local sound check — zero audio leaves your browser.',
    href: '/login?returnTo=/app',
    featured: false,
  },
  {
    Icon: CalendarDays,
    title: 'Availability',
    desc: 'Share your windows; organizations coordinate around you.',
    href: '/for-interpreters',
    featured: false,
  },
  {
    Icon: ShieldCheck,
    title: 'Privacy charter',
    desc: 'Plain-language boundaries for calls, notes, and recordings.',
    href: '/privacy-charter',
    featured: false,
  },
  {
    Icon: Languages,
    title: '103 languages',
    desc: 'Preparation built for the way interpreters actually work.',
    href: '/how-it-works',
    featured: false,
  },
] as const;

/**
 * Twilight Studio hero: full-bleed 35mm photograph with the 4-step
 * progressive tungsten illumination engine driven by the readiness dock.
 * Auto-cycles 0/4 → 1/4 → 2/4 → 3/4 → 4/4 (2900ms hold at full light);
 * clicking a check pill pauses the cycle and toggles that stage; the
 * Auto toggle resumes/pauses. Honors the site-wide motion-pause signal
 * (voxrelay:motion-pause) and prefers-reduced-motion (defaults to 4/4).
 */
export default function HeroDawn() {
  const reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [checks, setChecks] = useState<boolean[]>(() =>
    reducedMotion ? [true, true, true, true] : [true, false, false, false],
  );
  const [autoCycle, setAutoCycle] = useState(!reducedMotion);
  const [sessionId, setSessionId] = useState<SessionId>('cardiology');
  const [navPaused, setNavPaused] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const done = checks.filter(Boolean).length;
  const effectivePaused = navPaused || reducedMotion;

  // Site-wide motion-pause signal (voxrelay:motion-pause / reduced motion) —
  // freezes the auto-cycle and ambient/prismatic animation, like the other
  // landing stages.
  useEffect(() => {
    const onPause = (e: Event) => {
      const detail = (e as CustomEvent<{ paused?: boolean }>).detail;
      setNavPaused(Boolean(detail?.paused));
    };
    window.addEventListener('voxrelay:motion-pause', onPause);
    return () => window.removeEventListener('voxrelay:motion-pause', onPause);
  }, []);

  // Auto-cycle: step every 1350ms (1050ms from 0/4), hold 2900ms at 4/4.
  useEffect(() => {
    if (!autoCycle || effectivePaused) return;
    const delay = done === 4 ? 2900 : done === 0 ? 1050 : 1350;
    const timer = window.setTimeout(() => {
      const next = (done + 1) % 5;
      setChecks(CHECK_ORDER.map((_, i) => i < next));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [autoCycle, effectivePaused, checks, done]);

  const stepTo = (n: number) => setChecks(CHECK_ORDER.map((_, i) => i < n));

  const toggleCheck = (idx: number) => {
    setAutoCycle(false);
    setChecks((prev) => prev.map((v, i) => (i === idx ? !v : v)));
  };

  const selectSession = (id: SessionId) => {
    setSessionId(id);
    stepTo(0);
  };

  const status =
    done === 4 ? "You're ready." : done === 0 ? 'Preparing session…' : `${done} of 4 settled.`;

  return (
    <section
      id="voxrelay-hero"
      className={`twilight-hero${navPaused ? ' is-paused' : ''}`}
      data-light-level={done}
      aria-label="VoxRelay Hero"
    >
      <div className="hero-bg-layer">
        <img
          className="ambient-photo"
          src="/images/hero/twilight-studio.webp"
          alt="Quiet interpreting desk at twilight with warm brass desk lamp, open linen notebook, and studio headphones"
          loading="eager"
          decoding="sync"
          width={1344}
          height={756}
          fetchPriority="high"
        />
        <div className="hero-dark-veil" />
        <div className="hero-light-bloom" />
        <div className="hero-readability-scrim" />
      </div>

      <div className="hero-split">
      <main className="hero-center">
        <div className="kicker-line">Infrastructure for human interpreters</div>
        <h1 className="hero-h1">
          Composed before
          <br />
          the first word.
        </h1>
        <p className="hero-sub">
          Every term, brief, and sound check settled in quiet — so when human voices meet, nothing
          stands between them.
        </p>
        <div className="cta-row">
          <a className="btn-primary-ivory" href="/login?mode=signup&returnTo=/app">
            Create your workspace
          </a>
          <a className="btn-glass-dark" href="/contact?audience=organization">
            Request organization access
          </a>
        </div>
        <div className="hero-walkthrough-wrap">
          <button
            type="button"
            className="btn-walkthrough-ghost"
            onClick={() => setWalkthroughOpen(true)}
          >
            <span className="btn-walkthrough-play" aria-hidden="true">
              <Play size={10} fill="currentColor" strokeWidth={0} />
            </span>
            <span>Watch walkthrough (2:54)</span>
          </button>
        </div>
        <p className="reassurance">Free for interpreters. Human-led. No calls, no recordings.</p>
      </main>
        <ul className="hero-cards" aria-label="Workspace capabilities">
          {HERO_CARDS.map((card) => (
            <li key={card.title}>
              <a className={`hero-card${card.featured ? ' is-featured' : ''}`} href={card.href}>
                <span className="hero-card-icon" aria-hidden="true">
                  <card.Icon size={18} strokeWidth={1.75} />
                </span>
                <span className="hero-card-title">{card.title}</span>
                <span className="hero-card-desc">{card.desc}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>

      <div className="dock-wrap">
        <div className="glass-dock prismatic-frame">
          <div className="dock-top-row">
            <div className="dock-session-select" role="group" aria-label="Session examples">
              {SESSIONS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`session-chip${s.id === sessionId ? ' is-active' : ''}`}
                  aria-pressed={s.id === sessionId}
                  onClick={() => selectSession(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="dock-light-meter">
              <span>{LIGHT_LABELS[done]}</span>
              <span className="light-pips" aria-hidden="true">
                {[1, 2, 3, 4].map((n) => (
                  <span key={n} className={`light-pip${n <= done ? ' is-lit' : ''}`} />
                ))}
              </span>
              <button type="button" className="auto-toggle-btn" onClick={() => setAutoCycle((v) => !v)}>
                {`Auto: ${autoCycle && !effectivePaused ? 'On' : 'Off'}`}
              </button>
            </div>
          </div>
          <div className="dock-main-row">
            <div className="dock-status" aria-live="polite">
              {status}
            </div>
            <div className="dock-checks" aria-label="Session readiness">
              {CHECK_ORDER.map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  className={`check-pill${checks[idx] ? ' is-done' : ''}`}
                  aria-pressed={checks[idx]}
                  onClick={() => toggleCheck(idx)}
                >
                  <span className="check-circle" aria-hidden="true">
                    {checks[idx] ? (
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 12 12"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                        focusable="false"
                      >
                        <path d="M2.2 6.2l2.5 2.5 5.1-5.4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : null}
                  </span>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      <WalkthroughModal open={walkthroughOpen} onClose={() => setWalkthroughOpen(false)} />
    </section>
  );
}
