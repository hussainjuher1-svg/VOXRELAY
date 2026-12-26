import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motionScrollBehavior, useMotionPaused } from '../components/useMotionPaused';
import { ClosingBox, InnerHero, InnerSecHead, InnerShell, Walkthrough, type WalkTab } from './InnerShared';
import { useToast } from './useToast';
import prepareImg from '../assets/before-conversation/prepare.jpg';
import checkImg from '../assets/before-conversation/check.jpg';
import debriefImg from '../assets/before-conversation/debrief.jpg';

const SIGNUP_URL = '/login?mode=signup&returnTo=/app';

const TABS: WalkTab[] = [
  {
    num: '01',
    title: 'Before the call',
    desc: 'Stage private bilingual glossaries, pre-call register cues, and local mic verification minutes before you unmute.',
    photo: prepareImg,
    photoAlt: 'Before the call',
  },
  {
    num: '02',
    title: 'During the call',
    desc: 'Sit calmly beside Zoom, Teams, or Doximity with instant local term recall and zero recording bots in your room.',
    photo: checkImg,
    photoAlt: 'During the call',
  },
  {
    num: '03',
    title: 'Quiet close',
    desc: 'Wipe ephemeral session scratchpads in one click while keeping your reusable terminology vault intact and exportable.',
    photo: debriefImg,
    photoAlt: 'Quiet close',
  },
];

const GLOSSARIES: Record<'ES' | 'AR' | 'BN', [string, string, 'ltr' | 'rtl'][]> = {
  ES: [
    ['Informed consent', 'consentimiento informado', 'ltr'],
    ['Atrial fibrillation', 'fibrilación auricular', 'ltr'],
    ['Outpatient referral', 'remisión ambulatoria', 'ltr'],
  ],
  AR: [
    ['Informed consent', 'الموافقة المستنيرة', 'rtl'],
    ['Atrial fibrillation', 'الرجفان الأذيني', 'rtl'],
    ['Outpatient referral', 'تحويل إلى العيادة الخارجية', 'rtl'],
  ],
  BN: [
    ['Informed consent', 'অবহিত সম্মতি', 'ltr'],
    ['Atrial fibrillation', 'অ্যাট্রিয়াল ফিব্রিলেশন', 'ltr'],
    ['Outpatient referral', 'বহির্বিভাগ রেফারেল', 'ltr'],
  ],
};

const DARK_ITEMS = [
  { num: '01', title: 'Local-only browser scratchpads', desc: 'Pre-call notes live strictly in volatile browser memory and vanish completely when you run your quiet close ritual.' },
  { num: '02', title: 'Zero-bot call independence', desc: 'Never joins your call as a participant, never asks for microphone upload permissions, and works alongside any video or phone line.' },
  { num: '03', title: 'Native RTL & non-Latin craft', desc: 'Bidirectional Arabic, Hebrew, Persian, Urdu, CJK, Devanagari, and Bengali glossaries with balanced optical line-heights.' },
  { num: '04', title: 'Complete glossary ownership', desc: 'Your bilingual terminology belongs strictly to you. Export any language pair cleanly as CSV or Markdown anytime with zero lock-in.' },
];

export function ForInterpretersPage() {
  const { paused } = useMotionPaused();
  const { message: toastMessage, showToast } = useToast();
  const [tab, setTab] = useState(0);
  const [lang, setLang] = useState<'ES' | 'AR' | 'BN'>('ES');
  const [wiped, setWiped] = useState(false);
  const ritualRef = useRef<HTMLElement>(null);

  const scrollToRitual = () => {
    ritualRef.current?.scrollIntoView({ behavior: motionScrollBehavior(paused) });
  };

  const handleWipe = () => {
    const next = !wiped;
    setWiped(next);
    showToast(next ? 'Quiet close complete — 0 bytes remaining' : 'Sample scratchpad restored');
  };

  const bench = tab === 0 ? (
    <>
      <div className="vi-bench-head">
        <span className="vi-bench-title">Private glossary preview</span>
        <div className="vi-pill-group" role="group" aria-label="Glossary script">
          {(['ES', 'AR', 'BN'] as const).map((code) => (
            <button
              key={code}
              type="button"
              className={`vi-mini-pill${lang === code ? ' active' : ''}`}
              aria-pressed={lang === code}
              onClick={() => setLang(code)}
            >
              {code}
            </button>
          ))}
        </div>
      </div>
      <div className="vi-term-list">
        {GLOSSARIES[lang].map(([src, dst, dir]) => (
          <div key={src} className="vi-term-row">
            <span className="vi-term-src">{src}</span>
            <span className="vi-term-dst" dir={dir}>{dst}</span>
          </div>
        ))}
      </div>
    </>
  ) : tab === 1 ? (
    <>
      <div className="vi-bench-head">
        <span className="vi-bench-title">Local browser acoustic floor</span>
        <span className="vi-hero-proof">0 bytes uploaded</span>
      </div>
      <div className="vi-eq-wrap">
        <div>
          <div className="vi-eq-title">Headset loopback verified</div>
          <div className="vi-eq-sub">48 kHz local monitor · Works beside any call host</div>
        </div>
        <div className="vi-eq-bars" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((i) => <span key={i} />)}
        </div>
      </div>
    </>
  ) : (
    <>
      <div className="vi-bench-head">
        <span className="vi-bench-title">Ephemeral scratchpad status</span>
        <button type="button" className="vi-wipe-btn" onClick={handleWipe}>
          {wiped ? 'Restore sample note' : 'Run quiet close'}
        </button>
      </div>
      <div className="vi-term-row">
        <span className="vi-term-src">{wiped ? 'Local session memory' : 'Pre-call scratchpad'}</span>
        <span className="vi-term-dst" style={wiped ? { color: 'var(--vi-sage)' } : undefined}>
          {wiped ? '0 bytes remaining · Wiped cleanly' : 'Dosage cue: pause 2s before 116/74'}
        </span>
      </div>
    </>
  );

  return (
    <InnerShell paused={paused} toastMessage={toastMessage}>
      <InnerHero
        eyebrow="For interpreters"
        title="A quieter desk for the voice between worlds."
        lead="VoxRelay gives independent medical, legal, and conference interpreters a private pre-call workspace—built for instant recall, calm pacing, and zero audio capture."
        actions={(
          <>
            <Link to={SIGNUP_URL} className="vi-btn-primary">Create free workspace</Link>
            <button type="button" className="vi-btn-secondary" onClick={scrollToRitual}>Explore the ritual</button>
          </>
        )}
        imgSrc="/images/inner/hero-interpreters.jpg"
        imgAlt="Interpreter desk at dusk with open linen notebook, studio headphones, brass fountain pen, and warm amber light"
        caption="Built to sit calmly beside Zoom, Teams, Doximity, or any agency dispatch portal."
        proof="Free for solo interpreters · 0 bytes audio recorded"
        metrics={[
          { val: '0 bytes', label: 'Audio or live session transcripts ever captured, buffered, or uploaded to a server.' },
          { val: '140+', label: 'Latin, right-to-left Arabic, Hebrew, Urdu, CJK, and Bengali scripts rendered natively.' },
          { val: '< 1 sec', label: 'Local terminology recall during high-stakes clinical and courtroom exchanges.' },
        ]}
      />

      <section className="vi-band vi-band-stone" ref={ritualRef}>
        <div className="vi-container">
          <InnerSecHead
            eyebrow="The interpreter workflow"
            title="A session, unhurried."
            sub="Every stage of your shift has one calm place—without noisy dashboards, intrusive bots, or cloud logs watching over your shoulder."
          />
          <Walkthrough tabs={TABS} active={tab} onSelect={setTab} bench={bench} ariaLabel="Interpreter session stages" />
        </div>
      </section>

      <section className="vi-band vi-band-obsidian">
        <div className="vi-container">
          <InnerSecHead
            eyebrow="Privacy by architecture"
            title="Built for the confidentiality your oath already demands."
            sub="You should never have to explain an AI bot to a patient or a judge. VoxRelay keeps your craft entirely in your own hands."
          />
          <div className="vi-dark-grid">
            {DARK_ITEMS.map((item) => (
              <div key={item.num} className="vi-dark-item">
                <div className="vi-dark-num">{item.num}</div>
                <h3 className="vi-dark-title">{item.title}</h3>
                <p className="vi-dark-desc">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="vi-band">
        <div className="vi-container">
          <ClosingBox
            title="Free for every independent interpreter."
            sub="Start with your private bilingual vault, local acoustic check, and quiet close ritual in under a minute."
          >
            <Link to={SIGNUP_URL} className="vi-btn-primary">Create free workspace</Link>
            <Link to="/for-organizations" className="vi-switch-link">For organizations →</Link>
          </ClosingBox>
        </div>
      </section>
    </InnerShell>
  );
}
