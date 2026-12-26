import { useEffect, useRef, useState } from 'react';
import bokehUrl from '../assets/workspace-stage/bokeh.webp';
import './faq-story-stack.css';

/* ==========================================================================
   FAQ — Editorial Story Stack ported from voxrelay_faq_editorial_story_stack.html.

   Full-bleed seamless section (zero floating corners): warm sunlit bokeh
   under a feathered alabaster veil, 7 tactile vellum cards (01–07) with
   optical-zoom open state, prismatic border + left rail, story ticks, and
   Next/Back progression. Replaces the old dome-arch accordion FAQ.
   Motion honours the navbar Pause motion event and prefers-reduced-motion.
   ========================================================================== */

interface FaqItem {
  id: string;
  num: string;
  chapter: string;
  q: string;
  before: string;
  chip?: string;
  after: string;
  proof: string;
}

const FAQS: FaqItem[] = [
  {
    id: 'q1',
    num: '01',
    chapter: 'Promise I · Silence',
    q: 'Does VoxRelay record or transcribe sessions?',
    before:
      'Never. VoxRelay is built as a quiet pre-call and side-desk workspace—not a recording bot.',
    chip: '0 bytes audio',
    after:
      'or live transcript is ever captured, buffered, or sent to any server during your sessions.',
    proof: 'Zero audio capture · Local browser memory',
  },
  {
    id: 'q2',
    num: '02',
    chapter: 'Promise II · Companion',
    q: 'Does VoxRelay provide interpreting jobs or host calls?',
    before:
      'VoxRelay sits calmly beside the video or phone platforms you already use—such as Zoom, Teams, Doximity, or agency dispatch portals. It prepares your glossaries and pacing without replacing your call host.',
    after: '',
    proof: 'Platform-agnostic · Works beside any call',
  },
  {
    id: 'q3',
    num: '03',
    chapter: 'Promise III · Discretion',
    q: 'How does VoxRelay protect patient confidentiality and PHI?',
    before:
      'Ephemeral pre-call scratchpads stay strictly in local memory and wipe cleanly when you run your',
    chip: 'quiet close ritual',
    after:
      '. Only reusable terminology glossaries persist—never patient names or transcripts.',
    proof: 'Zero-PHI close · Never written to cloud logs',
  },
  {
    id: 'q4',
    num: '04',
    chapter: 'Promise IV · Scale',
    q: 'Can I use VoxRelay solo or with an organization?',
    before:
      'Both. Independent interpreters start immediately as a private personal desk. Clinics and language service teams can also provision shared terminology packs and clean scheduling cadence.',
    after: '',
    proof: 'Solo-ready · Team dispatch supported',
  },
  {
    id: 'q5',
    num: '05',
    chapter: 'Promise V · Access',
    q: 'Is VoxRelay free for interpreters, and how do organizations get access?',
    before:
      'Core interpreter tools—private bilingual glossaries, pre-call scratchpads, acoustic checks, and vocal recovery pauses—are',
    chip: 'free for individuals',
    after: '. Organizations subscribe per seat for shared briefings.',
    proof: 'Free for solo interpreters · Simple team plans',
  },
  {
    id: 'q6',
    num: '06',
    chapter: 'Promise VI · Ownership',
    q: 'Where are my glossaries and notes stored, and can I export them?',
    before: 'Your glossaries live in your private workspace vault and belong entirely to you. Export any language pair cleanly as',
    chip: 'CSV or Markdown',
    after: 'at any time with zero lock-in.',
    proof: '1-click CSV & Markdown export · Full ownership',
  },
  {
    id: 'q7',
    num: '07',
    chapter: 'Promise VII · Scripts',
    q: 'Does VoxRelay support right-to-left and non-Latin scripts?',
    before:
      'Yes. VoxRelay renders Arabic, Hebrew, Urdu, Persian, CJK, Cyrillic, Devanagari, and Bengali with native',
    chip: 'bidirectional RTL',
    after: 'typography, clean line heights, and zero text clipping.',
    proof: 'Native RTL & full Unicode script support',
  },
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

function ProofCheck() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.2 8.4L6.4 11.6L12.8 4.6" />
    </svg>
  );
}

export function FaqStoryStack() {
  const [openId, setOpenId] = useState<string | null>('q1');
  const [motionPaused, setMotionPaused] = useState(false);
  const [sheenKey, setSheenKey] = useState(0);
  const cardRefs = useRef<Partial<Record<string, HTMLElement | null>>>({});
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

  const openQuestion = (id: string | null, scroll = false) => {
    setOpenId(id);
    if (id) setSheenKey((k) => k + 1);
    if (id && scroll) {
      window.requestAnimationFrame(() => {
        const el = cardRefs.current[id];
        if (el && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: paused ? 'auto' : 'smooth', block: 'nearest' });
        }
      });
    }
  };

  const toggleQuestion = (id: string) => {
    openQuestion(openId === id ? null : id);
  };

  const activeIdx = FAQS.findIndex((f) => f.id === openId);

  return (
    <section
      id="faq"
      className={`vrfaq-root${paused ? ' is-paused' : ''}`}
      aria-labelledby="vrfaq-heading"
    >
      <img src={bokehUrl} alt="" className="vrfaq-bokeh" aria-hidden="true" loading="lazy" decoding="async" width={1344} height={756} />
      <div className="vrfaq-veil" aria-hidden="true" />

      <div className="vrfaq-inner">
        <header className="vrfaq-header">
          <div className="vrfaq-meta-row">
            <span className="vrfaq-eyebrow">
              <span className="vrfaq-eyebrow-dot" aria-hidden="true" />
              Questions · 7 answers
            </span>
            <div className="vrfaq-ticks" role="tablist" aria-label="Jump to question">
              {FAQS.map((item, idx) => {
                const isActive = item.id === openId;
                const isVisited = activeIdx >= 0 && idx < activeIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Question ${item.num}: ${item.q}`}
                    className={`vrfaq-tick${isActive ? ' is-active' : isVisited ? ' is-visited' : ''}`}
                    onClick={() => openQuestion(item.id, true)}
                  />
                );
              })}
            </div>
          </div>
          <h2 id="vrfaq-heading" className="vrfaq-headline">
            A few things,
            <br />
            made clear.
          </h2>
          <p className="vrfaq-lead">
            Seven quiet promises behind how VoxRelay protects your voice, your notes, and your
            room.
          </p>
        </header>

        <div className={`vrfaq-stack${openId ? ' has-open' : ''}`}>
          {FAQS.map((item, idx) => {
            const open = openId === item.id;
            const nextItem = FAQS[(idx + 1) % FAQS.length];
            const nextLabel = idx < FAQS.length - 1 ? `Next · ${nextItem.num} →` : `Back to ${nextItem.num} ↺`;
            return (
              <article
                key={item.id}
                ref={(el) => {
                  cardRefs.current[item.id] = el;
                }}
                data-faq-id={item.id}
                className={`vrfaq-card${open ? ' is-open' : ''}`}
              >
                {open ? (
                  <div
                    key={sheenKey}
                    className={`vrfaq-sheen${sheenKey > 0 && !paused ? ' is-firing' : ''}`}
                    aria-hidden="true"
                  />
                ) : null}
                <button
                  type="button"
                  className="vrfaq-trigger"
                  aria-expanded={open}
                  onClick={() => toggleQuestion(item.id)}
                >
                  <span className="vrfaq-num">{item.num}</span>
                  <span className="vrfaq-q">{item.q}</span>
                  <span className="vrfaq-plus" aria-hidden="true">
                    +
                  </span>
                </button>
                {open ? (
                  <div className="vrfaq-body">
                    <div className="vrfaq-chapter">{item.chapter}</div>
                    <p className="vrfaq-ans">
                      {item.before}
                      {item.chip ? (
                        <>
                          {' '}
                          <span className="vrfaq-chip">{item.chip}</span>
                        </>
                      ) : null}
                      {item.after && !item.after.startsWith('.') ? ' ' : ''}
                      {item.after}
                    </p>
                    <div className="vrfaq-foot">
                      <span className="vrfaq-proof">
                        <span className="vrfaq-proof-check" aria-hidden="true">
                          <ProofCheck />
                        </span>
                        {item.proof}
                      </span>
                      <button
                        type="button"
                        className="vrfaq-next-btn"
                        onClick={() => openQuestion(nextItem.id, true)}
                      >
                        {nextLabel}
                      </button>
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
