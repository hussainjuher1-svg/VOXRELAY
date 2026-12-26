import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import '../components/editorial-suite.css';
import { motionScrollBehavior, useMotionPaused } from '../components/useMotionPaused';

/* ------------------------------------------------------------------ */
/* Shared suite chrome                                                 */
/* ------------------------------------------------------------------ */

const SUITE_LINKS = [
  { to: '/status', label: 'Status & Limitations', key: 'status' },
  { to: '/ai-boundaries', label: 'AI Boundaries', key: 'ai' },
  { to: '/privacy-charter', label: 'Privacy Charter', key: 'privacy' },
  { to: '/faq', label: 'FAQ', key: 'faq' },
  { to: '/field-notes', label: 'Field Notes', key: 'field' },
  { to: '/security', label: 'Security', key: 'security' },
] as const;

type SuiteKey = (typeof SUITE_LINKS)[number]['key'];

function SuiteShell({ current, children }: { current: SuiteKey; children: ReactNode }) {
  const { paused, togglePaused } = useMotionPaused();
  return (
    <div className={`vrsuite${paused ? ' is-paused' : ''}`}>
      <div className="vs-grain" aria-hidden="true" />
      <div className="vs-wrap vs-page-in">{children}</div>
      <div className="vs-footbar">
        <span className="vs-foot-brand">&ldquo;VoxRelay — written plainly, so preparation stays calm.</span>
        <nav className="vs-foot-links" aria-label="Editorial and trust pages">
          {SUITE_LINKS.map((link) => (
            <Link
              key={link.key}
              to={link.to}
              className={`vs-foot-link${link.key === current ? ' active' : ''}`}
              aria-current={link.key === current ? 'page' : undefined}
            >
              {link.label}
            </Link>
          ))}
          <button type="button" className="vs-motion-btn" onClick={togglePaused} aria-pressed={paused}>
            {paused ? 'Resume motion' : 'Pause motion'}
          </button>
        </nav>
      </div>
    </div>
  );
}

function SuiteHero({ eyebrow, title, deck, metaSage, metaPlain }: {
  eyebrow: string; title: string; deck: string; metaSage: string; metaPlain: string;
}) {
  return (
    <section className="vs-hero-head">
      <div>
        <div className="vs-eyebrow"><span className="vs-eyebrow-dot" aria-hidden="true" />{eyebrow}</div>
        <h1 className="vs-title">{title}</h1>
      </div>
      <div>
        <p className="vs-deck">{deck}</p>
        <div className="vs-meta-strip">
          <span className="vs-sage">{metaSage}</span>
          <span aria-hidden="true">·</span>
          <span>{metaPlain}</span>
        </div>
      </div>
    </section>
  );
}

function CinemaFrame({ src, alt, caption, tag }: { src: string; alt: string; caption: string; tag: string }) {
  return (
    <figure className="vs-cinema-frame">
      <div className="vs-cinema-box">
        <img src={src} alt={alt} className="vs-cinema-img" loading="eager" decoding="sync" width={1344} height={756} fetchPriority="high" />
      </div>
      <figcaption className="vs-cap-bar">
        <span className="vs-cap">{caption}</span>
        <span className="vs-tag">{tag}</span>
      </figcaption>
    </figure>
  );
}

function Section({ num, title, sub, children }: { num: string; title: string; sub: string; children: ReactNode }) {
  return (
    <section className="vs-section">
      <div className="vs-sec-grid">
        <div className="vs-sec-label">
          <div className="vs-sec-num">{num}</div>
          <h2 className="vs-h2">{title}</h2>
          <p className="vs-sec-sub">{sub}</p>
        </div>
        {children}
      </div>
    </section>
  );
}

function CardGrid({ items }: { items: { num: string; title: string; body: string; foot: string }[] }) {
  return (
    <div className="vs-card-grid">
      {items.map((item) => (
        <article key={item.num} className="vs-card">
          <div className="vs-card-num">{item.num}</div>
          <h3 className="vs-card-h3">{item.title}</h3>
          <p className="vs-card-p">{item.body}</p>
          <div className="vs-card-foot">{item.foot}</div>
        </article>
      ))}
    </div>
  );
}

function CleanTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="vs-table-scroll">
      <table className="vs-table">
        <thead>
          <tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>{row.map((cell) => <td key={cell}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* /status — Status & limitations                                      */
/* ------------------------------------------------------------------ */

const LEDGER_ROWS = [
  { name: 'Local acoustic engine', note: 'Runs strictly inside your browser audio context for microphone gain and speaker checks. Zero packets leave your device.' },
  { name: 'Private glossary vault', note: 'Encrypted bilingual terminology storage supporting Latin, Arabic, Hebrew, Urdu, CJK, Cyrillic, Devanagari, and Bengali scripts.' },
  { name: 'Ephemeral scratchpad & quiet close', note: 'Volatile browser memory for pre-call notes and dosing cues; purges cleanly on Quiet Close or tab termination.' },
  { name: 'Organization cadence & dispatch rules', note: 'Shared weekly availability windows, assignment briefings, and non-PHI confidentiality guidelines for language teams.' },
  { name: 'CSV & Markdown export', note: 'Unconditional 1-click export of every personal glossary pair with clean UTF-8 encoding and zero lock-in.' },
];

const LIMITATIONS = [
  { num: 'Limitation 01', title: 'No call hosting or audio bridging', body: 'VoxRelay sits calmly beside Zoom, Teams, Doximity, Webex, or telephone dispatch lines. It never routes, bridges, or intercepts your live clinical or legal audio stream.', foot: 'Works beside any call platform' },
  { num: 'Limitation 02', title: 'No recording or live transcription', body: 'There is no record button, no hidden audio buffer, and no speech-to-text endpoint. If your workflow requires recorded transcripts, VoxRelay is intentionally the wrong tool.', foot: '0 bytes of session audio captured' },
  { num: 'Limitation 03', title: 'Not an agency or job marketplace', body: 'VoxRelay does not broker assignments, take commission cuts, or bid interpreters against one another. It is a private instrument for your independent or team practice.', foot: 'Zero marketplace interference' },
  { num: 'Limitation 04', title: 'Ephemeral notes cannot be recovered', body: 'Once you trigger Quiet Close or close a session tab, pre-call scratchpad entries are permanently cleared from memory. We cannot restore wiped session notes on request.', foot: 'By-design non-recoverability' },
  { num: 'Limitation 05', title: 'Local acoustic scope only', body: 'The pre-call check verifies your microphone input level, noise floor, and headset output inside your browser. It cannot diagnose remote clinic bandwidth or third-party call drops.', foot: 'Browser WebAudio loopback only' },
  { num: 'Limitation 06', title: 'Not a medical or legal record store', body: 'VoxRelay is designed for reusable terminology and non-identifying briefings. Patient names, MRNs, case numbers, and protected health information do not belong in persistent vaults.', foot: 'Zero-PHI persistence boundary' },
];

const ENV_ROWS = [
  ['Local mic & speaker test', 'Chrome, Edge, Safari, Firefox (latest 2 releases)', 'Requires HTTPS and standard browser microphone permission; processed purely in local RAM.'],
  ['RTL & non-Latin scripts', 'Full Unicode + native bidirectional layout', 'Supports Arabic, Hebrew, Urdu, Persian, CJK, Cyrillic, Devanagari, and Bengali without clipping.'],
  ['Motion accessibility', 'Global Pause Motion + OS reduced-motion', 'Honors both in-app Pause Motion and system prefers-reduced-motion immediately.'],
];

export function StatusLimitationsPage() {
  return (
    <SuiteShell current="status">
      <SuiteHero
        eyebrow="System transparency · Live architecture"
        title="Status & limitations."
        deck="An honest account of what VoxRelay is engineered to run—and the boundaries it refuses to cross. Clarity before reliance is part of professional preparation."
        metaSage="All core subsystems operational"
        metaPlain="Updated December 2026"
      />
      <CinemaFrame
        src="/images/pages/hero-status.webp"
        alt="Precision brass barometer and glass hourglass on a dark walnut studio desk in warm amber and twilight teal 35mm photography"
        caption="Measured craft: knowing exactly where a tool begins and ends."
        tag="Zero-audio architecture · 100% browser-isolated check"
      />
      <Section num="01" title="Operational ledger" sub="Every core surface of the VoxRelay workspace and its current operational posture.">
        <div className="vs-ledger">
          {LEDGER_ROWS.map((row) => (
            <div key={row.name} className="vs-ledger-row">
              <div className="vs-ledger-name">{row.name}</div>
              <div className="vs-ledger-note">{row.note}</div>
              <span className="vs-status-pill"><span className="vs-status-dot" aria-hidden="true" />Operational</span>
            </div>
          ))}
        </div>
      </Section>
      <Section num="02" title="Deliberate limitations" sub="These are not missing roadmap items. They are structural boundaries built to protect interpreters and patients.">
        <CardGrid items={LIMITATIONS} />
      </Section>
      <Section num="03" title="Environment requirements" sub="Tested desktop and tablet browsers for reliable local audio verification and bidirectional rendering.">
        <CleanTable head={['Capability', 'Supported environment', 'Architectural note']} rows={ENV_ROWS} />
      </Section>
    </SuiteShell>
  );
}

/* ------------------------------------------------------------------ */
/* /ai-boundaries — AI boundaries                                      */
/* ------------------------------------------------------------------ */

const RED_LINES = [
  { num: 'Red Line 01', title: 'Zero live auto-translation', body: 'VoxRelay will never listen to a live conversation or inject real-time machine-translated guesses onto your screen while you interpret.', foot: 'Interpreter remains sole voice' },
  { num: 'Red Line 02', title: 'Zero shadow transcription', body: 'No whisper-model listener, no background diarization, and no hidden summary bot running during your calls. Your room stays acoustically private.', foot: 'No audio-to-text pipeline' },
  { num: 'Red Line 03', title: 'Zero training on your glossaries', body: 'Your personal terminology pairs represent years of field craft. VoxRelay never scrapes, pools, or feeds your glossaries into foundation models.', foot: 'Private intellectual craft' },
  { num: 'Red Line 04', title: 'Zero cognitive noise mid-call', body: 'No floating chat sidebars, no animated suggestion chips, and no auto-populating prompts competing for your peripheral vision during live interpretation.', foot: 'Calm, static reading surface' },
];

const DIVISION_ROWS = [
  ['Terminology', 'Instant local lookup, script alignment, and clean CSV/Markdown export of terms you curated.', 'Selecting clinical register, verifying regional dialect equivalence, and judging nuance in context.'],
  ['Session readiness', 'Browser-local microphone gain check, weekly cadence display, and pre-call checklists.', 'Managing turn-taking, requesting clarification, and upholding professional codes of ethics.'],
  ['Post-call closure', 'One-click Quiet Close wipe of ephemeral browser scratchpads and calm recovery pacing.', 'Deciding which reusable domain terms deserve preservation in your private glossary.'],
];

export function AiBoundariesPage() {
  return (
    <SuiteShell current="ai">
      <SuiteHero
        eyebrow="Human sovereignty · Ethical stance"
        title="AI boundaries."
        deck="Medical, legal, and community interpreting rests on human accountability, cultural judgment, and trust. Here is the bright line VoxRelay draws around automation."
        metaSage="Human-led interpreting"
        metaPlain="Zero live AI interception"
      />
      <CinemaFrame
        src="/images/pages/hero-ai-boundaries.webp"
        alt="Brushed brass acoustic tuning fork beside a crisp golden beam of light and subtle motion-blurred human hand on a dark oak desk"
        caption="Tools should tune the room—never speak over the human inside it."
        tag="Zero model training on your glossaries"
      />
      <Section num="01" title="Our thesis" sub="Why VoxRelay refuses to place probabilistic text between a doctor, a judge, and a human being.">
        <div className="vs-charter">
          <div className="vs-charter-kicker">Principle of presence</div>
          <h3 className="vs-charter-title">Language under pressure is not a prediction problem.</h3>
          <p className="vs-charter-prose">When a patient hesitates before answering a cardiology consent question, or when a witness shifts register mid-sentence in a family courtroom, meaning lives in tone, pause, breath, and cultural context. Statistical language models optimize for plausible phrasing; professional interpreters are sworn to faithful equivalence and ethical restraint.</p>
          <p className="vs-charter-prose">VoxRelay is built strictly for the quiet minutes before you unmute and the calm minute after you hang up. It prepares your desk so your full cognitive bandwidth belongs to the people on the line—never to fighting pop-ups, hallucinated captions, or opaque automation.</p>
        </div>
      </Section>
      <Section num="02" title="Four hard red lines" sub="Non-negotiable engineering constraints verified across every release of VoxRelay.">
        <CardGrid items={RED_LINES} />
      </Section>
      <Section num="03" title="Division of craft" sub="Where quiet software utility ends and irreplaceable human judgment begins.">
        <CleanTable head={['Domain', 'What VoxRelay handles quietly', 'What belongs strictly to the interpreter']} rows={DIVISION_ROWS} />
      </Section>
    </SuiteShell>
  );
}

/* ------------------------------------------------------------------ */
/* /privacy-charter — Privacy charter                                  */
/* ------------------------------------------------------------------ */

const ARTICLES = [
  { kicker: 'Article I', title: 'The Zero-Audio Guarantee', prose: ['VoxRelay never records, buffers to disk, transmits, or analyzes live interpreting audio. When you run a pre-call microphone and speaker check, audio frames stay exclusively inside your browser’s local WebAudio graph and are discarded the millisecond the meter updates.'] },
  { kicker: 'Article II', title: 'Ephemeral Memory & The Quiet Close', prose: ['Pre-call scratchpads—dosage baselines, speaker roles, temporary pacing reminders—are designed to vanish. Triggering Quiet Close immediately zeroes ephemeral state in memory without writing history logs, undo caches, or cloud backups.'] },
  { kicker: 'Article III', title: 'PHI-Zero Persistence', prose: ['VoxRelay is architected so Protected Health Information and privileged client identities never need to enter our database. Glossaries store general domain vocabulary; team briefings store non-identifying assignment cadence and confidentiality protocols.'] },
  { kicker: 'Article IV', title: 'Unconditional Glossary Ownership', prose: ['Every bilingual term you author belongs solely to you. You can export your entire glossary vault as clean UTF-8 CSV or Markdown in one click, or permanently delete your workspace without waiting on support tickets.'] },
  { kicker: 'Article V', title: 'Radical Telemetry Minimalism', prose: ['VoxRelay embeds zero third-party ad pixels, zero cross-site behavioral trackers, and zero session-replay scripts that watch your screen while you prepare for confidential appointments.'] },
];

const LIFECYCLE_ROWS = [
  ['Microphone & speaker audio', 'Local browser WebAudio RAM only', '0 bytes stored; discarded immediately after meter frame.'],
  ['Pre-call scratchpad notes', 'Local browser volatile memory', 'Wiped instantly on Quiet Close or tab termination.'],
  ['Bilingual glossaries', 'Encrypted private workspace vault', 'Retained until you edit, export (CSV/MD), or delete.'],
  ['Patient names / live transcripts', 'Never collected', 'Excluded by product architecture; zero ingestion paths.'],
];

export function PrivacyCharterPage() {
  return (
    <SuiteShell current="privacy">
      <SuiteHero
        eyebrow="Architectural privacy · Five articles"
        title="Privacy charter."
        deck="Privacy in interpreting is not a checkbox at the bottom of a policy page. It is the physical structure of the room you work in."
        metaSage="Zero-PHI workspace posture"
        metaPlain="Full export sovereignty"
      />
      <CinemaFrame
        src="/images/pages/hero-privacy-charter.webp"
        alt="Fluted frosted glass sanctuary door opening onto a warm amber study room with a closed linen ledger at twilight"
        caption="What never leaves your desk can never be leaked from a server."
        tag="5 binding architectural articles"
      />
      <Section num="01" title="The five articles" sub="Written in plain language so interpreters, patients, and compliance officers can verify every commitment directly.">
        <div className="vs-article-stack">
          {ARTICLES.map((article, i) => (
            <article key={article.kicker} className="vs-charter" id={`article-${i + 1}`}>
              <div className="vs-charter-kicker">{article.kicker}</div>
              <h3 className="vs-charter-title">{article.title}</h3>
              {article.prose.map((p) => <p key={p.slice(0, 24)} className="vs-charter-prose">{p}</p>)}
            </article>
          ))}
        </div>
      </Section>
      <Section num="02" title="Data lifecycle audit" sub="Exact residency and retention of every class of information inside VoxRelay.">
        <CleanTable head={['Data class', 'Where it lives', 'Retention & control']} rows={LIFECYCLE_ROWS} />
      </Section>
    </SuiteShell>
  );
}

/* ------------------------------------------------------------------ */
/* /faq — FAQ story stack                                              */
/* ------------------------------------------------------------------ */

type FaqCategory = 'privacy' | 'workflow' | 'teams' | 'data';

const FAQ_FILTERS: { key: 'all' | FaqCategory; label: string }[] = [
  { key: 'all', label: 'All · 10' },
  { key: 'privacy', label: 'Privacy & Audio' },
  { key: 'workflow', label: 'Workflow' },
  { key: 'teams', label: 'Organizations' },
  { key: 'data', label: 'Ownership & Scripts' },
];

const FAQ_ITEMS: { num: string; cat: FaqCategory; q: string; a: string; proof: string }[] = [
  { num: '01', cat: 'privacy', q: 'Does VoxRelay record or transcribe sessions?', a: 'Never. VoxRelay is built as a quiet pre-call and side-desk workspace—not a recording bot. Zero bytes of audio or live transcript are ever captured, buffered to disk, or sent to any server during your sessions.', proof: 'Zero audio capture · Local browser memory' },
  { num: '02', cat: 'workflow', q: 'Does VoxRelay provide interpreting jobs or host calls?', a: 'VoxRelay sits calmly beside the video or phone platforms you already use—such as Zoom, Teams, Doximity, Webex, or agency dispatch portals. It prepares your glossaries and pacing without replacing your call host or brokering work.', proof: 'Platform-agnostic · Works beside any call' },
  { num: '03', cat: 'privacy', q: 'How does VoxRelay protect patient confidentiality and PHI?', a: 'Ephemeral pre-call scratchpads stay strictly in local browser memory and wipe cleanly when you trigger Quiet Close. Only reusable domain terminology persists—never patient names, MRNs, or session transcripts.', proof: 'Zero-PHI close · Never written to cloud logs' },
  { num: '04', cat: 'teams', q: 'Can I use VoxRelay solo or with an organization?', a: 'Both. Independent interpreters start immediately with a private personal desk. Clinics, hospitals, and language service teams can provision shared terminology packs and clean scheduling cadence without invading personal vaults.', proof: 'Solo-ready · Team dispatch supported' },
  { num: '05', cat: 'teams', q: 'Is VoxRelay free for interpreters, and how do organizations get access?', a: 'Core interpreter tools—private bilingual glossaries, pre-call scratchpads, browser acoustic checks, and vocal recovery pauses—are free for individuals. Organizations subscribe per seat for shared briefings and governance.', proof: 'Free for solo interpreters · Simple team plans' },
  { num: '06', cat: 'data', q: 'Where are my glossaries and notes stored, and can I export them?', a: 'Your glossaries live in your encrypted workspace vault and belong entirely to you. Export any language pair cleanly as UTF-8 CSV or Markdown at any time with zero lock-in.', proof: '1-click CSV & Markdown export · Full ownership' },
  { num: '07', cat: 'data', q: 'Does VoxRelay support right-to-left and non-Latin scripts?', a: 'Yes. VoxRelay renders Arabic, Hebrew, Urdu, Persian, CJK, Cyrillic, Devanagari, and Bengali with native bidirectional RTL typography, balanced line heights, and zero text clipping.', proof: 'Native RTL & full Unicode script support' },
  { num: '08', cat: 'privacy', q: 'Does VoxRelay train AI models on my terminology glossaries?', a: 'No. Your bilingual glossaries are your professional craft. VoxRelay never scrapes, pools, or feeds your terminology pairs into any AI or machine-learning training pipeline.', proof: 'Strict zero-training commitment' },
  { num: '09', cat: 'workflow', q: 'Do I need to install desktop software or browser extensions?', a: 'No. Everything runs inside a standard modern browser tab with zero desktop agents, zero virtual audio drivers, and zero invasive browser extensions.', proof: 'Zero-install web workspace' },
  { num: '10', cat: 'teams', q: 'How do hospital IT and compliance teams evaluate VoxRelay?', a: 'Because VoxRelay never ingests live call audio or stores patient identifiers, IT reviews stay lightweight and focus cleanly on TLS 1.3 transport, AES-256 vault storage, and browser sandbox isolation.', proof: 'Zero-PHI compliance posture' },
];

export function FaqPage() {
  const [cat, setCat] = useState<'all' | FaqCategory>('all');
  const [openNum, setOpenNum] = useState<string | null>('01');
  const list = cat === 'all' ? FAQ_ITEMS : FAQ_ITEMS.filter((item) => item.cat === cat);

  const applyFilter = (next: 'all' | FaqCategory) => {
    setCat(next);
    const first = (next === 'all' ? FAQ_ITEMS : FAQ_ITEMS.filter((item) => item.cat === next))[0];
    setOpenNum(first ? first.num : null);
  };

  return (
    <SuiteShell current="faq">
      <SuiteHero
        eyebrow="Questions · 10 clear answers"
        title="A few things, made clear."
        deck="Straight answers for independent interpreters, clinic coordinators, and hospital compliance leads—no marketing fog, no hidden asterisks."
        metaSage="10 answered questions"
        metaPlain="Filter by topic below"
      />
      <CinemaFrame
        src="/images/pages/hero-faq.webp"
        alt="Warm brass desk lamp casting golden light across cream linen reference books and reading glasses at twilight"
        caption="Clear expectations build calmer rooms."
        tag="Privacy · Workflow · Teams · Scripts"
      />
      <section className="vs-section">
        <div className="vs-filter-row" role="group" aria-label="Filter FAQ by topic">
          {FAQ_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`vs-pill${cat === f.key ? ' active' : ''}`}
              aria-pressed={cat === f.key}
              onClick={() => applyFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="vs-faq-stack">
          {list.map((item) => {
            const isOpen = openNum === item.num;
            return (
              <article key={item.num} className={`vs-faq-card${isOpen ? ' open' : ''}`}>
                <button
                  type="button"
                  className="vs-faq-trigger"
                  aria-expanded={isOpen}
                  aria-controls={`faq-body-${item.num}`}
                  onClick={() => setOpenNum(isOpen ? null : item.num)}
                >
                  <span className="vs-faq-num">{item.num}</span>
                  <span className="vs-faq-q">{item.q}</span>
                  <span className="vs-faq-plus" aria-hidden="true">+</span>
                </button>
                {isOpen && (
                  <div className="vs-faq-body" id={`faq-body-${item.num}`}>
                    <p className="vs-faq-ans">{item.a}</p>
                    <div className="vs-faq-proof">✓ {item.proof}</div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </SuiteShell>
  );
}

/* ------------------------------------------------------------------ */
/* /field-notes — Field notes                                          */
/* ------------------------------------------------------------------ */

const FIELD_NOTES = [
  {
    id: 'silence',
    chapter: 'Field Note 01',
    read: '5 min read',
    date: 'December 2026',
    title: 'On silence as an engineering feature',
    excerpt: 'Most communication software competes to capture more—more audio, more transcripts, more telemetry. For medical and legal interpreters, trust begins with what the tool refuses to touch.',
    pull: 'A calm instrument does not eavesdrop on the room it was invited to serve.',
    paragraphs: [
      'Walk into any modern remote interpreting workflow and you will find a dozen tools clamoring for microphone access: floating transcription widgets, automated meeting recorders, cloud note-takers, and pop-up prompts. Every one of them treats human speech as raw material to be mined.',
      'In high-stakes clinical and legal interpreting, that instinct is backwards. A patient disclosing symptoms in a second language—or a family navigating an oncology consent—relies on the unspoken certainty that the interpreter’s desk is a sealed sanctuary. Adding a silent recorder does not make the interpreter faster; it introduces legal friction, compliance anxiety, and cognitive distraction.',
      'When we architected VoxRelay, we treated zero-audio capture not as a legal disclaimer, but as a first-class engineering invariant. Even the pre-call microphone check runs entirely inside your browser’s local WebAudio graph. Zero bytes cross the network, zero buffers hit disk, and zero transcripts exist to be leaked.',
    ],
  },
  {
    id: 'glossary',
    chapter: 'Field Note 02',
    read: '6 min read',
    date: 'December 2026',
    title: 'Designing a cardiology glossary you can read in 400 milliseconds',
    excerpt: 'When a specialist speaks at 160 words per minute, a cluttered spreadsheet is useless. Here is how optical typography, generous margins, and restrained contrast turn terminology into instant recall.',
    pull: 'Mid-sentence recall is a typography problem before it is a database problem.',
    paragraphs: [
      'During consecutive or simultaneous interpretation, you do not have four seconds to hunt through a multi-column spreadsheet with 11-pixel gray text and cramped cell borders. You have roughly 400 milliseconds—the span of a single breath—to confirm whether a rare valve procedure or anticoagulant term matches the exact register of the room.',
      'That is why VoxRelay separates every glossary entry with generous vertical rhythm, high-contrast upright serif-and-sans pairing, and zero competing chrome. When your eyes glance sideways from a video window to your glossary, your peripheral vision should lock onto the target term instantly without losing the speaker’s cadence.',
      'Good preparation is invisible in the moment. Five quiet minutes staging 24 domain terms before you unmute saves hours of mental fatigue across a full clinic shift.',
    ],
  },
  {
    id: 'exhale',
    chapter: 'Field Note 03',
    read: '4 min read',
    date: 'December 2026',
    title: 'The two-second exhale between high-stakes calls',
    excerpt: 'Back-to-back calls leave both browser memory and human nervous systems cluttered. Why closing a session deliberately protects both patient privacy and vocal longevity.',
    pull: 'Clearing the desk is how you protect the next conversation from the residue of the last one.',
    paragraphs: [
      'Remote interpreters routinely move from an emergency triage call to a pediatric follow-up with less than thirty seconds between links. Without a deliberate boundary, half-written numbers, dosages, and emotional tension bleed directly from one appointment into the next.',
      'VoxRelay’s Quiet Close ritual pairs two simple acts into a single button: it permanently zeroes your ephemeral pre-call scratchpad from local browser memory, and it marks a clean visual pause before your next assignment opens. Only reusable terminology you explicitly choose to keep remains in your vault.',
      'Privacy and sustainability turn out to be the same habit: leaving nothing behind that does not belong in the next room.',
    ],
  },
  {
    id: 'rtl',
    chapter: 'Field Note 04',
    read: '5 min read',
    date: 'December 2026',
    title: 'Bidirectional dignity: right-to-left typography without friction',
    excerpt: 'Too many web tools treat Arabic, Urdu, Persian, Hebrew, and Bengali as an afterthought—clipping diacritics and breaking punctuation. A truly global desk renders every script as a first-class citizen.',
    pull: 'Respect for a language starts with giving its letterforms room to breathe.',
    paragraphs: [
      'Open a typical English-first note app and type a mixed Arabic-English medical pair, and the cracks appear immediately: punctuation jumps to the wrong edge, tall ligatures clip against tight line heights, and bidirectional arrows invert unpredictably.',
      'VoxRelay enforces native Unicode bidirectional isolation on every glossary term and briefing line, with generous line heights calibrated for Arabic, Hebrew, Urdu, Persian, Devanagari, Bengali, Cyrillic, and CJK scripts. Whether you interpret ES ↔ EN or AR ↔ EN, the page holds the exact same calm optical balance.',
    ],
  },
];

export function FieldNotesPage() {
  const { paused } = useMotionPaused();
  const [activeId, setActiveId] = useState<string | null>(null);
  const readerRef = useRef<HTMLElement>(null);

  const active = activeId ? FIELD_NOTES.find((n) => n.id === activeId) ?? FIELD_NOTES[0] : null;
  const activeIndex = active ? FIELD_NOTES.findIndex((n) => n.id === active.id) : -1;
  const nextNote = active ? FIELD_NOTES[(activeIndex + 1) % FIELD_NOTES.length] : null;

  useEffect(() => {
    if (activeId) {
      readerRef.current?.scrollIntoView?.({ behavior: motionScrollBehavior(paused), block: 'start' });
    }
  }, [activeId, paused]);

  return (
    <SuiteShell current="field">
      <SuiteHero
        eyebrow="Editorial monographs · Practice & craft"
        title="Field notes."
        deck="Quiet essays on cognitive load, vocal recovery, bidirectional typography, and why software for interpreters should feel like a calm desk rather than a dashboard."
        metaSage="4 published dispatches"
        metaPlain="Click any note to read in full"
      />
      <CinemaFrame
        src="/images/pages/hero-field-notes.webp"
        alt="Rain-kissed twilight window wooden study table with an open pocket field journal and stoneware espresso cup"
        caption="Notes from the quiet minutes before and after the line opens."
        tag="Essays on interpreting craft"
      />
      <section className="vs-section">
        {active ? (
          <article className="vs-reader" ref={readerRef}>
            <button type="button" className="vs-back-btn" onClick={() => setActiveId(null)}>← All field notes</button>
            <div className="vs-note-meta">
              <span className="vs-ch">{active.chapter}</span>
              <span>{active.date} · {active.read}</span>
            </div>
            <h2 className="vs-essay-h1">{active.title}</h2>
            <p className="vs-essay-lead">{active.excerpt}</p>
            <div className="vs-essay-body">
              <p>{active.paragraphs[0]}</p>
              <blockquote className="vs-pull">{active.pull}</blockquote>
              {active.paragraphs.slice(1).map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
            </div>
            <div className="vs-reader-foot">
              <button type="button" className="vs-back-btn" onClick={() => setActiveId(null)}>← Index</button>
              {nextNote && (
                <button type="button" className="vs-back-btn vs-next-btn" onClick={() => setActiveId(nextNote.id)}>
                  Next dispatch · {nextNote.title} →
                </button>
              )}
            </div>
          </article>
        ) : (
          <div className="vs-notes-grid">
            {FIELD_NOTES.map((note) => (
              <button
                key={note.id}
                type="button"
                className="vs-note-card"
                aria-label={`${note.chapter}: ${note.title}`}
                onClick={() => setActiveId(note.id)}
              >
                <span>
                  <span className="vs-note-meta">
                    <span className="vs-ch">{note.chapter}</span>
                    <span>{note.date} · {note.read}</span>
                  </span>
                  <span className="vs-note-title" style={{ display: 'block' }}>{note.title}</span>
                  <span className="vs-note-excerpt" style={{ display: 'block' }}>{note.excerpt}</span>
                </span>
                <span className="vs-note-cta">Read dispatch →</span>
              </button>
            ))}
          </div>
        )}
      </section>
    </SuiteShell>
  );
}

/* ------------------------------------------------------------------ */
/* /security — Security & compliance                                   */
/* ------------------------------------------------------------------ */

const SECURITY_LAYERS = [
  { num: 'Layer 01', title: 'Zero-PHI surface minimization', body: 'Because VoxRelay never records calls, transcribes speech, or stores patient charts, your clinic dramatically shrinks its compliance blast radius from day one.', foot: 'HIPAA-aligned by minimization' },
  { num: 'Layer 02', title: 'End-to-end transport & vault encryption', body: 'All workspace traffic is enforced over TLS 1.3 with strict HSTS. Persistent glossary vaults and team briefings are encrypted at rest with AES-256 and row-level isolation.', foot: 'TLS 1.3 + AES-256 + RLS' },
  { num: 'Layer 03', title: 'Strict browser sandbox isolation', body: 'Acoustic checks execute exclusively within the browser’s sandboxed WebAudio API. No native desktop binary, kernel driver, or background screen-capture daemon is ever installed.', foot: 'Zero desktop agent required' },
  { num: 'Layer 04', title: 'Organization seat governance', body: 'Language service teams can provision shared terminology packs and confidentiality protocols while preserving strict separation from each interpreter’s private personal desk.', foot: 'Clean solo vs. team separation' },
];

export function SecurityCompliancePage() {
  return (
    <SuiteShell current="security">
      <SuiteHero
        eyebrow="Trust architecture · Clinics & teams"
        title="Security & compliance."
        deck="The strongest security control for sensitive clinical and legal conversations is never collecting them in the first place—paired with disciplined encryption for everything you choose to save."
        metaSage="TLS 1.3 · AES-256 at rest"
        metaPlain="HIPAA-aligned zero-PHI design"
      />
      <CinemaFrame
        src="/images/pages/hero-security.webp"
        alt="Minimalist travertine stone wall and brushed brass sanctuary door handle bathed in warm golden evening light against twilight teal shadows"
        caption="Quiet structural integrity, verified from browser memory to vault storage."
        tag="Enterprise & clinic ready"
      />
      <Section num="01" title="Defense in depth" sub="Four architectural layers that protect interpreter workspaces and organizational deployments.">
        <CardGrid items={SECURITY_LAYERS} />
      </Section>
      <Section num="02" title="Responsible disclosure" sub="Security researchers and hospital IT teams can review our architecture or report findings directly.">
        <div className="vs-charter">
          <div className="vs-charter-kicker">Security review & IT packet</div>
          <h3 className="vs-charter-title">Built to pass clinical IT review without friction.</h3>
          <p className="vs-charter-prose">Because VoxRelay operates as a zero-install web workspace with zero live audio capture, hospital information-security reviews focus purely on standard web authentication, encrypted glossary storage, and strict Content Security Policy headers. Architecture briefs are available for clinic onboarding upon request.</p>
        </div>
      </Section>
    </SuiteShell>
  );
}
