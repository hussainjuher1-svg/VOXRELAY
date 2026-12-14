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

const chapterNotes = {
  '01': { kicker: '01 / PREPARE', title: 'Before the call', line: 'A little preparation goes a long way.', detail: 'TERMS · CONTEXT · READINESS' },
  '02': { kicker: '02 / LISTEN', title: 'In the moment', line: 'Attention belongs to the conversation.', detail: 'FOCUS · PRESENCE · CARE' },
  '03': { kicker: '03 / FOLLOW THROUGH', title: 'Close with care', line: 'Leave the details in good order.', detail: 'REVIEW · RECORD · RESET' },
} as const;

export function EditorialChapter({ number }: { number: keyof typeof chapterNotes }) {
  const n = chapterNotes[number];
  return (
    <figure className={`chapter-folio chapter-folio--${number}`} aria-hidden="true" dir="ltr">
      <div className="chapter-folio__sheet chapter-folio__sheet--back" />
      <div className="chapter-folio__sheet chapter-folio__sheet--main">
        <span className="chapter-folio__kicker">{n.kicker}</span>
        <strong>{n.title}</strong>
        <p>{n.line}</p>
        <div className="chapter-folio__mark" aria-hidden="true">
          {number === '01' && <><span /><span /><span /></>}
          {number === '02' && <svg viewBox="0 0 90 28" fill="none"><path d="M0 14h14c5 0 5-9 10-9s5 18 10 18 5-18 10-18 5 18 10 18 5-9 10-9h26" /></svg>}
          {number === '03' && <svg viewBox="0 0 90 28" fill="none"><path d="M3 14l8 8L28 5M40 14h47" /></svg>}
        </div>
        <div className="chapter-folio__margin">
          <span>{number === '01' ? '01 / A GOOD START' : number === '02' ? '02 / STAY PRESENT' : '03 / MAKE SPACE'}</span>
          <i>{number === '01' ? 'Context gives words meaning.' : number === '02' ? 'Listen. Then listen again.' : 'A clear ending, a fresh page.'}</i>
          <b>{number === '01' ? 'TERM / CONTEXT' : number === '02' ? 'FOCUS / HUMAN' : 'REVIEW / RESET'}</b>
        </div>
        <span className="chapter-folio__detail">{n.detail}</span>
      </div>
      <span className="chapter-folio__index">VOXRELAY / {number}</span>
    </figure>
  );
}
