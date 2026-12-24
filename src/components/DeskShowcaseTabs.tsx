import { useEffect, useRef, useState } from 'react';
import './desk-showcase-tabs.css';

/* ---- Part A: 4-Tab Progress-Underline Feature Showcase ---- */
type TabId = 'focus' | 'links' | 'highlights' | 'scripts';

interface ShowcaseTab {
  id: TabId;
  label: string;
}

const TABS: readonly ShowcaseTab[] = [
  { id: 'focus', label: 'Focus Mode' },
  { id: 'links', label: 'Glossary Links' },
  { id: 'highlights', label: 'Saving Highlights' },
  { id: 'scripts', label: 'Script Recognition' },
];

const SCRIPT_SETS = [
  {
    id: 'consent',
    label: 'Consent',
    term: 'informed consent',
    enBefore: 'Confirm ',
    enAfter: ' calmly before the procedure.',
    fr: 'consentement éclairé',
    frBefore: 'Vérifier le ',
    frAfter: ' avant la séance.',
    ar: 'الموافقة المستنيرة',
    arBefore: 'تأكيد ',
    arAfter: ' بهدوء قبل الإجراء.',
  },
  {
    id: 'pressure',
    label: 'Pressure',
    term: 'blood pressure',
    enBefore: 'Verify the baseline ',
    enAfter: ' reading prior to triage.',
    fr: 'tension artérielle',
    frBefore: 'Confirmer la ',
    frAfter: ' avant le triage.',
    ar: 'ضغط الدم',
    arBefore: 'التحقق من قراءة ',
    arAfter: ' قبل الفرز.',
  },
  {
    id: 'prejudice',
    label: 'Legal',
    term: 'without prejudice',
    enBefore: 'Counsel agreed to speak ',
    enAfter: ' during settlement.',
    fr: 'sous toutes réserves',
    frBefore: 'Échanger ',
    frAfter: ' pendant la médiation.',
    ar: 'دون إجحاف',
    arBefore: 'التحدث ',
    arAfter: ' خلال جلسة التسوية.',
  },
] as const;

const LINKED_TERMS = {
  consent: {
    term: 'informed consent',
    pair: 'EN ↔ ES',
    target: 'consentimiento informado',
    context: 'Cardiology briefing · Updated locally before clinic start.',
  },
  prejudice: {
    term: 'without prejudice',
    pair: 'EN ↔ ES',
    target: 'sin perjuicio',
    context: 'Legal register · Preserved verbatim in settlement calls.',
  },
  pressure: {
    term: 'blood pressure',
    pair: 'EN ↔ FR',
    target: 'tension artérielle',
    context: 'Intake triage · Confirm systolic / diastolic unit clarity.',
  },
} as const;

const HIGHLIGHT_SETS = {
  en: {
    label: 'English',
    dir: 'ltr' as const,
    lang: 'en',
    lines: [
      'Confirm informed consent calmly before the procedure.',
      'Preserve the speaker’s exact tone and register.',
      'Every note stays solely on your local desk.',
    ],
  },
  ar: {
    label: 'Arabic',
    dir: 'rtl' as const,
    lang: 'ar',
    lines: [
      'تأكيد الموافقة المستنيرة بهدوء قبل الإجراء.',
      'الحفاظ على نبرة المتحدث وسجله اللغوي بدقة.',
      'تبقى كل ملاحظة على مكتبك المحلي فقط.',
    ],
  },
  fr: {
    label: 'French',
    dir: 'ltr' as const,
    lang: 'fr',
    lines: [
      'Vérifier le consentement éclairé avant la séance.',
      'Préserver le ton et le registre exacts.',
      'Chaque note reste uniquement sur votre bureau local.',
    ],
  },
} as const;

type HighlightLang = keyof typeof HIGHLIGHT_SETS;

type LinkedTermKey = keyof typeof LINKED_TERMS;

function FeatureIcon({ kind }: { kind: TabId }) {
  if (kind === 'focus') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
        <path d="M9 10h6M9 14h4" />
      </svg>
    );
  }
  if (kind === 'links') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H12v18H4.5A2.5 2.5 0 0 1 2 18.5v-13Z" />
        <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H12v18h7.5a2.5 2.5 0 0 0 2.5-2.5v-13Z" />
      </svg>
    );
  }
  if (kind === 'highlights') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
        <path d="M9 16l3-8 3 8M10.2 13.4h3.6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1" />
      <path d="m22 22-5-10-5 10M14 18h6" />
    </svg>
  );
}

export function DeskShowcaseTabs() {
  const [activeTab, setActiveTab] = useState<TabId>('highlights');
  const [tabPaused, setTabPaused] = useState(false);
  const [dimmedFocus, setDimmedFocus] = useState(false);
  const [activeLink, setActiveLink] = useState<LinkedTermKey>('consent');
  const [highlightLang, setHighlightLang] = useState<HighlightLang>('en');
  const [highlightSaved, setHighlightSaved] = useState(false);
  const [scriptSetIdx, setScriptSetIdx] = useState(0);
  const [scriptScanIdx, setScriptScanIdx] = useState(1);
  const [scriptsPaused, setScriptsPaused] = useState(false);
  const [receiptChecks, setReceiptChecks] = useState<Record<string, boolean>>({
    mic: true,
    terms: false,
    tz: true,
    quiet: false,
    backup: true,
  });
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const sectionRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);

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
      { threshold: 0.12 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || tabPaused || reduced) return;
    const id = window.setInterval(() => {
      setActiveTab((prev) => {
        const i = TABS.findIndex((t) => t.id === prev);
        return TABS[(i + 1) % TABS.length].id;
      });
    }, 6200);
    return () => window.clearInterval(id);
  }, [inView, tabPaused, reduced]);

  useEffect(() => {
    if (!highlightSaved) return;
    const t = window.setTimeout(() => setHighlightSaved(false), 1800);
    return () => window.clearTimeout(t);
  }, [highlightSaved]);

  const isHighlightSaved = activeTab === 'highlights' && highlightSaved;

  // Live local matching activity inside the Script Recognition print stack (image-216)
  useEffect(() => {
    if (activeTab !== 'scripts' || !inView || reduced || scriptsPaused) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setScriptScanIdx((curr) => {
        const next = (curr + 1) % 3;
        if (next === 0) {
          setScriptSetIdx((s) => (s + 1) % SCRIPT_SETS.length);
        }
        return next;
      });
    }, 1150);
    return () => window.clearInterval(id);
  }, [activeTab, inView, reduced, scriptsPaused]);

  const toggleReceipt = (k: string) => {
    setReceiptChecks((prev) => ({ ...prev, [k]: !prev[k] }));
  };

  return (
    <section
      ref={sectionRef}
      id="desk-index"
      className={`di-wrap${inView ? ' is-inview' : ''}${reduced ? ' is-reduced' : ''}`}
      aria-label="Desk capabilities and workspace modes"
    >
      {/* Note cards, filters & search moved directly into Live Recall Cinema (#motion-live-search) so there is zero duplication */}
      {/* 2x2 Serene Matte Ambient Mesh Bento Mosaic */}
      <div className="di-mosaic">
        {/* Tile 1: Scalloped Perforated Receipt Slip over Sunlit Apricot-Cream */}
        <article className="di-tile di-tile--linen">
          <div className="di-tile__stage">
            <div className="di-receipt">
              <p className="di-receipt__head">Before you unmute:</p>
              <ul>
                {[
                  { key: 'mic', text: 'Headset microphone level' },
                  { key: 'terms', text: 'Cardiology glossary set' },
                  { key: 'tz', text: 'Clinic UTC time offset' },
                  { key: 'quiet', text: 'Local-only room confirmed' },
                  { key: 'backup', text: 'Backup quiet line ready' },
                ].map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      className={`di-receipt__btn${receiptChecks[item.key] ? ' is-done' : ''}`}
                      onClick={() => toggleReceipt(item.key)}
                    >
                      <span className="di-receipt__dot" aria-hidden="true">
                        {receiptChecks[item.key] ? '✓' : ''}
                      </span>
                      <span>{item.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <svg className="di-receipt__tooth" viewBox="0 0 240 14" preserveAspectRatio="none" aria-hidden="true">
                <path
                  d="M0 0 H240 V6 Q234 14 228 6 Q222 14 216 6 Q210 14 204 6 Q198 14 192 6 Q186 14 180 6 Q174 14 168 6 Q162 14 156 6 Q150 14 144 6 Q138 14 132 6 Q126 14 120 6 Q114 14 108 6 Q102 14 96 6 Q90 14 84 6 Q78 14 72 6 Q66 14 60 6 Q54 14 48 6 Q42 14 36 6 Q30 14 24 6 Q18 14 12 6 Q6 14 0 6 Z"
                  fill="#ffffff"
                />
              </svg>
            </div>
          </div>
          <div className="di-tile__caption">
            <h3 className="di-tile__title">Notes that keep up with the brief</h3>
            <p className="di-tile__desc">Checklists live beside each brief, so nothing waits until the call starts.</p>
          </div>
        </article>

        {/* Tile 2: Terms that point back — bidirectional sheet with soft vanishing bottom mask */}
        <article className="di-tile di-tile--mist">
          <div className="di-tile__stage">
            <div className="di-fade-sheet">
              <p className="di-fade-prose">
                Confirm{' '}
                <span className="di-prism-pill">informed consent</span>{' '}
                prior to outpatient intake, keep settlement phrasing{' '}
                <span className="di-prism-pill di-prism-pill--warm">without prejudice</span>
                , and verify baseline readings calmly before speaking.
              </p>
              <p className="di-fade-prose di-fade-prose--ghost">
                Every paired note stays linked directly on your desk without folders, cloud uploads, or background recordings.
              </p>
            </div>
          </div>
          <div className="di-tile__caption">
            <h3 className="di-tile__title">Terms that point back</h3>
            <p className="di-tile__desc">Link a briefing to its glossary entries — and back again, in either direction.</p>
          </div>
        </article>

        {/* Tile 3: Read Without Distractions (Warm Sand Oat Ivory) */}
        <article className="di-tile di-tile--sage">
          <div className="di-tile__stage">
            <div className="di-fade-sheet di-fade-sheet--article">
              <span className="di-article-mast">briefing</span>
              <h4>Four registers: what shifts between clinic and court</h4>
              <p>
                We can pick out one unfamiliar term inside a crowded sentence and hold its exact tone calmly. Good preparation filters out the clutter so the conversation itself gets your full attention.
              </p>
            </div>
          </div>
          <div className="di-tile__caption">
            <h3 className="di-tile__title">Clean paper, no chrome</h3>
            <p className="di-tile__desc">Dense briefs on calm paper. No chrome, no feeds, no noise.</p>
          </div>
        </article>

        {/* Tile 4: Top of Mind Overlapping Cluster + Curved Terracotta Ribbon (image-107 cadence) */}
        <article className="di-tile di-tile--stone">
          <div className="di-tile__stage di-tile__stage--cluster">
            <svg className="di-ribbon" viewBox="0 0 280 200" fill="none" aria-hidden="true">
              <path
                d="M36 142 C 92 204, 212 186, 232 98 C 244 46, 200 18, 150 28"
                stroke="#d96b4a"
                strokeWidth="4.5"
                strokeLinecap="round"
                opacity="0.88"
              />
            </svg>
            <div className="di-mini-quote">
              <span className="di-mini-quote__m" aria-hidden="true">“</span>
              <p>The interpreter who prepares calmly carries the room more gracefully.</p>
              <span className="di-mini-quote__m" aria-hidden="true">”</span>
            </div>
            <div className="di-mini-deck di-mini-deck--spruce">
              <span>EN ↔ ES</span>
              <strong>Cardiology</strong>
            </div>
            <div className="di-mini-deck di-mini-deck--brass">
              <span>EN ↔ FR</span>
              <strong>Intake</strong>
            </div>
          </div>
          <div className="di-tile__caption">
            <h3 className="di-tile__title">Pinned, not buried</h3>
            <p className="di-tile__desc">High-stakes scripts and decks pinned together — no folder archaeology.</p>
          </div>
        </article>
      </div>

      {/* 4-Tab Hairline Progress Showcase */}
      <div
        className="di-tabs-shell"
        onMouseEnter={() => setTabPaused(true)}
        onMouseLeave={() => setTabPaused(false)}
      >
        <div className="di-tablist" role="tablist" aria-label="Explore desk capabilities">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`di-tab${isActive ? ' is-active' : ''}${tabPaused || reduced ? ' is-paused' : ''}`}
                onClick={() => {
                  setActiveTab(tab.id);
                  setTabPaused(true);
                }}
              >
                <span className="di-tab__track" aria-hidden="true">
                  <i className="di-tab__fill" />
                </span>
                <span className="di-tab__label">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="di-panel" role="tabpanel" aria-label={TABS.find((t) => t.id === activeTab)?.label}>
          {activeTab === 'focus' && (
            <div className={`di-feat-card di-feat-card--focus${dimmedFocus ? ' is-dimmed' : ''}`}>
              <div className="di-feat-copy">
                <span className="di-feat-icon"><FeatureIcon kind="focus" /></span>
                <h3>Focus Mode</h3>
                <p>
                  Quiet every panel except the phrase in front of you. Enter reading focus for high-stakes clinics or depositions.
                </p>
                <button
                  type="button"
                  className="di-feat-link"
                  aria-pressed={dimmedFocus}
                  onClick={() => setDimmedFocus((d) => !d)}
                >
                  <span>{dimmedFocus ? 'Restore desk chrome' : 'Enter calm focus'}</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
              <div className="di-feat-stage">
                <div className="di-feat-stack">
                  <span className="di-feat-ghost" aria-hidden="true" />
                  <article className="di-feat-focus-card">
                    <button
                      type="button"
                      className="di-focus-corner"
                      aria-label={dimmedFocus ? 'Restore desk chrome' : 'Expand calm focus'}
                      aria-pressed={dimmedFocus}
                      onClick={() => setDimmedFocus((d) => !d)}
                    >
                      <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d={dimmedFocus ? 'M6 12 12 6M8 6h4v4' : 'M12 6 6 12M10 12H6V8'} />
                      </svg>
                    </button>
                    <span className="di-feat-focus-mark" aria-hidden="true">
                      <FeatureIcon kind="focus" />
                    </span>
                    <strong className="di-feat-focus-title">
                      {dimmedFocus ? 'Focus Mode Active' : 'consentimiento informado'}
                    </strong>
                    <p className="di-feat-focus-sub">
                      {dimmedFocus
                        ? 'Only the essentials are shown.'
                        : 'informed consent · Cardiology · EN ↔ ES'}
                    </p>
                    <span className="di-feat-focus-note">
                      No alerts, sidebars, or recordings enter the room.
                    </span>
                  </article>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'links' && (
            <div className="di-feat-card di-feat-card--links">
              <div className="di-feat-copy">
                <span className="di-feat-icon"><FeatureIcon kind="links" /></span>
                <h3>Glossary Links</h3>
                <p>
                  Access helpful terminology and context instantly. Hover or click any inline term to inspect its paired card.
                </p>
                <span className="di-feat-meta">EN ↔ ES · EN ↔ FR · Local desk</span>
              </div>
              <div className="di-feat-stage">
                <div className="di-links-mini">
                  <div className="di-links-mini__back">
                    <p className="di-links-mini__prose">
                      Confirm{' '}
                      <button
                        type="button"
                        className={`di-link-pill${activeLink === 'consent' ? ' is-active' : ''}`}
                        onClick={() => setActiveLink('consent')}
                        onMouseEnter={() => setActiveLink('consent')}
                      >
                        informed consent
                      </button>{' '}
                      prior to intake, keep phrasing{' '}
                      <button
                        type="button"
                        className={`di-link-pill${activeLink === 'prejudice' ? ' is-active' : ''}`}
                        onClick={() => setActiveLink('prejudice')}
                        onMouseEnter={() => setActiveLink('prejudice')}
                      >
                        without prejudice
                      </button>
                      , and check{' '}
                      <button
                        type="button"
                        className={`di-link-pill${activeLink === 'pressure' ? ' is-active' : ''}`}
                        onClick={() => setActiveLink('pressure')}
                        onMouseEnter={() => setActiveLink('pressure')}
                      >
                        blood pressure
                      </button>{' '}
                      units calmly.
                    </p>
                    <svg className="di-links-mini__cursor" viewBox="0 0 20 22" fill="none" aria-hidden="true">
                      <path d="M3.2 2.2 16.5 11.4l-6.1 1.3-2.6 5.8L3.2 2.2Z" fill="#14161a" stroke="#ffffff" strokeWidth="1.6" strokeLinejoin="round" />
                    </svg>
                  </div>

                  <div className="di-links-mini__pop" key={activeLink}>
                    <div className="di-links-mini__pop-head">
                      <span className="di-links-mini__pair">{LINKED_TERMS[activeLink].pair}</span>
                      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M9.5 3H13v3.5M13 3 7.5 8.5M11.5 9.5v2.2a1.3 1.3 0 0 1-1.3 1.3H4.3A1.3 1.3 0 0 1 3 11.7V5.8a1.3 1.3 0 0 1 1.3-1.3h2.2" />
                      </svg>
                    </div>
                    <strong>{LINKED_TERMS[activeLink].target}</strong>
                    <p>{LINKED_TERMS[activeLink].context}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'highlights' && (() => {
            const hl = HIGHLIGHT_SETS[highlightLang];
            return (
              <div className="di-feat-card di-feat-card--highlights">
                <div className="di-feat-copy">
                  <span className="di-feat-icon"><FeatureIcon kind="highlights" /></span>
                  <h3>Saving Highlights</h3>
                  <p>
                    See the active line of your briefing at a glance and save key phrases straight to your personal browser desk.
                  </p>
                  <button
                    type="button"
                    className={`di-hl-btn${isHighlightSaved ? ' is-saved' : ''}`}
                    onClick={() => setHighlightSaved((s) => !s)}
                  >
                    {isHighlightSaved ? '✓ Saved locally' : 'Save Highlight'}
                  </button>
                </div>
                <div className="di-feat-stage">
                  <div className="di-feat-stack">
                    <span className="di-feat-ghost" aria-hidden="true" />
                    <div className="di-hl-card">
                      <div className="di-hl-langs" role="group" aria-label="Switch highlight language">
                        {(['ar', 'en', 'fr'] as const).map((code) => (
                          <button
                            key={code}
                            type="button"
                            className={`di-hl-lang${highlightLang === code ? ' is-active' : ''}`}
                            aria-pressed={highlightLang === code}
                            onClick={() => setHighlightLang(code)}
                          >
                            {HIGHLIGHT_SETS[code].label}
                          </button>
                        ))}
                      </div>
                      <div key={highlightLang} className="di-hl-lines" dir={hl.dir} lang={hl.lang}>
                        <p className="di-hl-line di-hl-line--lead">
                          <mark className={`di-hl-mark${isHighlightSaved ? ' is-saved' : ''}`}>
                            {hl.lines[0]}
                          </mark>
                        </p>
                        <p className="di-hl-line">{hl.lines[1]}</p>
                        <p className="di-hl-line di-hl-line--quiet">{hl.lines[2]}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {activeTab === 'scripts' && (() => {
            const activeScript = SCRIPT_SETS[scriptSetIdx];
            const arLit = !reduced && scriptScanIdx === 0;
            const enLit = reduced || scriptScanIdx === 1;
            const frLit = !reduced && scriptScanIdx === 2;
            return (
              <div
                className="di-feat-card di-feat-card--scripts"
                onMouseEnter={() => setScriptsPaused(true)}
                onMouseLeave={() => setScriptsPaused(false)}
              >
                <div className="di-feat-copy">
                  <span className="di-feat-icon"><FeatureIcon kind="scripts" /></span>
                  <h3>Find text across scripts</h3>
                  <p>Matched locally · 3 scripts — zero cloud upload.</p>
                  <div className="di-cosmos-seg" role="group" aria-label="Switch matched phrase">
                    {SCRIPT_SETS.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`di-cosmos-seg__btn${idx === scriptSetIdx ? ' is-active' : ''}`}
                        aria-label={`Inspect ${item.term}`}
                        aria-pressed={idx === scriptSetIdx}
                        onClick={() => {
                          setScriptSetIdx(idx);
                          setScriptScanIdx(1);
                        }}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="di-feat-stage">
                  <div className="di-script-stack" aria-label="Multilingual script specimen cards">
                    <button
                      type="button"
                      className={`di-script-row${arLit ? ' is-lit' : ''}`}
                      dir="rtl"
                      lang="ar"
                      onClick={() => setScriptScanIdx(0)}
                    >
                      <span className="di-script-row__body di-script-row__body--ar">
                        <span key={`${activeScript.id}-ar`}>
                          {activeScript.arBefore}
                          <strong>{activeScript.ar}</strong>
                          {activeScript.arAfter}
                        </span>
                      </span>
                      <span className="di-script-row__meta">
                        <small>AR</small>
                        <i className="di-script-row__check" aria-hidden="true">{arLit ? '✓' : ''}</i>
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`di-script-row${enLit ? ' is-lit' : ''}`}
                      lang="en"
                      onClick={() => setScriptScanIdx(1)}
                    >
                      <span className="di-script-row__body">
                        <span key={`${activeScript.id}-en`}>
                          {activeScript.enBefore}
                          <strong>{activeScript.term}</strong>
                          {activeScript.enAfter}
                        </span>
                      </span>
                      <span className="di-script-row__meta">
                        <small>EN</small>
                        <i className="di-script-row__check" aria-hidden="true">{enLit ? '✓' : ''}</i>
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`di-script-row${frLit ? ' is-lit' : ''}`}
                      lang="fr"
                      onClick={() => setScriptScanIdx(2)}
                    >
                      <span className="di-script-row__body di-script-row__body--fr">
                        <span key={`${activeScript.id}-fr`}>
                          {activeScript.frBefore}
                          <strong>{activeScript.fr}</strong>
                          {activeScript.frAfter}
                        </span>
                      </span>
                      <span className="di-script-row__meta">
                        <small>FR</small>
                        <i className="di-script-row__check" aria-hidden="true">{frLit ? '✓' : ''}</i>
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </section>
  );
}
