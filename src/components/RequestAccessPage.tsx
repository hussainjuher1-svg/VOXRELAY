import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useMotionPaused } from './useMotionPaused';
import { detectDirectRaPair, matchRaLanguages, RA_LANGUAGES, type RaLanguage } from './request-access-languages';
import './request-access.css';

/**
 * Request Access page (/contact) — frosted-glass vault ported from the
 * finalized reference design. The global navbar and Ask Luma widget are
 * provided by the app shell and intentionally untouched; no pause-motion
 * button lives here (the page listens to the site-wide motion-pause signal
 * plus prefers-reduced-motion via useMotionPaused).
 *
 * Wiring: POST /api/contact with the same payload shape the previous form
 * used ({ fullName, email, audience, organization, country, languages,
 * message, website }) plus `consent: true`, which the endpoint's schema
 * requires (z.literal(true)) — the previous form omitted it and every
 * submission was rejected with a 400. The reference's five role labels map
 * onto the backend `audience` enum (interpreter | organization) because
 * that is all the endpoint accepts/validates; language pairs serialize to
 * the existing free-text format ("EN ↔ AR, EN ↔ BN").
 */

type RoleOption = {
  label: string;
  sub: string;
  audience: 'interpreter' | 'organization';
  icon: ReactNode;
};

const iconProps = {
  width: 13,
  height: 13,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  'aria-hidden': true,
} as const;

function buildRoles(isAr: boolean): RoleOption[] {
  return [
    {
      label: isAr ? 'مترجم فوري مستقل' : 'Independent interpreter',
      sub: isAr ? 'عمل فردي سريري أو قانوني أو مؤتمرات' : 'Solo clinical, legal, or conference work',
      audience: 'interpreter',
      icon: (
        <svg {...iconProps}>
          <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        </svg>
      ),
    },
    {
      label: isAr ? 'منسق مستشفى / عيادة' : 'Hospital / clinic coordinator',
      sub: isAr ? 'جدولة أقسام ومصطلحات سريرية' : 'Departmental scheduling & clinical glossaries',
      audience: 'organization',
      icon: (
        <svg {...iconProps}>
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <path d="M12 8v8M8 12h8" />
        </svg>
      ),
    },
    {
      label: isAr ? 'وكالة خدمات لغوية' : 'Language services agency',
      sub: isAr ? 'قائمة مترجمين متعددين وضمان جودة' : 'Multi-interpreter roster & QA governance',
      audience: 'organization',
      icon: (
        <svg {...iconProps}>
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        </svg>
      ),
    },
    {
      label: isAr ? 'فريق قانوني / دبلوماسي' : 'Legal / diplomatic team',
      sub: isAr ? 'إحاطات عالية السرية ومحاكم' : 'High-confidentiality briefings & tribunals',
      audience: 'organization',
      icon: (
        <svg {...iconProps}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      ),
    },
    {
      label: isAr ? 'عمليات مؤسسية' : 'Enterprise operations',
      sub: isAr ? 'امتثال عالمي ومساحات عمل متعددة المناطق' : 'Global compliance & multi-region workspaces',
      audience: 'organization',
      icon: (
        <svg {...iconProps}>
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      ),
    },
  ];
}

const GHOST_NAME = ['Nadia Al-Mansouri', 'Dr. Kenji Takahashi', 'Elena Rostova', 'Tariq Al-Hashimi'];
const GHOST_NAME_AR = ['ناديا المنصوري', 'د. كينجي تاكاهاشي', 'إيلينا روستوفا', 'طارق الهاشمي'];
const GHOST_EMAIL = [
  'nadia.mansoor@interpreters.org',
  'k.takahashi@geneva-desk.ch',
  'elena@lexbridge.eu',
  'tariq@crescentclinic.org',
];
const GHOST_NOTES = [
  'Cardiology & oncology clinic schedules, EN ↔ AR glossary prep (no patient identifiers)...',
  'Multi-interpreter legal briefing roster and pre-session terminology packs...',
  'Hospital language desk coordination across 6 clinical departments...',
];
const GHOST_NOTES_AR = [
  'جداول عيادات القلب والأورام وتحضير مصطلحات EN ↔ AR (دون بيانات مرضى)...',
  'قائمة مترجمين لإحاطة قانونية وحزم مصطلحات قبل الجلسة...',
  'تنسيق مكتب لغات المستشفى عبر 6 أقسام سريرية...',
];

/**
 * Animated typewriter ghost placeholder (reference behaviour): types,
 * holds, deletes, cycles. Falls back to static first phrase when motion
 * is paused/reduced; hidden by the parent while focused or filled.
 */
function GhostText({
  phrases,
  speedMs,
  paused,
  hidden,
  multiline = false,
}: {
  phrases: string[];
  speedMs: number;
  paused: boolean;
  hidden: boolean;
  multiline?: boolean;
}) {
  const [text, setText] = useState('');
  const st = useRef({ phraseIdx: 0, charIdx: 0, deleting: false, holdTicks: 0 });

  useEffect(() => {
    if (paused || hidden) return;
    let timer = 0;
    const tick = () => {
      const s = st.current;
      const current = phrases[s.phraseIdx % phrases.length];
      if (!s.deleting) {
        if (s.charIdx < current.length) {
          s.charIdx += 1;
          setText(current.slice(0, s.charIdx));
          timer = window.setTimeout(tick, speedMs);
        } else if (s.holdTicks < 24) {
          s.holdTicks += 1;
          timer = window.setTimeout(tick, 90);
        } else {
          s.deleting = true;
          s.holdTicks = 0;
          timer = window.setTimeout(tick, 45);
        }
      } else if (s.charIdx > 0) {
        s.charIdx -= 1;
        setText(current.slice(0, s.charIdx));
        timer = window.setTimeout(tick, Math.max(20, Math.round(speedMs * 0.45)));
      } else {
        s.deleting = false;
        s.phraseIdx = (s.phraseIdx + 1) % phrases.length;
        setText('');
        timer = window.setTimeout(tick, 340);
      }
    };
    timer = window.setTimeout(tick, 400);
    return () => window.clearTimeout(timer);
  }, [phrases, speedMs, paused, hidden]);

  if (paused) {
    return (
      <span className={`ra-ghost${multiline ? ' ra-multiline' : ''}${hidden ? ' ra-hidden' : ''}`} aria-hidden="true">
        {phrases[0]}
      </span>
    );
  }
  return (
    <span className={`ra-ghost${multiline ? ' ra-multiline' : ''}${hidden ? ' ra-hidden' : ''}`} aria-hidden="true">
      {text}
      <span className="ra-ghost-caret" />
    </span>
  );
}

type Ticket = {
  ref: string;
  name: string;
  email: string;
  role: string;
  pairs: string;
};

export function RequestAccessPage({
  isAr,
  initialAudience,
}: {
  isAr: boolean;
  initialAudience: 'interpreter' | 'organization';
}) {
  const { paused } = useMotionPaused();
  const roles = buildRoles(isAr);

  const [step, setStep] = useState<1 | 2>(1);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [roleIdx, setRoleIdx] = useState(() => (initialAudience === 'organization' ? 1 : 0));
  const [organization, setOrganization] = useState('');
  const [country, setCountry] = useState('');
  const [notes, setNotes] = useState('');
  const [website, setWebsite] = useState('');

  const [pairs, setPairs] = useState<string[]>(['EN ↔ AR']);
  const [pending, setPending] = useState<RaLanguage | null>(null);
  const [langQuery, setLangQuery] = useState('');
  const [focusIdx, setFocusIdx] = useState(0);

  const [openPop, setOpenPop] = useState<'role' | 'lang' | null>(null);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [errName, setErrName] = useState(false);
  const [errEmail, setErrEmail] = useState(false);
  const [errNotes, setErrNotes] = useState(false);
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticket, setTicket] = useState<Ticket | null>(null);

  const langInputRef = useRef<HTMLInputElement>(null);
  const roleTriggerRef = useRef<HTMLButtonElement>(null);
  const langPopRef = useRef<HTMLDivElement>(null);
  const ticketBtnRef = useRef<HTMLButtonElement>(null);

  const role = roles[roleIdx] ?? roles[0];
  const pairsLabel = pairs.length ? pairs.join(', ') : isAr ? 'غير محدد' : 'Not specified';

  const closePops = useCallback(() => setOpenPop(null), [setOpenPop]);

  useEffect(() => {
    if (!ticket) return;
    ticketBtnRef.current?.focus();
  }, [ticket]);

  // Outside-click + Escape dismissal for popovers and ticket.
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('[data-ra-role-widget]') && !t.closest('[data-ra-lang-widget]')) closePops();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (ticket) {
        setTicket(null);
        return;
      }
      if (openPop === 'role') {
        closePops();
        roleTriggerRef.current?.focus();
      } else if (openPop === 'lang') {
        closePops();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [openPop, ticket, closePops]);

  const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

  const goStep = (next: 1 | 2) => {
    closePops();
    setStep(next);
  };

  const advanceStep = () => {
    const okName = fullName.trim().length > 0;
    const okEmail = isEmail(email.trim());
    setErrName(!okName);
    setErrEmail(!okEmail);
    if (okName && okEmail) goStep(2);
  };

  const commitPair = (pairStr: string) => {
    setPairs((prev) => (prev.includes(pairStr) ? prev : [...prev, pairStr]));
    setPending(null);
    setLangQuery('');
    setFocusIdx(0);
  };

  const pickLanguage = (code: string) => {
    const lang = RA_LANGUAGES.find((l) => l.code === code);
    if (!lang) return;
    if (!pending) {
      setPending(lang);
      setLangQuery('');
      setFocusIdx(0);
      langInputRef.current?.focus();
    } else if (pending.code === lang.code) {
      return;
    } else {
      commitPair(`${pending.code} ↔ ${lang.code}`);
    }
  };

  const directPair = !pending ? detectDirectRaPair(langQuery) : null;
  const langMatches = matchRaLanguages(langQuery);
  const langItemCount = (directPair ? 1 : 0) + langMatches.length;

  const onLangKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !langQuery) {
      if (pending) {
        setPending(null);
        setFocusIdx(0);
      } else {
        setPairs((prev) => prev.slice(0, -1));
      }
      return;
    }
    if (e.key === 'Escape') {
      closePops();
      langInputRef.current?.blur();
      return;
    }
    if (langItemCount === 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const delta = e.key === 'ArrowDown' ? 1 : -1;
      setFocusIdx((prev) => (prev + delta + langItemCount) % langItemCount);
      window.requestAnimationFrame(() => {
        const items = langPopRef.current?.querySelectorAll('.ra-lang-item');
        const next = (focusIdx + delta + langItemCount) % langItemCount;
        const el = items?.[next];
        el?.scrollIntoView?.({ block: 'nearest' });
      });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const idx = Math.min(focusIdx, langItemCount - 1);
      if (directPair && idx === 0) {
        commitPair(`${directPair.a.code} ↔ ${directPair.b.code}`);
      } else {
        const lang = langMatches[directPair ? idx - 1 : idx];
        if (lang) pickLanguage(lang.code);
      }
    }
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (step === 1) {
      advanceStep();
      return;
    }
    const okName = fullName.trim().length > 0;
    const okEmail = isEmail(email.trim());
    const okNotes = notes.trim().length > 0;
    setErrName(!okName);
    setErrEmail(!okEmail);
    setErrNotes(!okNotes);
    if (!okName || !okEmail) {
      setStep(1);
      return;
    }
    if (!okNotes) return;

    setServerError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          audience: role.audience,
          organization: organization.trim(),
          country: country.trim(),
          languages: pairs.join(', '),
          message: notes.trim(),
          website,
          consent: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerError(
          (data as { error?: string })?.error ||
            (isAr ? 'تحقق من البيانات المدخلة.' : 'Please check your submission.'),
        );
        return;
      }
      setTicket({
        ref: (data as { id?: string })?.id || 'queued',
        name: fullName.trim(),
        email: email.trim(),
        role: role.label,
        pairs: pairsLabel,
      });
    } catch {
      setServerError(isAr ? 'تعذر إرسال الطلب حالياً.' : 'Unable to submit request right now.');
    } finally {
      setSubmitting(false);
    }
  }

  const langPlaceholder = pending
    ? isAr
      ? 'اختر لغة الهدف...'
      : 'Pick target language...'
    : pairs.length
      ? isAr
        ? 'أضف زوجاً آخر...'
        : 'Add another pair...'
      : isAr
        ? 'اكتب اسماً أو رمزاً، مثال: EN AR...'
        : 'Type e.g. English, Arabic, Bengali, EN AR...';

  return (
    <div className="ra-root" data-ra-paused={paused || undefined} dir={isAr ? 'rtl' : 'ltr'}>
      <div className={`ra-cinema${step === 2 ? ' ra-illuminated' : ''}`} aria-hidden="true">
        <img
          src="/images/request-access/interpretation-booth.webp"
          alt=""
          loading="eager"
          decoding="sync"
          width={1344}
          height={756}
          fetchPriority="high"
        />
      </div>

      <main className="ra-frame">
        <div className="ra-head">
          <h1 className="ra-title">
            {isAr ? (
              <>
                اطلب <span className="warm">الوصول</span> إلى VoxRelay.
              </>
            ) : (
              <>
                Request <span className="warm">access</span> to VoxRelay.
              </>
            )}
          </h1>
          <p className="ra-sub">
            {isAr
              ? 'يراجع فريقنا الطلبات ويصدر رابط دعوة لمرة واحدة مع تأكيد بريدي مباشر.'
              : 'Every request enters our review queue. Approved operators receive a single-use invite link.'}
          </p>
        </div>

        <form
          className={`ra-vault${step === 2 ? ' ra-expanded' : ''}`}
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="ra-card-body">
            <h2 className="ra-vault-title">
              {isAr ? 'أخبرنا عن عملك.' : 'A little about your work.'}
            </h2>
            <p className="ra-vault-sub">
              {isAr
                ? 'يرجى عدم إدراج بيانات المرضى. الحقول المحددة بعلامة * مطلوبة.'
                : 'Leave out patient identifiers. Fields marked * are required.'}
            </p>

            {serverError && (
              <div className="ra-banner" role="alert">
                {serverError}
              </div>
            )}

            <div className="ra-tab-bar" role="tablist" aria-label={isAr ? 'خطوات الطلب' : 'Request steps'}>
              <button
                type="button"
                role="tab"
                aria-selected={step === 1}
                className={`ra-tab-btn${step === 1 ? ' ra-active' : ''}`}
                onClick={() => goStep(1)}
              >
                {isAr ? '01 الهوية' : '01 Identity'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={step === 2}
                className={`ra-tab-btn${step === 2 ? ' ra-active' : ''}`}
                onClick={() => goStep(2)}
              >
                {isAr ? '02 سير العمل' : '02 Workflow'}
              </button>
            </div>

            {/* Step 1: Identity, role popover, language pair builder */}
            <div className={`ra-step-pane${step === 1 ? ' ra-active' : ''}`} role="tabpanel">
              <div className="ra-grid-2">
                <div className={`ra-f-group${errName ? ' ra-has-error' : ''}`}>
                  <label className="ra-f-label" htmlFor="ra-name">
                    <span>
                      {isAr ? 'الاسم الكامل' : 'Full name'} <span className="ra-req">*</span>
                    </span>
                  </label>
                  <div className="ra-input-wrap">
                    <input
                      id="ra-name"
                      className="ra-g-input"
                      type="text"
                      autoComplete="name"
                      required
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        setErrName(false);
                      }}
                      onFocus={() => setFocusedField('name')}
                      onBlur={() => setFocusedField(null)}
                    />
                    <GhostText
                      key={isAr ? 'ar' : 'en'}
                      phrases={isAr ? GHOST_NAME_AR : GHOST_NAME}
                      speedMs={58}
                      paused={paused}
                      hidden={focusedField === 'name' || fullName.length > 0}
                    />
                  </div>
                  <span className="ra-f-err">{isAr ? 'أدخل اسمك الكامل.' : 'Enter your full name.'}</span>
                </div>

                <div className={`ra-f-group${errEmail ? ' ra-has-error' : ''}`}>
                  <label className="ra-f-label" htmlFor="ra-email">
                    <span>
                      {isAr ? 'البريد الإلكتروني للعمل' : 'Work email'} <span className="ra-req">*</span>
                    </span>
                  </label>
                  <div className="ra-input-wrap">
                    <input
                      id="ra-email"
                      className="ra-g-input"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setErrEmail(false);
                      }}
                      onFocus={() => setFocusedField('email')}
                      onBlur={() => setFocusedField(null)}
                    />
                    <GhostText
                      key={isAr ? 'ar' : 'en'}
                      phrases={GHOST_EMAIL}
                      speedMs={50}
                      paused={paused}
                      hidden={focusedField === 'email' || email.length > 0}
                    />
                  </div>
                  <span className="ra-f-err">
                    {isAr ? 'أدخل بريداً إلكترونياً صحيحاً للعمل.' : 'Enter a valid work email.'}
                  </span>
                </div>
              </div>

              <div className="ra-f-group" data-ra-role-widget>
                <span className="ra-f-label" id="ra-role-label">
                  <span>{isAr ? 'الدور' : 'Role'}</span>
                </span>
                <button
                  type="button"
                  ref={roleTriggerRef}
                  className={`ra-g-control ra-role-trigger${openPop === 'role' ? ' ra-open' : ''}`}
                  aria-haspopup="listbox"
                  aria-expanded={openPop === 'role'}
                  aria-controls="ra-role-pop"
                  aria-label={`${isAr ? 'الدور' : 'Role'}: ${role.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenPop((prev) => (prev === 'role' ? null : 'role'));
                  }}
                >
                  <span className="ra-role-trigger-left">
                    <span className="ra-role-icon" aria-hidden="true">
                      {role.icon}
                    </span>
                    <span className="ra-role-trigger-title">{role.label}</span>
                  </span>
                  <svg
                    className="ra-role-chevron"
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
                <div
                  className={`ra-glass-pop${openPop === 'role' ? ' ra-open' : ''}`}
                  id="ra-role-pop"
                  role="listbox"
                  aria-labelledby="ra-role-label"
                >
                  {roles.map((r, i) => {
                    const sel = i === roleIdx;
                    return (
                      <button
                        key={r.label}
                        type="button"
                        className={`ra-role-opt${sel ? ' ra-selected' : ''}`}
                        role="option"
                        aria-selected={sel}
                        onClick={() => {
                          setRoleIdx(i);
                          closePops();
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span className="ra-role-icon" aria-hidden="true">
                            {r.icon}
                          </span>
                          <span className="ra-role-opt-text">
                            <strong>{r.label}</strong>
                            <span>{r.sub}</span>
                          </span>
                        </span>
                        <svg
                          className="ra-role-check"
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          aria-hidden="true"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="ra-f-group" data-ra-lang-widget>
                <label className="ra-f-label" htmlFor="ra-lang-input">
                  <span>{isAr ? 'أزواج اللغات' : 'Language pairs'}</span>
                  <span className="ra-opt">
                    {isAr ? '105+ لغة · اكتب الاسم أو رمز ISO' : '105+ languages · type name or ISO code'}
                  </span>
                </label>
                {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- click only focuses the real input inside; keyboard users tab straight to it */}
                <div
                  className={`ra-g-control ra-lang-box${openPop === 'lang' ? ' ra-open' : ''}`}
                  onClick={() => langInputRef.current?.focus()}
                >
                  {pairs.map((pair, idx) => (
                    <span className="ra-lang-chip" key={`${pair}-${idx}`}>
                      <span>{pair}</span>
                      <button
                        type="button"
                        aria-label={`${isAr ? 'إزالة' : 'Remove'} ${pair}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPairs((prev) => prev.filter((_, i) => i !== idx));
                        }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  {pending && <span className="ra-lang-pending">{pending.code} ↔ …</span>}
                  <input
                    ref={langInputRef}
                    id="ra-lang-input"
                    className="ra-lang-input"
                    type="text"
                    placeholder={langPlaceholder}
                    autoComplete="off"
                    value={langQuery}
                    onChange={(e) => {
                      setLangQuery(e.target.value);
                      setFocusIdx(0);
                      setOpenPop('lang');
                    }}
                    onFocus={() => setOpenPop('lang')}
                    onKeyDown={onLangKeyDown}
                  />
                </div>
                <div
                  ref={langPopRef}
                  className={`ra-glass-pop${openPop === 'lang' ? ' ra-open' : ''}`}
                  id="ra-lang-pop"
                >
                  <div className="ra-lang-pop-head">
                    <span>
                      {pending ? (
                        isAr ? (
                          <>
                            اختر لغة الهدف لـ <strong>{`${pending.name} (${pending.code})`}</strong>
                          </>
                        ) : (
                          <>
                            Select target for <strong>{`${pending.name} (${pending.code})`}</strong>
                          </>
                        )
                      ) : isAr ? (
                        'اختر لغة المصدر أو اكتب رمزَين (مثال: EN BN)'
                      ) : (
                        'Select source language or type two codes (e.g. EN BN)'
                      )}
                    </span>
                    <span>{RA_LANGUAGES.length} {isAr ? 'لغة' : 'languages'}</span>
                  </div>
                  <div className="ra-lang-list">
                    {directPair && (
                      <button
                        type="button"
                        className={`ra-lang-item${focusIdx === 0 ? ' ra-active' : ''}`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          commitPair(`${directPair.a.code} ↔ ${directPair.b.code}`);
                        }}
                        onMouseEnter={() => setFocusIdx(0)}
                      >
                        <span>
                          <span className="ra-lang-item-name">
                            {isAr ? 'أضف زوجاً: ' : 'Add pair: '}
                            {directPair.a.name} ↔ {directPair.b.name}
                          </span>
                        </span>
                        <span className="ra-lang-item-code">
                          {directPair.a.code} ↔ {directPair.b.code}
                        </span>
                      </button>
                    )}
                    {langMatches.length === 0 && !directPair ? (
                      <div style={{ padding: 12, fontSize: 12.5, color: 'rgba(250,248,243,0.5)' }}>
                        {isAr ? 'لا توجد لغة مطابقة.' : 'No matching language found.'}
                      </div>
                    ) : (
                      langMatches.map((l, i) => {
                        const itemIdx = directPair ? i + 1 : i;
                        return (
                          <button
                            key={l.code}
                            type="button"
                            className={`ra-lang-item${focusIdx === itemIdx ? ' ra-active' : ''}`}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              pickLanguage(l.code);
                            }}
                            onMouseEnter={() => setFocusIdx(itemIdx)}
                          >
                            <span>
                              <span className="ra-lang-item-name">{l.name}</span>
                              <span className="ra-lang-item-native">{l.native}</span>
                            </span>
                            <span className="ra-lang-item-code">{l.code}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <button type="button" className="ra-btn-primary" style={{ marginTop: 4 }} onClick={advanceStep}>
                {isAr ? 'متابعة إلى سير العمل ←' : 'Continue to workflow →'}
              </button>
            </div>

            {/* Step 2: Organization, region, workflow notes */}
            <div className={`ra-step-pane${step === 2 ? ' ra-active' : ''}`} role="tabpanel">
              <div className="ra-grid-2">
                <div className="ra-f-group">
                  <label className="ra-f-label" htmlFor="ra-org">
                    <span>{isAr ? 'المؤسسة' : 'Organization'}</span>
                    <span className="ra-opt">{isAr ? 'اختياري' : 'Optional'}</span>
                  </label>
                  <input
                    id="ra-org"
                    className="ra-g-input"
                    type="text"
                    autoComplete="organization"
                    placeholder={isAr ? 'مستشفى أو محكمة أو وكالة' : 'Hospital, court, or agency'}
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                  />
                </div>

                <div className="ra-f-group">
                  <label className="ra-f-label" htmlFor="ra-region">
                    <span>{isAr ? 'البلد / المنطقة' : 'Country / region'}</span>
                  </label>
                  <input
                    id="ra-region"
                    className="ra-g-input"
                    type="text"
                    autoComplete="country-name"
                    placeholder={isAr ? 'مثال: الولايات المتحدة، الأردن، المملكة المتحدة' : 'e.g. United States, Jordan, UK'}
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  />
                </div>
              </div>

              <div className={`ra-f-group${errNotes ? ' ra-has-error' : ''}`}>
                <label className="ra-f-label" htmlFor="ra-notes">
                  <span>
                    {isAr ? 'نبذة عن احتياج العمل' : 'Workflow notes'} <span className="ra-req">*</span>
                  </span>
                </label>
                <div className="ra-input-wrap">
                  <textarea
                    id="ra-notes"
                    className="ra-g-textarea"
                    required
                    value={notes}
                    onChange={(e) => {
                      setNotes(e.target.value);
                      setErrNotes(false);
                    }}
                    onFocus={() => setFocusedField('notes')}
                    onBlur={() => setFocusedField(null)}
                  />
                  <GhostText
                    key={isAr ? 'ar' : 'en'}
                    phrases={isAr ? GHOST_NOTES_AR : GHOST_NOTES}
                    speedMs={34}
                    paused={paused}
                    hidden={focusedField === 'notes' || notes.length > 0}
                    multiline
                  />
                </div>
                <span className="ra-f-err">
                  {isAr ? 'أضف ملاحظات موجزة عن الجدولة أو المصطلحات.' : 'Add brief scheduling or glossary notes.'}
                </span>
              </div>

              {/* Honeypot: bots fill this; humans never see it. */}
              <div className="ra-hp" aria-hidden="true">
                <label htmlFor="ra-website">Website</label>
                <input
                  id="ra-website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div className="ra-btn-row">
                <button type="button" className="ra-btn-ghost" onClick={() => goStep(1)}>
                  {isAr ? 'رجوع' : 'Back'}
                </button>
                <button type="submit" className="ra-btn-primary" disabled={submitting} aria-busy={submitting}>
                  {submitting
                    ? isAr
                      ? 'جارٍ الإرسال…'
                      : 'Submitting…'
                    : isAr
                      ? 'إرسال طلب الوصول ←'
                      : 'Submit access request →'}
                </button>
              </div>
            </div>
          </div>
        </form>
      </main>

      {/* Confirmation queue ticket */}
      <div
        className={`ra-ticket-modal${ticket ? ' ra-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ra-ticket-heading"
        aria-hidden={!ticket}
      >
        {ticket && (
          <div className="ra-ticket-box">
            <div className="ra-ticket-pill">
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                aria-hidden="true"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
              {isAr ? 'أُدخل في قائمة المراجعة' : 'Entered review queue'}
            </div>
            <h3 id="ra-ticket-heading">
              {isAr ? 'طلبك قيد المراجعة الآن.' : 'Your dossier is in review.'}
            </h3>
            <p>
              {isAr
                ? 'يتلقى المقبولون رابط دعوة لمرة واحدة وتأكيداً بالبريد الإلكتروني مباشرة.'
                : 'Approved operators receive a single-use invite link and confirmation notice directly by email.'}
            </p>
            <div className="ra-ticket-list">
              <div className="ra-ticket-row">
                <span>{isAr ? 'المرجع' : 'Reference'}</span>
                <span>{ticket.ref}</span>
              </div>
              <div className="ra-ticket-row">
                <span>{isAr ? 'المتقدم' : 'Applicant'}</span>
                <span>{ticket.name}</span>
              </div>
              <div className="ra-ticket-row">
                <span>{isAr ? 'البريد الإلكتروني للعمل' : 'Work email'}</span>
                <span>{ticket.email}</span>
              </div>
              <div className="ra-ticket-row">
                <span>{isAr ? 'الدور' : 'Role'}</span>
                <span>{ticket.role}</span>
              </div>
              <div className="ra-ticket-row">
                <span>{isAr ? 'أزواج اللغات' : 'Language pairs'}</span>
                <span>{ticket.pairs}</span>
              </div>
            </div>
            <button
              type="button"
              ref={ticketBtnRef}
              className="ra-btn-primary"
              onClick={() => setTicket(null)}
            >
              {isAr ? 'عودة إلى الصفحة' : 'Return to page'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
