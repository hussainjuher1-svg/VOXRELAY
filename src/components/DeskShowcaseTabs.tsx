import { useEffect, useMemo, useRef, useState } from 'react';
import './desk-showcase-tabs.css';

/* ---- Part A: Personal Desk Index (mymind Use Cases + Anthropic Editorial) ---- */
type IndexTag = 'All' | 'Cardiology' | 'Legal' | 'Intake' | 'Principles';

interface IndexCard {
  id: string;
  tag: Exclude<IndexTag, 'All'>;
  pair: string;
  quote: string;
  source: string;
}

const INDEX_CARDS: readonly IndexCard[] = [
  {
    id: 'c1',
    tag: 'Principles',
    pair: 'Desk ethos',
    quote: 'Preparation is quiet work. The strongest interpreter enters the room before the first syllable.',
    source: 'VoxRelay Charter',
  },
  {
    id: 'c2',
    tag: 'Cardiology',
    pair: 'EN ↔ ES',
    quote: 'informed consent — consentimiento informado. Confirm comprehension calmly without paraphrasing risk.',
    source: 'Outpatient Clinic',
  },
  {
    id: 'c3',
    tag: 'Legal',
    pair: 'EN ↔ ES',
    quote: 'without prejudice — sin perjuicio. Preserve formal register during settlement discussions.',
    source: 'Civil Deposition',
  },
  {
    id: 'c4',
    tag: 'Intake',
    pair: 'EN ↔ FR',
    quote: 'blood pressure — tension artérielle. Keep numeric units crisp and confirm baseline reading before triage.',
    source: 'Morning Intake',
  },
  {
    id: 'c5',
    tag: 'Principles',
    pair: 'Local only',
    quote: 'No recordings, no transcripts, no cloud listener. What happens in the room stays in the room.',
    source: 'Privacy Standard',
  },
];

const INDEX_TAGS: readonly IndexTag[] = ['All', 'Cardiology', 'Legal', 'Intake', 'Principles'];

/* ---- Part B: 4-Tab Progress-Underline Feature Showcase ---- */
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

type LinkedTermKey = keyof typeof LINKED_TERMS;

export function DeskShowcaseTabs() {
  const [selectedTag, setSelectedTag] = useState<IndexTag>('All');
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<TabId>('highlights');
  const [tabPaused, setTabPaused] = useState(false);
  const [dimmedFocus, setDimmedFocus] = useState(false);
  const [activeLink, setActiveLink] = useState<LinkedTermKey>('consent');
  const [highlightSaved, setHighlightSaved] = useState(false);
  const [activeScript, setActiveScript] = useState<'all' | 'EN' | 'FR' | 'AR'>('all');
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

  const filteredCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INDEX_CARDS.filter((c) => {
      if (selectedTag !== 'All' && c.tag !== selectedTag) return false;
      if (!q) return true;
      return `${c.quote} ${c.tag} ${c.pair} ${c.source}`.toLowerCase().includes(q);
    });
  }, [selectedTag, query]);

  const toggleReceipt = (k: string) => {
    setReceiptChecks((prev) => ({ ...prev, [k]: !prev[k] }));
  };

  const activeFilterLabel =
    selectedTag === 'All' ? 'All prepared notes' : `Made for ${selectedTag}`;

  return (
    <section ref={sectionRef} id="desk-index" className="di-wrap" aria-label="Personal desk index and workspace modes">
      {/* Monumental mymind poster statement with inline outlined terracotta VR pill (image-126) */}
      <div className="di-statement">
        <p className="di-statement__kicker">It just works</p>
        <h2 className="di-statement__title">
          Just read it. Local{' '}
          <span className="di-inline-pill" aria-hidden="true">VR</span>{' '}
          prep
          <br />
          takes care of the rest.
        </h2>
        <p className="di-statement__sub">
          Save terms in a click and stay in the flow. VoxRelay keeps your glossaries, scripts, and cues quiet and close at hand — so you never have to scramble.
        </p>
      </div>

      {/* mymind Use Cases cadence: airy blush-ivory header + terracotta-dot tabs over sculpted soft slab */}
      <div className="di-index-head">
        <p className="di-eyebrow">No folders to maintain</p>
        <h2 className="di-heading">Your personal desk index.</h2>

        <div className="di-tags" role="group" aria-label="Filter desk index cards">
          {INDEX_TAGS.map((tag) => {
            const isActive = selectedTag === tag;
            return (
              <button
                key={tag}
                type="button"
                className={`di-tag${isActive ? ' is-active' : ''}`}
                aria-pressed={isActive}
                onClick={() => setSelectedTag(tag)}
              >
                <span>{tag}</span>
                <i className="di-tag__dot" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>

      <div className="di-band">
        <div className="di-band__inner">
          <p className="di-band__kicker">{activeFilterLabel}</p>
          <p className="di-sub">
            Filter by clinical domain, language pair, or a single remembered phrase — calm visual recall built for interpreters.
          </p>

          <div className="di-search-row">
            <label className="di-search" htmlFor="di-search-input">
              <span className="di-search__icon" aria-hidden="true">⌕</span>
              <input
                id="di-search-input"
                type="search"
                value={query}
                placeholder="Search by word, script, or context…"
                onChange={(e) => setQuery(e.target.value)}
              />
              <kbd className="di-search__kbd" aria-hidden="true">⌘K</kbd>
            </label>
          </div>

          <ul className="di-cards" aria-label="Filtered desk note cards">
            {filteredCards.length === 0 ? (
              <li className="di-empty">No matching cards. Clear the search or choose All.</li>
            ) : (
              filteredCards.map((card) => (
                <li key={card.id} className="di-card">
                  <span className="di-card__marks" aria-hidden="true">“</span>
                  <p className="di-card__quote">{card.quote}</p>
                  <span className="di-card__marks di-card__marks--end" aria-hidden="true">”</span>
                  <div className="di-card__foot">
                    <span>{card.pair}</span>
                    <em>{card.source}</em>
                  </div>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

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
            <h3 className="di-tile__title">Frictionless prep notes</h3>
            <p className="di-tile__desc">Quiet checklists tucked beside each brief before the call starts.</p>
          </div>
        </article>

        {/* Tile 2: Bidirectional Linking Sheet with Soft Vanishing Bottom Mask */}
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
            <h3 className="di-tile__title">Bidirectional linking</h3>
            <p className="di-tile__desc">Add links between briefings and glossary entries on your terms.</p>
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
            <h3 className="di-tile__title">Read without distractions</h3>
            <p className="di-tile__desc">Strip away chrome and review dense briefs calmly on clean paper.</p>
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
            <h3 className="di-tile__title">Top of mind</h3>
            <p className="di-tile__desc">Pin high-stakes scripts and decks together without sorting folders.</p>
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
            <div className={`di-demo di-demo--focus${dimmedFocus ? ' is-dimmed' : ''}`}>
              <div className="di-demo__copy">
                <h3>Focus Mode</h3>
                <p>
                  Quiet every panel except the phrase in front of you. Enter reading focus for high-stakes clinics or depositions.
                </p>
                <button
                  type="button"
                  className="di-action-pill"
                  aria-pressed={dimmedFocus}
                  onClick={() => setDimmedFocus((d) => !d)}
                >
                  {dimmedFocus ? 'Restore desk chrome' : 'Enter calm focus'}
                </button>
              </div>
              <div className="di-focus-stage">
                <article className="di-focus-sheet">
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
                  <span className="di-focus-sheet__k">Cardiology · EN ↔ ES · Local only</span>
                  <strong className="di-focus-sheet__title">consentimiento informado</strong>
                  <p className="di-focus-sheet__sub">informed consent — confirm calmly before triage</p>
                  <div className="di-focus-sheet__fade" aria-hidden="true">
                    <p>
                      Hold a steady cadence through intake notes and consent clauses. Every paired term stays quietly on paper right beside you, with no alerts, sidebars, or outside audio entering the room.
                    </p>
                    <p>
                      Related phrasing: sin perjuicio · tension artérielle · Einwilligung
                    </p>
                  </div>
                </article>
              </div>
            </div>
          )}

          {activeTab === 'links' && (
            <div className="di-demo di-demo--links">
              <div className="di-demo__copy">
                <h3>Bidirectional linking</h3>
                <p>
                  Connect briefings to private glossary entries automatically. Hover or click any inline term pill to inspect its paired card.
                </p>
              </div>
              <div className="di-links-stage">
                <p className="di-links-prose">
                  Confirm{' '}
                  <button
                    type="button"
                    className={`di-link-chip${activeLink === 'consent' ? ' is-active' : ''}`}
                    onClick={() => setActiveLink('consent')}
                    onMouseEnter={() => setActiveLink('consent')}
                  >
                    informed consent
                  </button>{' '}
                  prior to intake, keep notes{' '}
                  <button
                    type="button"
                    className={`di-link-chip${activeLink === 'prejudice' ? ' is-active' : ''}`}
                    onClick={() => setActiveLink('prejudice')}
                    onMouseEnter={() => setActiveLink('prejudice')}
                  >
                    without prejudice
                  </button>
                  , and verify{' '}
                  <button
                    type="button"
                    className={`di-link-chip${activeLink === 'pressure' ? ' is-active' : ''}`}
                    onClick={() => setActiveLink('pressure')}
                    onMouseEnter={() => setActiveLink('pressure')}
                  >
                    blood pressure
                  </button>{' '}
                  units with calm precision.
                </p>
                <div className="di-link-preview" key={activeLink}>
                  <span className="di-link-preview__pair">{LINKED_TERMS[activeLink].pair}</span>
                  <strong>{LINKED_TERMS[activeLink].target}</strong>
                  <p>{LINKED_TERMS[activeLink].context}</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'highlights' && (
            <div className="di-highlight-theater">
              <div className="di-hl-page">
                <p className="di-hl-ghost">
                  Outpatient briefings, clinic schedules, as well as legal notes and glossary sheets can be helpful tools when you prepare quietly before entering the room:
                </p>
                <p className="di-hl-active">
                  <mark className="di-hl-mark">
                    Confirm informed consent calmly before the procedure. Preserve the speaker’s exact tone and register without paraphrasing risk.
                  </mark>
                </p>
                <div className="di-hl-popover">
                  <button
                    type="button"
                    className={`di-hl-btn${highlightSaved ? ' is-saved' : ''}`}
                    onClick={() => setHighlightSaved((s) => !s)}
                  >
                    {highlightSaved ? '✓ Saved locally' : 'Save Highlight'}
                  </button>
                </div>
                <p className="di-hl-ghost di-hl-ghost--bottom">
                  Remember that every term saved locally stays solely inside your personal browser desk — never uploaded, never recorded.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'scripts' && (
            <div className="di-demo di-demo--scripts">
              <div className="di-demo__copy">
                <h3>Find text across scripts</h3>
                <p>
                  Search English, French, Spanish, and Arabic terms side by side — highlighted softly with zero cloud upload.
                </p>
                <div className="di-script-pills" role="group" aria-label="Spotlight a script">
                  {(['all', 'EN', 'FR', 'AR'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      className={`di-script-pill${activeScript === code ? ' is-active' : ''}`}
                      aria-pressed={activeScript === code}
                      onClick={() => setActiveScript(code)}
                    >
                      {code === 'all' ? 'All scripts' : code}
                    </button>
                  ))}
                </div>
              </div>
              <div className="di-optic-deck">
                <div className="di-optic-peek di-optic-peek--left" aria-hidden="true">
                  <span className="di-optic-peek__k">EN ↔ ES</span>
                  <b>sin perjuicio</b>
                  <small>Settlement brief</small>
                </div>
                <div className="di-optic-peek di-optic-peek--right" aria-hidden="true">
                  <span className="di-optic-peek__k">EN ↔ DE</span>
                  <b>Einwilligung</b>
                  <small>Outpatient sheet</small>
                </div>
                <article className="di-optic-card">
                  <div className="di-optic-scan" aria-hidden="true" />
                  <div className="di-optic-content">
                    <div className="di-optic-head">
                      <span>Outpatient Brief</span>
                      <span>3 scripts · local</span>
                    </div>
                    <div className={`di-optic-row${activeScript === 'EN' ? ' is-spot' : activeScript !== 'all' ? ' is-muted' : ''}`}>
                      <span className="di-optic-iso">EN</span>
                      <p className="di-optic-prose">
                        Confirm <mark>informed consent</mark> calmly before beginning the procedure.
                      </p>
                    </div>
                    <div className={`di-optic-row${activeScript === 'FR' ? ' is-spot' : activeScript !== 'all' ? ' is-muted' : ''}`}>
                      <span className="di-optic-iso">FR</span>
                      <p className="di-optic-prose">
                        Confirmez le <mark>consentement éclairé</mark> calmement avant l’intervention.
                      </p>
                    </div>
                    <div className={`di-optic-row${activeScript === 'AR' ? ' is-spot' : activeScript !== 'all' ? ' is-muted' : ''}`}>
                      <span className="di-optic-iso">AR</span>
                      <p className="di-optic-prose di-optic-prose--rtl">
                        تحقق من <mark>الموافقة المستنيرة</mark> قبل الإجراء.
                      </p>
                    </div>
                    <span className="di-optic-tag">Matched locally · 3 scripts</span>
                  </div>
                </article>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
