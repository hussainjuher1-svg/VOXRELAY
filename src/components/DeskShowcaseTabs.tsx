import { useEffect, useMemo, useRef, useState } from 'react';
import './desk-showcase-tabs.css';

/* ---- Part A: Personal Desk Index (Alpine Spruce Statement + Live Search) ---- */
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
    pair: 'EN ↔ BN',
    quote: 'blood pressure — রক্তচাপ. Keep numeric units crisp and confirm baseline reading before triage.',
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
    pair: 'EN ↔ BN',
    target: 'রক্তচাপ',
    context: 'Intake triage · Confirm systolic / diastolic unit clarity.',
  },
} as const;

type LinkedTermKey = keyof typeof LINKED_TERMS;

export function DeskShowcaseTabs() {
  const [selectedTag, setSelectedTag] = useState<IndexTag>('All');
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<TabId>('focus');
  const [tabPaused, setTabPaused] = useState(false);
  const [dimmedFocus, setDimmedFocus] = useState(false);
  const [activeLink, setActiveLink] = useState<LinkedTermKey>('consent');
  const [receiptChecks, setReceiptChecks] = useState<Record<string, boolean>>({
    mic: true,
    terms: true,
    tz: false,
    quiet: false,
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
      { threshold: 0.14 },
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
    }, 5800);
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

  return (
    <section ref={sectionRef} id="desk-index" className="di-wrap" aria-label="Personal desk index and workspace modes">
      {/* Bold Alpine Spruce chapter band inspired by mymind 071705/071710 + Dia search bar */}
      <div className="di-band">
        <div className="di-band__inner">
          <p className="di-eyebrow">No folders to maintain</p>
          <h2 className="di-heading">
            Folders are gone. This is your
            <br />
            personal desk index.
          </h2>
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

          <div className="di-tags" role="group" aria-label="Filter desk index cards">
            {INDEX_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`di-tag${selectedTag === tag ? ' is-active' : ''}`}
                aria-pressed={selectedTag === tag}
                onClick={() => setSelectedTag(tag)}
              >
                {tag}
              </button>
            ))}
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

      {/* 4-Tab Hairline Progress Showcase (mymind 071745 + 071740 + 071722 + 071757) */}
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
                  Quiet every panel except the phrase in front of you. Toggle room dimming for high-stakes clinics or depositions.
                </p>
                <button
                  type="button"
                  className="di-action-pill"
                  aria-pressed={dimmedFocus}
                  onClick={() => setDimmedFocus((d) => !d)}
                >
                  {dimmedFocus ? 'Restore desk chrome' : 'Dim surrounding'}
                </button>
              </div>
              <div className="di-focus-card">
                <span className="di-focus-card__k">Cardiology · EN ↔ ES</span>
                <strong>consentimiento informado</strong>
                <p>informed consent</p>
                <small className="di-focus-card__chrome">09:30 clinic · Mic ready · Local only</small>
              </div>
            </div>
          )}

          {activeTab === 'links' && (
            <div className="di-demo di-demo--links">
              <div className="di-demo__copy">
                <h3>Bidirectional linking</h3>
                <p>
                  Connect briefings to private glossary entries automatically. Hover or click any inline term chip to inspect its paired card.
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
            <div className="di-demo di-demo--highlights">
              <div className="di-demo__copy">
                <h3>Frictionless prep notes</h3>
                <p>
                  A tactile torn-edge checklist slip for the five minutes before you unmute. Click any line to mark it ready.
                </p>
              </div>
              <div className="di-receipt">
                <p className="di-receipt__head">Before you unmute:</p>
                <ul>
                  {[
                    { key: 'mic', text: 'Headset microphone level' },
                    { key: 'terms', text: 'Cardiology glossary set' },
                    { key: 'tz', text: 'Clinic UTC time offset' },
                    { key: 'quiet', text: 'Local-only room confirmed' },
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
              </div>
            </div>
          )}

          {activeTab === 'scripts' && (
            <div className="di-demo di-demo--scripts">
              <div className="di-demo__copy">
                <h3>Find text across scripts</h3>
                <p>
                  Search Latin, Bengali, Arabic, and Devanagari terms side by side — highlighted softly with zero cloud upload.
                </p>
              </div>
              <div className="di-optic-card">
                <div className="di-optic-dots" aria-hidden="true" />
                <div className="di-optic-content">
                  <span className="di-optic-line">informed consent</span>
                  <span className="di-optic-line di-optic-line--serif">অবহিত সম্মতি</span>
                  <span className="di-optic-line di-optic-line--rtl">الموافقة المستنيرة</span>
                  <span className="di-optic-tag">Matched locally · 3 scripts</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
