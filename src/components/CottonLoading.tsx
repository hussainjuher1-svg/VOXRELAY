import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import '@fontsource/dm-mono/400.css';
import '@fontsource-variable/fraunces/wght.css';
import { PLATES } from './cotton-loader-plates';
import { clearSignOutIntent, isSignOutIntentFresh } from '../lib/signoutIntent';
import './cotton-loading.css';

export type LoadingPurpose = keyof typeof PLATES | 'navigation';
const PURPOSES: Record<LoadingPurpose, { kicker: string; beats: [string, string][] }> = {
  navigation: { kicker: 'VOXRELAY', beats: [['Opening', 'your page'], ['Preparing', 'your view']] },
  signin: { kicker: 'SIGN IN', beats: [['Verifying', 'your key'], ['Opening', 'your booth']] },
  signout: { kicker: 'SIGN OUT', beats: [['Closing', 'your booth'], ['Returning', 'your key']] },
  signup: { kicker: 'SIGN UP', beats: [['Setting', 'your profile'], ['Preparing', 'your desk']] },
  create: { kicker: 'NEW WORKSPACE', beats: [['Weaving', 'a quiet room'], ['Binding', 'language pairs']] },
  session: { kicker: 'LIVE SESSION', beats: [['Tuning', 'local audio'], ['Bringing', 'voices together']] },
  glossary: { kicker: 'TERMINOLOGY', beats: [['Gathering', 'private glossaries'], ['Laying out', 'your brief']] },
  org: { kicker: 'ORGANIZATION', beats: [['Aligning', 'the roster'], ['Syncing', 'room rules']] },
  debrief: { kicker: 'DEBRIEF', beats: [['Folding', 'session notes'], ['Sealing', 'your handoff']] },
};

export function purposeForPath(path: string): LoadingPurpose {
  const value = path.toLowerCase();
  if (value.includes('mode=signup') || value.includes('signup')) return 'signup';
  if (value.includes('/login') || value.includes('signin')) return 'signin';
  if (value.includes('close') || value.includes('debrief') || value.includes('notes')) return 'debrief';
  if (value.includes('session')) return 'session';
  if (value.includes('terminology') || value.includes('glossary')) return 'glossary';
  if (value.includes('organization') || value.includes('/org')) return 'org';
  if (value.includes('onboarding') || value.includes('workspace')) return 'create';
  if (value.includes('/app')) return 'create';
  return 'navigation';
}

type Controller = { begin: (purpose?: LoadingPurpose) => () => void; pulse: (purpose?: LoadingPurpose) => void };
const LoadingContext = createContext<Controller | null>(null);
export function useCottonLoading() { return useContext(LoadingContext); }

/** Register real pending work; overlapping operations keep the overlay visible until all finish. */
export function useCottonPending(active: boolean, purpose?: LoadingPurpose) {
  const loading = useCottonLoading();
  useEffect(() => active && loading ? loading.begin(purpose) : undefined, [active, loading, purpose]);
}

function CottonOverlay({ purpose }: { purpose: LoadingPurpose }) {
  const [beat, setBeat] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const data = PURPOSES[purpose];
  useEffect(() => { setBeat(0); const timer = window.setInterval(() => setBeat(i => (i + 1) % data.beats.length), 3100); return () => window.clearInterval(timer); }, [data]);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  const [lead, focus] = data.beats[beat];
  const chars = (value: string, start: number) => Array.from(value).map((ch, i) => (
    <span key={`${start}-${i}`} className="cotton-loader__char" style={{ '--char-delay': `${(start + i) * 36}ms` } as CSSProperties}>{ch}</span>
  ));
  return (
    <div className="cotton-loader" role="status" aria-live="polite" aria-label={`${data.kicker}: ${lead} ${focus}`} tabIndex={-1} ref={ref}>
      <div className="cotton-loader__grain" aria-hidden="true" />
      <div className="cotton-loader__content" aria-hidden="true">
        <svg className="cotton-loader__plate" viewBox="0 0 210 124" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="wovenGreenLinen" patternUnits="userSpaceOnUse" width="120" height="120"><image href="/images/loader/woven-green-linen.jpg" width="120" height="120" preserveAspectRatio="xMidYMid slice" /></pattern>
            <filter id="inkEtch" x="-6%" y="-6%" width="112%" height="112%"><feTurbulence type="fractalNoise" baseFrequency="0.042" numOctaves="2" seed="5" result="noise" /><feDisplacementMap in="SourceGraphic" in2="noise" scale="1.3" /></filter>
            <filter id="linenDepth" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#141413" floodOpacity="0.16" /></filter>
          </defs>
          <g dangerouslySetInnerHTML={{ __html: PLATES[purpose === 'navigation' ? 'signin' : purpose] }} />
        </svg>
        <div className="cotton-loader__type">
          <div className="cotton-loader__kicker">{data.kicker}</div>
          <div className="cotton-loader__word" key={`${purpose}-${beat}`}>
            {chars(`${lead} `, 0)}<span className="cotton-loader__focus">{chars(focus, lead.length + 1)}</span><span className="cotton-loader__dots"><span>.</span><span>.</span><span>.</span></span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CottonLoadingProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [purpose, setPurpose] = useState<LoadingPurpose | null>(null);
  const tasks = useRef(new Set<symbol>());
  const until = useRef(0);
  const timer = useRef<number | null>(null);
  const previous = useRef(location.pathname + location.search);
  const focused = useRef<HTMLElement | null>(null);

  const begin = useCallback((next: LoadingPurpose = purposeForPath(window.location.pathname + window.location.search)) => {
    const key = Symbol('loading');
    tasks.current.add(key);
    if (!focused.current && document.activeElement instanceof HTMLElement && !document.activeElement.closest('.cotton-loader')) focused.current = document.activeElement;
    until.current = Math.max(until.current, Date.now() + 2000);
    if (timer.current !== null) window.clearTimeout(timer.current);
    setPurpose(next);
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      tasks.current.delete(key);
      if (tasks.current.size === 0) {
        timer.current = window.setTimeout(() => {
          timer.current = null;
          if (tasks.current.size === 0) setPurpose(null);
        }, Math.max(0, until.current - Date.now()));
      }
    };
  }, []);
  const pulse = useCallback((next?: LoadingPurpose) => { begin(next)(); }, [begin]);
  const controller = useMemo(() => ({ begin, pulse }), [begin, pulse]);
  useEffect(() => {
    const current = location.pathname + location.search;
    if (current !== previous.current) {
      previous.current = current;
      // Signing out lands on /login, which would otherwise replay the sign-in
      // overlay. Callers mark that navigation with an explicit purpose.
      const marked = (location.state as { cottonPurpose?: LoadingPurpose } | null)?.cottonPurpose;
      if (marked && marked in PURPOSES) pulse(marked);
      else if (isSignOutIntentFresh() && /^\/login\b/.test(location.pathname)) pulse('signout');
      else { if (!/^\/login\b/.test(location.pathname)) clearSignOutIntent(); pulse(purposeForPath(current)); }
    }
  }, [location.pathname, location.search, location.state, pulse]);
  useEffect(() => {
    // Only the two same-origin workspace frames may request a navigation transition.
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== 'voxrelay-loading-navigation') return;
      const frame = Array.from(document.querySelectorAll('iframe')).find(item => item.contentWindow === event.source);
      if (!frame || !['/interpreter-workspace.html', '/organization-workspace.html'].includes(new URL(frame.src, window.location.href).pathname)) return;
      const section = typeof event.data.section === 'string' ? event.data.section : '';
      const sectionPurpose = purposeForPath(section);
      pulse(sectionPurpose === 'navigation' && frame.src.includes('organization-workspace') ? 'org' : sectionPurpose);
    };
    // Landing markup uses ordinary links rather than React Router links.
    const onLandingLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>('.vox-landing-redesign a[href]');
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || !['/','/contact','/faq','/how-it-works','/interpreters','/login','/organizations','/privacy','/status'].includes(url.pathname) || (url.pathname === window.location.pathname && url.search === window.location.search)) return;
      event.preventDefault();
      navigate(url.pathname + url.search + url.hash);
      if (!url.hash) window.scrollTo({ top: 0, behavior: 'instant' });
    };
    window.addEventListener('message', onMessage);
    document.addEventListener('click', onLandingLink);
    return () => { window.removeEventListener('message', onMessage); document.removeEventListener('click', onLandingLink); };
  }, [navigate, pulse]);
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);
  useEffect(() => {
    if (purpose) {
      if (!focused.current && document.activeElement instanceof HTMLElement && !document.activeElement.closest('.cotton-loader')) focused.current = document.activeElement;
    } else if (focused.current) {
      if (focused.current.isConnected) focused.current.focus({ preventScroll: true });
      focused.current = null;
    }
  }, [purpose]);
  // While the overlay is up, keep keyboard focus on the overlay instead of the
  // content behind it. We intentionally do not mark the wrapper `inert` or
  // `pointer-events: none`: Chromium latches the iframe hit-test state and the
  // workspace frames stop responding to mouse-wheel scrolling even after the
  // overlay is removed. The fixed overlay itself already blocks clicks.
  useEffect(() => {
    if (!purpose) return;
    const onFocusIn = (event: FocusEvent) => {
      const overlay = document.querySelector('.cotton-loader');
      if (!overlay || !(event.target instanceof Node) || overlay.contains(event.target)) return;
      (overlay as HTMLElement).focus({ preventScroll: true });
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, [purpose]);
  return <LoadingContext.Provider value={controller}><div className="cotton-loader__app">{children}</div>{purpose && <CottonOverlay purpose={purpose} />}</LoadingContext.Provider>;
}
