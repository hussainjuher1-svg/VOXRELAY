import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motionScrollBehavior, useMotionPaused } from '../components/useMotionPaused';
import { ClosingBox, InnerHero, InnerSecHead, InnerShell, Walkthrough, type WalkTab } from './InnerShared';
import { useToast } from './useToast';
import { OrgAccessModal } from './OrgAccessModal';
import prepareImg from '../assets/before-conversation/prepare.jpg';
import coordinateImg from '../assets/before-conversation/coordinate.jpg';
import debriefImg from '../assets/before-conversation/debrief.jpg';

const TABS: WalkTab[] = [
  {
    num: '01',
    title: 'Shared terminology packs',
    desc: 'Distribute peer-reviewed clinical, legal, and institutional glossaries across your entire interpreter roster in one click.',
    photo: prepareImg,
    photoAlt: 'Shared terminology packs',
  },
  {
    num: '02',
    title: 'Dispatch & availability cadence',
    desc: 'Coordinate shifts, language-pair coverage, and pre-session readiness without crowding interpreters with noisy chat pings.',
    photo: coordinateImg,
    photoAlt: 'Dispatch & availability cadence',
  },
  {
    num: '03',
    title: 'Enforced confidentiality rules',
    desc: 'Set clear zero-PHI workspace defaults, session close checklists, and seat-level governance that security teams can verify.',
    photo: debriefImg,
    photoAlt: 'Enforced confidentiality rules',
  },
];

const ORG_PACKS: Record<string, [string, string][]> = {
  Cardiology: [
    ['Ejection fraction', '48% baseline · ES / AR / FR synced'],
    ['Anticoagulation hold', 'Pre-op protocol · 18 verified terms'],
    ['Discharge cadence', 'Zero-PHI handoff template active'],
  ],
  Oncology: [
    ['Biopsy pathology', '34 clinical terms · Peer-reviewed'],
    ['Infusion consent', 'Bilingual register cue staged'],
    ['Care navigation', 'Local-only scratchpad enforced'],
  ],
  Legal: [
    ['Stipulation of fact', 'Court-certified glossary · 42 terms'],
    ['Voir dire oath', 'Consecutive pacing marker active'],
    ['Seal & debrief', 'Immediate memory wipe on close'],
  ],
};

const BOUNDARY_LOCAL = [
  'Live microphone and speaker audio streams (0 bytes uploaded)',
  'Ephemeral pre-call scratchpads and dosage or name notes',
  'Personal bilingual glossaries and private study lists',
  'Quiet close memory wipe executed locally in-browser',
];

const BOUNDARY_ORG = [
  'Curated hospital, clinic, and courtroom terminology packs',
  'Interpreter roster seats, role access, and availability cadence',
  'Published confidentiality rules and pre-session briefing standards',
  'Audit logs for seat provisioning and pack distribution (zero PHI)',
];

const STEPS = [
  { n: '01 · Provision', t: 'Stage specialty packs', p: 'Upload existing CSV or Markdown glossaries by department and language pair in minutes.' },
  { n: '02 · Invite', t: 'Onboard your roster', p: 'Interpreters join with one link and immediately see shared briefings beside their personal desk.' },
  { n: '03 · Govern', t: 'Operate with zero PHI', p: 'Manage seats and confidentiality guidelines cleanly without recording calls or storing patient records.' },
];

export function ForOrganizationsPage() {
  const { paused } = useMotionPaused();
  const { message: toastMessage, showToast } = useToast();
  const [tab, setTab] = useState(0);
  const [pack, setPack] = useState('Cardiology');
  const [modalOpen, setModalOpen] = useState(false);
  const archRef = useRef<HTMLElement>(null);

  const scrollToArch = () => {
    archRef.current?.scrollIntoView({ behavior: motionScrollBehavior(paused) });
  };

  const handleOrgSuccess = (organizationName: string) => {
    setModalOpen(false);
    showToast(`Access request received for ${organizationName || 'your organization'}`);
  };

  const bench = (
    <>
      <div className="vi-bench-head">
        <span className="vi-bench-title">Department readiness pack</span>
        <div className="vi-pill-group" role="group" aria-label="Department pack">
          {Object.keys(ORG_PACKS).map((name) => (
            <button
              key={name}
              type="button"
              className={`vi-mini-pill${pack === name ? ' active' : ''}`}
              aria-pressed={pack === name}
              onClick={() => setPack(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="vi-term-list">
        {ORG_PACKS[pack].map(([term, detail]) => (
          <div key={term} className="vi-term-row">
            <span className="vi-term-src">{term}</span>
            <span className="vi-term-dst-sage">{detail}</span>
          </div>
        ))}
      </div>
    </>
  );

  return (
    <InnerShell paused={paused} toastMessage={toastMessage}>
      <InnerHero
        eyebrow="For organizations"
        title="Shared readiness. Zero clinical exposure."
        lead="Equip hospitals, court systems, and language service teams with curated terminology packs and calm scheduling—without ever touching patient audio or PHI."
        actions={(
          <>
            <button type="button" className="vi-btn-primary" onClick={() => setModalOpen(true)}>Request organization access</button>
            <button type="button" className="vi-btn-secondary" onClick={scrollToArch}>Review security boundary</button>
          </>
        )}
        imgSrc="/images/inner/hero-organizations.jpg"
        imgAlt="Modern glass-and-timber conference coordination studio at twilight with warm amber light"
        caption="Built for healthcare networks, legal dispatch teams, and multilingual institutions."
        proof="Zero-PHI architecture · Per-seat team governance"
        metrics={[
          { val: 'Zero-PHI', label: 'Ephemeral browser memory ensures patient names and session audio never enter cloud storage.' },
          { val: '1-click', label: 'Specialty terminology packs synced across every interpreter seat before morning rounds.' },
          { val: 'Any host', label: 'Deploys cleanly alongside Epic, Doximity, Zoom, Microsoft Teams, and legacy agency portals.' },
        ]}
      />

      <section className="vi-band vi-band-stone">
        <div className="vi-container">
          <InnerSecHead
            eyebrow="Team operations"
            title="Calm coordination at institutional scale."
            sub="Give coordinators visibility into roster readiness and terminology alignment while respecting the interpreter’s quiet desk."
          />
          <Walkthrough tabs={TABS} active={tab} onSelect={setTab} bench={bench} ariaLabel="Organization capabilities" />
        </div>
      </section>

      <section className="vi-band vi-band-obsidian" ref={archRef}>
        <div className="vi-container">
          <InnerSecHead
            eyebrow="Security & compliance boundary"
            title="Clear walls your CISO can verify in five minutes."
            sub="VoxRelay separates reusable institutional knowledge from sensitive live conversations—eliminating recording liability at the root."
          />
          <div className="vi-boundary-grid">
            <div className="vi-boundary-card">
              <h3 className="vi-boundary-h">Stays strictly on the interpreter’s device</h3>
              <ul className="vi-boundary-list">
                {BOUNDARY_LOCAL.map((item) => (
                  <li key={item}><span className="vi-b-dot vi-b-dot-local" aria-hidden="true" />{item}</li>
                ))}
              </ul>
            </div>
            <div className="vi-boundary-card">
              <h3 className="vi-boundary-h">Governed centrally by your organization</h3>
              <ul className="vi-boundary-list">
                {BOUNDARY_ORG.map((item) => (
                  <li key={item}><span className="vi-b-dot vi-b-dot-org" aria-hidden="true" />{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="vi-band">
        <div className="vi-container">
          <div className="vi-steps-3">
            {STEPS.map((step) => (
              <div key={step.n} className="vi-step-col">
                <div className="vi-step-n">{step.n}</div>
                <h3 className="vi-step-t">{step.t}</h3>
                <p className="vi-step-p">{step.p}</p>
              </div>
            ))}
          </div>
          <ClosingBox
            title="Bring VoxRelay to your language team."
            sub="Simple per-seat organization plans with guided terminology onboarding and security documentation."
          >
            <button type="button" className="vi-btn-primary" onClick={() => setModalOpen(true)}>Request organization access</button>
            <Link to="/for-interpreters" className="vi-switch-link">For interpreters →</Link>
          </ClosingBox>
        </div>
      </section>

      <OrgAccessModal open={modalOpen} onClose={() => setModalOpen(false)} onSuccess={handleOrgSuccess} />
    </InnerShell>
  );
}
