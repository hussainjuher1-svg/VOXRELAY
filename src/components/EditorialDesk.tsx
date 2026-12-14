type DeskKind = 'interpreter' | 'workflow' | 'organization';

const deskNotes: Record<DeskKind, { label: string; heading: string; first: string; second: string; next: string; note: string }> = {
  interpreter: { label: 'THE INTERPRETER’S DESK', heading: 'Words, in context.', first: 'Listen before translating.', second: 'Make space for meaning.', next: 'The work behind the words.', note: 'FIELD NOTES / 02' },
  workflow: { label: 'A SESSION IN THREE PARTS', heading: 'Before the call.', first: 'Prepare with intention.', second: 'Listen with attention.', next: 'Close with care.', note: 'FIELD NOTES / 01' },
  organization: { label: 'A SHARED PRACTICE', heading: 'Room to coordinate.', first: 'Clear roles, thoughtful work.', second: 'People at the center.', next: 'A little more clarity.', note: 'FIELD NOTES / 03' },
};

/** A deliberately typeset paper scene; all motion belongs to the page and steam, not the panel. */
export function EditorialDesk({ kind }: { kind: DeskKind }) {
  const n = deskNotes[kind];
  return (
    <figure className={`crafted-figure crafted-figure--${kind}`} aria-hidden="true" dir="ltr">
      <div className="crafted-desk">
        <div className="crafted-desk__paper crafted-desk__paper--back" />
        <div className="crafted-desk__paper crafted-desk__paper--front" />
        <div className="crafted-book">
          <div className="crafted-book__page crafted-book__page--left">
            <span className="crafted-book__eyebrow">{n.label}</span>
            <span className="crafted-book__title">{n.heading}</span>
            <span className="crafted-book__rule" />
            <span className="crafted-book__body">{n.first}<br />{n.second}</span>
            <span className="crafted-book__hand">In your own words.</span>
            <span className="crafted-book__number">01 / 03</span>
          </div>
          <div className="crafted-book__page crafted-book__page--right">
            <span className="crafted-book__eyebrow">THOUGHTFUL WORK</span>
            <span className="crafted-book__title">{n.next}</span>
            <span className="crafted-book__rule" />
            <span className="crafted-book__body">A place to prepare.<br />Room for the human<br />conversation.</span>
            <span className="crafted-book__number">03 / 03</span>
          </div>
          <div className="crafted-book__turn">
            <div className="crafted-book__face crafted-book__face--front">
              <span className="crafted-book__eyebrow">A NOTE TO SELF</span>
              <span className="crafted-book__title">Take a<br />moment.</span>
              <span className="crafted-book__rule" />
              <span className="crafted-book__body">Good work begins<br />with good preparation.</span>
              <span className="crafted-book__number">02 / 03</span>
            </div>
            <div className="crafted-book__face crafted-book__face--back">
              <span className="crafted-book__eyebrow">ON THE PAGE</span>
              <span className="crafted-book__title">The details<br />matter.</span>
              <span className="crafted-book__rule" />
              <span className="crafted-book__body">Care, clarity,<br />and a little room<br />to think.</span>
            </div>
          </div>
        </div>
        <div className="crafted-desk__pencil"><i /></div>
        <div className="crafted-cup">
          <svg className="crafted-cup__steam" viewBox="0 0 60 70" fill="none" aria-hidden="true">
            <path className="crafted-cup__vapor crafted-cup__vapor--one" d="M19 63c-8-11 8-13 1-25s6-13 1-24" />
            <path className="crafted-cup__vapor crafted-cup__vapor--two" d="M33 62c-8-11 8-13 1-25s6-13 1-24" />
          </svg>
          <span className="crafted-cup__handle" /><span className="crafted-cup__coffee" />
        </div>
        <div className="crafted-desk__label">{n.note}<span> / VOXRELAY</span></div>
      </div>
      <figcaption><span>{n.note}</span><span>VOXRELAY</span></figcaption>
    </figure>
  );
}

const chapterImages = {
  '01': { src: '/images/editorial-ink/prepare.webp', caption: '01 / PREPARE' },
  '02': { src: '/images/editorial-ink/listen.webp', caption: '02 / LISTEN' },
  '03': { src: '/images/editorial-ink/close.webp', caption: '03 / FOLLOW THROUGH' },
} as const;

/** Distinct ink studies: the little drawn accent moves; the illustration stays still. */
export function EditorialChapter({ number }: { number: keyof typeof chapterImages }) {
  const art = chapterImages[number];
  return (
    <figure className={`chapter-illustration chapter-illustration--${number}`} aria-hidden="true" dir="ltr">
      <div className="chapter-illustration__art">
        <img src={art.src} alt="" width="1200" height="900" loading="lazy" />
        <svg className="chapter-illustration__motion" viewBox="0 0 1200 900" fill="none" focusable="false">
          {number === '01' && <path d="M475 544c30 10 54 23 77 30m-98-2c20 7 38 15 54 21" />}
          {number === '02' && <path d="M115 257c-63 96-61 232 7 329" />}
          {number === '03' && <path d="M555 192c99-5 198-20 283-40" />}
        </svg>
      </div>
      <figcaption><span>{art.caption}</span><span>VOXRELAY</span></figcaption>
    </figure>
  );
}
