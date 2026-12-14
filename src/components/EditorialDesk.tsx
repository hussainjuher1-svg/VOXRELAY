import { EditorialMotionArtwork } from './EditorialMotion';
import { DialogueStudy } from './SuppliedEditorialArt';

type HeroKind = 'interpreter' | 'workflow' | 'organization';
const heroArtwork: Record<HeroKind, { src: string; paths: readonly [string, string] }> = {
  interpreter: { src: '/images/editorial-hero/interpreter.webp', paths: ['M219 243c19-24 43-39 72-45', 'M234 264c18-16 38-26 61-29'] },
  workflow: { src: '/images/editorial-hero/workflow.webp', paths: ['M930 395c25 9 43 23 54 41', 'M946 430c16 8 28 18 35 30'] },
  organization: { src: '/images/editorial-hero/organization.webp', paths: ['M548 207c20-11 44-16 68-12', 'M556 229c17-7 35-8 51-4'] },
};

export function EditorialHero({ kind }: { kind: HeroKind }) {
  const art = heroArtwork[kind];
  return (
    <figure className={`hero-ink-figure hero-ink-figure--${kind}`} aria-hidden="true" dir="ltr">
      {kind === 'organization' ? <DialogueStudy /> : <EditorialMotionArtwork src={art.src} layers={`hero-${kind}`} paths={art.paths} svgClassName="hero-ink-figure__accent" />}
    </figure>
  );
}

const chapterImages = {
  '01': { src: '/images/editorial-ink/prepare.webp', caption: '01 / PREPARE', paths: ['M475 544c30 10 54 23 77 30', 'M454 572c20 7 38 15 54 21'] },
  '02': { src: '/images/editorial-ink/listen.webp', caption: '02 / LISTEN', paths: ['M115 257c-63 96-61 232 7 329', 'M171 294c-45 70-44 164 5 235'] },
  '03': { src: '/images/editorial-ink/close.webp', caption: '03 / FOLLOW THROUGH', paths: ['M555 192c99-5 198-20 283-40', 'M569 204c68-6 131-15 184-26'] },
} as const;

export function EditorialChapter({ number }: { number: keyof typeof chapterImages }) {
  const art = chapterImages[number];
  return (
    <figure className={`chapter-illustration chapter-illustration--${number}`} aria-hidden="true" dir="ltr">
      <div className="chapter-illustration__art">
        <EditorialMotionArtwork src={art.src} layers={`chapter-${number}`} paths={art.paths} svgClassName="chapter-illustration__motion" color="#456e53" lazy />
      </div>
      <figcaption><span>{art.caption}</span><span>VOXRELAY</span></figcaption>
    </figure>
  );
}
