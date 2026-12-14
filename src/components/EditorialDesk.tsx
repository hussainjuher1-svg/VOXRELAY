type HeroKind = 'interpreter' | 'workflow' | 'organization';

const heroArtwork: Record<HeroKind, string> = {
  interpreter: '/images/editorial-hero/interpreter.webp',
  workflow: '/images/editorial-hero/workflow.webp',
  organization: '/images/editorial-hero/organization.webp',
};

/** Page-specific, decorative ink artwork with a quietly drawn accent. */
export function EditorialHero({ kind }: { kind: HeroKind }) {
  return (
    <figure className={`hero-ink-figure hero-ink-figure--${kind}`} aria-hidden="true" dir="ltr">
      <img src={heroArtwork[kind]} alt="" width="1200" height="896" />
      <svg className="hero-ink-figure__accent" viewBox="0 0 1200 896" fill="none" focusable="false">
        {kind === 'workflow' && <path d="M930 395c25 9 43 23 54 41m-38-6c16 8 28 18 35 30" />}
        {kind === 'interpreter' && <path d="M219 243c19-24 43-39 72-45m-57 66c18-16 38-26 61-29" />}
        {kind === 'organization' && <path d="M548 207c20-11 44-16 68-12m-60 34c17-7 35-8 51-4" />}
      </svg>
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
