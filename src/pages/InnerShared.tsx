import type { ReactNode } from 'react';
import '../components/inner-pages.css';

/* ------------------------------------------------------------------ */
/* Toast (reference behaviour: fixed pill, auto-dismiss, aria-live)    */
/* ------------------------------------------------------------------ */

export function ToastView({ message }: { message: string | null }) {
  return (
    <div className={`vi-toast${message ? ' show' : ''}`} role="status" aria-live="polite">
      {message ?? ''}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shell                                                               */
/* ------------------------------------------------------------------ */

export function InnerShell({ paused, toastMessage, children }: {
  paused: boolean;
  toastMessage: string | null;
  children: ReactNode;
}) {
  return (
    <div className={`vrinner${paused ? ' is-paused' : ''}`}>
      <div className="vi-grain" aria-hidden="true" />
      <ToastView message={toastMessage} />
      <div className="vi-page-in">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Hero band (Band 1)                                                  */
/* ------------------------------------------------------------------ */

export function InnerHero({ eyebrow, title, lead, actions, imgSrc, imgAlt, caption, proof, metrics }: {
  eyebrow: string;
  title: string;
  lead: string;
  actions: ReactNode;
  imgSrc: string;
  imgAlt: string;
  caption: string;
  proof: string;
  metrics: { val: ReactNode; label: string }[];
}) {
  return (
    <section className="vi-band vi-band-hero">
      <div className="vi-container">
        <div className="vi-hero-top">
          <div>
            <div className="vi-eyebrow"><span className="vi-eyebrow-dot" aria-hidden="true" />{eyebrow}</div>
            <h1 className="vi-hero-h1">{title}</h1>
          </div>
          <div className="vi-hero-right">
            <p className="vi-hero-lead">{lead}</p>
            <div className="vi-btn-row">{actions}</div>
          </div>
        </div>
        <div className="vi-hero-frame">
          <div className="vi-hero-img-wrap">
            <img src={imgSrc} alt={imgAlt} className="vi-hero-img" loading="eager" decoding="sync" width={1344} height={756} fetchPriority="high" />
          </div>
          <div className="vi-frame-foot">
            <span className="vi-hero-caption">{caption}</span>
            <span className="vi-hero-proof">{proof}</span>
          </div>
        </div>
        <div className="vi-metric-strip">
          {metrics.map((metric) => (
            <div key={metric.label} className="vi-metric-col">
              <div className="vi-metric-val">{metric.val}</div>
              <p className="vi-metric-label">{metric.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Section head                                                        */
/* ------------------------------------------------------------------ */

export function InnerSecHead({ eyebrow, title, sub }: { eyebrow: string; title: string; sub: string }) {
  return (
    <div className="vi-sec-head">
      <div>
        <div className="vi-eyebrow"><span className="vi-eyebrow-dot" aria-hidden="true" />{eyebrow}</div>
        <h2 className="vi-h2">{title}</h2>
      </div>
      <p className="vi-sec-sub">{sub}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Interactive walkthrough (Band 2)                                    */
/* ------------------------------------------------------------------ */

export interface WalkTab {
  num: string;
  title: string;
  desc: string;
  photo: string;
  photoAlt: string;
}

export function Walkthrough({ tabs, active, onSelect, bench, ariaLabel }: {
  tabs: WalkTab[];
  active: number;
  onSelect: (index: number) => void;
  bench: ReactNode;
  ariaLabel: string;
}) {
  const current = tabs[active];
  return (
    <div className="vi-walk-grid">
      <div className="vi-walk-tabs" role="tablist" aria-label={ariaLabel}>
        {tabs.map((tab, i) => (
          <button
            key={tab.num}
            type="button"
            className={`vi-walk-tab${i === active ? ' active' : ''}`}
            role="tab"
            aria-selected={i === active}
            onClick={() => onSelect(i)}
          >
            <span className="vi-walk-num">{tab.num}</span>
            <h3 className="vi-walk-title">{tab.title}</h3>
            <p className="vi-walk-desc">{tab.desc}</p>
          </button>
        ))}
      </div>
      <div className="vi-walk-stage">
        <div className="vi-walk-photo-box">
          <img key={current.photo} src={current.photo} alt={current.photoAlt} className="vi-walk-photo" loading="lazy" />
        </div>
        <div className="vi-live-bench">{bench}</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Closing prismatic box (Band 4)                                      */
/* ------------------------------------------------------------------ */

export function ClosingBox({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <div className="vi-closing-box">
      <div>
        <h2 className="vi-closing-h">{title}</h2>
        <p className="vi-closing-sub">{sub}</p>
      </div>
      <div className="vi-btn-row">{children}</div>
    </div>
  );
}
