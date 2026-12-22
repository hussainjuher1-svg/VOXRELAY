import { useCallback, useEffect, useRef, useState } from 'react';
import './public-stages.css';

interface CaptureSample {
  id: string;
  glossary: string;
  baseCount: number;
  before: string;
  term: string;
  after: string;
  translation: string;
  pair: string;
}

const SAMPLES: readonly CaptureSample[] = [
  {
    id: 'cardiology',
    glossary: 'Cardiology glossary:',
    baseCount: 24,
    before: 'The patient will need to give ',
    term: 'informed consent',
    after: ' before the procedure.',
    translation: 'consentimiento informado',
    pair: 'EN ↔ ES',
  },
  {
    id: 'legal',
    glossary: 'Legal glossary:',
    baseCount: 18,
    before: 'Both counsel agreed to speak ',
    term: 'without prejudice',
    after: ' during settlement.',
    translation: 'sin perjuicio',
    pair: 'EN ↔ ES',
  },
  {
    id: 'intake',
    glossary: 'Intake glossary:',
    baseCount: 31,
    before: 'Confirm the patient’s ',
    term: 'blood pressure',
    after: ' reading before triage.',
    translation: 'tension artérielle',
    pair: 'EN ↔ FR',
  },
];

const CREDIT_REEL_TOP = [
  'Consentement éclairé · FR ↔ EN',
  'Systolic baseline confirmed before triage',
  'Review briefing notes quietly before unmuting',
  'Ohne Präjudiz · DE ↔ EN',
  'Confirm preferred name and vocal register',
  'Terminology stays strictly local to this browser',
  'Sin perjuicio · ES ↔ EN',
  'Check microphone gain before entering the room',
] as const;

const CREDIT_REEL_BOTTOM = [
  'الموافقة المستنيرة · AR ↔ EN',
  'Saved phrases stay privately in your desk glossary',
  'Zero cloud recording · Zero third-party transcripts',
  'Tension artérielle · FR ↔ EN',
  'Numeric units held crisp through consecutive turns',
  'Einwilligung · DE ↔ EN',
  'Prepared calmly before the live session opens',
  'Consecutive & simultaneous · Human judgment first',
] as const;

type Phase = 'idle' | 'highlight' | 'ready' | 'saving' | 'saved' | 'clearing';

const CAPTURE_WORDS = ['word.', 'term.', 'name.', 'note.'] as const;

export function GlossaryCaptureStage() {
  const sectionRef = useRef<HTMLElement>(null);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [savedCounts, setSavedCounts] = useState<number[]>(() => SAMPLES.map((s) => s.baseCount));
  const [pulseKey, setPulseKey] = useState(0);
  const [wordIdx, setWordIdx] = useState(0);
  const [prevWordIdx, setPrevWordIdx] = useState<number | null>(null);
  const [inView, setInView] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [autoPlay, setAutoPlay] = useState(true);
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const saveTimerRef = useRef<number | null>(null);
  const sample = SAMPLES[sampleIndex];
  const currentCount = savedCounts[sampleIndex];

  useEffect(() => () => {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
  }, []);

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
      { threshold: 0.25 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  const triggerSave = useCallback(() => {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    setPhase('saving');
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      setSavedCounts((prev) => prev.map((n, i) => (i === sampleIndex ? n + 1 : n)));
      setPulseKey((k) => k + 1);
      setPhase('saved');
    }, reduced ? 0 : 420);
  }, [sampleIndex, reduced]);

  // Choreographed auto-sequence: blank idle -> highlight sweep -> ready -> save -> smooth clear -> next sample
  useEffect(() => {
    if (!inView || reduced || !autoPlay || hovered) return;

    let t: number;
    if (phase === 'idle') {
      t = window.setTimeout(() => setPhase('highlight'), 680);
    } else if (phase === 'highlight') {
      t = window.setTimeout(() => setPhase('ready'), 820);
    } else if (phase === 'ready') {
      t = window.setTimeout(() => {
        setPhase('saving');
      }, 1500);
    } else if (phase === 'saving') {
      t = window.setTimeout(() => {
        setSavedCounts((prev) => prev.map((n, i) => (i === sampleIndex ? n + 1 : n)));
        setPulseKey((k) => k + 1);
        setPhase('saved');
      }, 520);
    } else if (phase === 'saved') {
      t = window.setTimeout(() => {
        setPhase('clearing');
      }, 1350);
    } else {
      t = window.setTimeout(() => {
        setSampleIndex((i) => (i + 1) % SAMPLES.length);
        setPhase('idle');
      }, 620);
    }
    return () => window.clearTimeout(t);
  }, [phase, inView, autoPlay, hovered, reduced, sampleIndex]);

  useEffect(() => {
    if (!inView || reduced || hovered) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setWordIdx((curr) => {
        setPrevWordIdx(curr);
        return (curr + 1) % CAPTURE_WORDS.length;
      });
    }, 3200);
    return () => window.clearInterval(id);
  }, [inView, reduced, hovered]);

  const selectSample = (idx: number) => {
    setSampleIndex(idx);
    setPhase(reduced ? 'ready' : 'highlight');
  };

  const isHighlighted = reduced || (phase !== 'idle' && phase !== 'clearing');
  const isSaved = phase === 'saved';

  return (
    <section
      ref={sectionRef}
      id="capture"
      className={`vr-capture${inView ? ' is-inview' : ''}${reduced ? ' is-reduced' : ''}`}
      aria-labelledby="vr-capture-heading"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="vr-capture__arch" aria-hidden="true" />
      <div className="vr-capture__inner">
        <div className="vr-capture__mark" aria-hidden="true">
          <svg viewBox="0 0 36 36" fill="none">
            <circle cx="18" cy="18" r="14.5" stroke="currentColor" strokeWidth="1.25" />
            <path
              className="vr-capture__wave"
              pathLength={1}
              d="M12.5 18c1.7-3.4 3.4-3.4 5.1 0s3.4 3.4 5.1 0"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle className="vr-capture__mark-dot" cx="24.5" cy="13" r="1.8" fill="#b8892a" />
          </svg>
        </div>
        <p className="vr-capture__eyebrow">Private terminology</p>
        <h2 id="vr-capture-heading" className="vr-capture__title">
          <span className="vr-capture__catch">
            Catch a{' '}
            <span className="vr-word-slot">
              <span className="vr-sr-only">word.</span>
              <span className="vr-word-slot__track" aria-hidden="true">
                {CAPTURE_WORDS.map((word, idx) => (
                  <span
                    key={word}
                    className={`vr-word-slot__item${idx === wordIdx ? ' is-current' : idx === prevWordIdx ? ' is-exit' : ''}`}
                  >
                    {word}
                  </span>
                ))}
              </span>
            </span>
          </span>{' '}
          <em className="vr-capture__keep">
            Keep it.
            <span
              key={reduced ? 'static' : wordIdx}
              className="vr-capture__underline"
              aria-hidden="true"
            />
          </em>
        </h2>
        <p className="vr-capture__lead">
          One click pulls an unfamiliar phrase straight from your brief into your private desk glossary.
        </p>

        <div className="vr-capture__sheet">
          <div className="vr-capture__chrome" aria-hidden="true">
            <span className="vr-capture__chrome-left">
              <strong>{sample.id === 'cardiology' ? 'Cardiology' : sample.id === 'legal' ? 'Legal' : 'Intake'}</strong>
              <span className="vr-capture__pair-pill">{sample.pair}</span>
            </span>
            <span className="vr-capture__chrome-right">
              <i className={`vr-capture__live-dot${isSaved ? ' is-saved' : ''}`} />
              {isSaved ? 'Filed locally' : 'Live cue'}
            </span>
          </div>

          <div className="vr-capture__sheet-body">
            <div className="vr-capture__reel vr-capture__reel--top" aria-hidden="true">
              <div className="vr-capture__reel-track">
                {[...CREDIT_REEL_TOP, ...CREDIT_REEL_TOP].map((line, i) => (
                  <p key={`t-${i}`} className="vr-capture__reel-line">{line}</p>
                ))}
              </div>
            </div>
            <p className="vr-capture__sentence" key={sample.id}>
              {sample.before}
              <span className={`vr-capture__term${isHighlighted ? ' is-swept' : ''}${isSaved ? ' is-saved' : ''}`}>
                <span className="vr-capture__highlight" aria-hidden="true" />
                <span className="vr-capture__word">{sample.term}</span>
              </span>
              {sample.after}
            </p>
            <div className="vr-capture__reel vr-capture__reel--bottom" aria-hidden="true">
              <div className="vr-capture__reel-track vr-capture__reel-track--slow">
                {[...CREDIT_REEL_BOTTOM, ...CREDIT_REEL_BOTTOM].map((line, i) => (
                  <p key={`b-${i}`} className="vr-capture__reel-line">{line}</p>
                ))}
              </div>
            </div>

            <div className={`vr-capture__whisper${isHighlighted ? ' is-visible' : ''}`}>
              <span className="vr-capture__whisper-k">{sample.pair}</span>
              <span className="vr-capture__translation">{sample.translation}</span>
            </div>
          </div>

          <div className="vr-capture__dock">
            <div className="vr-capture__action-wrap">
              <button
                type="button"
                className={`vr-capture__btn${phase === 'saving' ? ' is-saving' : ''}${isSaved ? ' is-saved' : ''}`}
                onClick={triggerSave}
                disabled={phase === 'saving'}
              >
                {isSaved ? (
                  <>
                    <span className="vr-capture__check" aria-hidden="true">✓</span>
                    Saved to glossary
                  </>
                ) : phase === 'saving' ? (
                  'Saving…'
                ) : (
                  <>
                    <span className="vr-capture__plus" aria-hidden="true">+</span>
                    Save to glossary
                  </>
                )}
              </button>

              <span
                className={`vr-capture__bead${phase === 'saving' ? ' is-flying' : ''}`}
                aria-hidden="true"
              />
            </div>

            <div
              key={pulseKey}
              className={`vr-capture__counter${pulseKey > 0 ? ' is-bumped' : ''}`}
              aria-live="polite"
            >
              <span className="vr-capture__counter-label">{sample.glossary}</span>
              <span className="vr-capture__count-window">
                <strong className="vr-capture__count-num">{currentCount}</strong>
              </span>
              <span className="vr-capture__counter-unit">terms</span>
            </div>
          </div>
        </div>

        <div className="vr-capture__controls" role="group" aria-label="Choose example glossary sentence">
          <div className="vr-capture__pills">
            {SAMPLES.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`vr-capture__dot${idx === sampleIndex ? ' is-active' : ''}`}
                aria-pressed={idx === sampleIndex}
                onClick={() => selectSample(idx)}
              >
                {item.id === 'cardiology' ? 'Cardiology' : item.id === 'legal' ? 'Legal' : 'Intake'}
              </button>
            ))}
          </div>
          {!reduced && (
            <button
              type="button"
              className="vr-capture__auto"
              aria-pressed={!autoPlay}
              onClick={() => setAutoPlay((a) => !a)}
            >
              {autoPlay ? 'Pause loop' : 'Play loop'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
