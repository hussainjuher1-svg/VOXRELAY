import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import privacyTypography from './PrivacyTypography.module.css';
import { useLocale } from '../context/hooks';
import landingRedesignHtml from './landing-redesign-body.html?raw';
import landingWorkspaceSectionsHtml from './landing-workspace-sections.html?raw';
import './LandingEditorial.css';
import {
  ChapterFollowupIllustration,
  ChapterPrepareIllustration,
  ChapterSessionIllustration,
  InterpretersIllustration,
  NotFoundIllustration,
  OrganizationsIllustration,
  PrivacyVaultIllustration,
} from '../components/EditorialIllustrations';
import { Button } from '../components/ui/Button';
import { Field, Input, Textarea } from '../components/ui/Field';
import { Badge, Skeleton } from '../components/ui/Primitives';
import { Select } from '../components/ui/Select';

const landingFaqAnchor = '<section id="faq"';
const landingFaqAnchorIndex = landingRedesignHtml.indexOf(landingFaqAnchor);
const landingFaqHeadingEndIndex = landingRedesignHtml.indexOf('</h2>', landingFaqAnchorIndex);
if (
  landingFaqAnchorIndex === -1
  || landingRedesignHtml.indexOf(landingFaqAnchor, landingFaqAnchorIndex + landingFaqAnchor.length) !== -1
  || landingFaqHeadingEndIndex === -1
) {
  throw new Error('Expected exactly one landing FAQ heading.');
}

const landingFaqIllustration = `
  <figure class="faq-illustration">
    <img
      src="/images/interpreter-notetaking-photo.png"
      alt="Interpreter writing session notes beside a laptop."
      width="690"
      height="730"
      loading="lazy"
    >
    <figcaption>Preparation happens before the first word.</figcaption>
  </figure>
`;
const landingWithFaqIllustration = [
  landingRedesignHtml.slice(0, landingFaqHeadingEndIndex + '</h2>'.length),
  landingFaqIllustration,
  landingRedesignHtml.slice(landingFaqHeadingEndIndex + '</h2>'.length),
].join('');
const outdatedCookiesHref = 'href="/privacy#cookies"';
const outdatedCookiesHrefIndex = landingWithFaqIllustration.indexOf(outdatedCookiesHref);
if (
  outdatedCookiesHrefIndex === -1
  || landingWithFaqIllustration.indexOf(outdatedCookiesHref, outdatedCookiesHrefIndex + outdatedCookiesHref.length) !== -1
) {
  throw new Error('Expected exactly one outdated footer cookies link.');
}

const landingWithWorkingFooterLinks = landingWithFaqIllustration.replace(outdatedCookiesHref, 'href="/privacy#cookies-sessions"');
const landingHeroAnchor = '<section style="background:#17231c;padding:0">';
const landingHeroAnchorIndex = landingWithWorkingFooterLinks.indexOf(landingHeroAnchor);
if (landingHeroAnchorIndex === -1 || landingWithWorkingFooterLinks.indexOf(landingHeroAnchor, landingHeroAnchorIndex + 1) !== -1) {
  throw new Error('Expected exactly one landing hero section anchor.');
}
const landingPageHtml = [
  landingWithWorkingFooterLinks.slice(0, landingHeroAnchorIndex),
  landingWorkspaceSectionsHtml,
  landingWithWorkingFooterLinks.slice(landingHeroAnchorIndex),
].join('');




export function HomePage() {
  return <LandingRedesign />;
}

function LandingRedesign() {
  useEffect(() => {
    const root = document.querySelector('.vox-landing-redesign');
    if (!root) return;

    // Multilingual rotating word in hero headline (demo behavior, preserved).
    const rotateWord = root.querySelector<HTMLElement>('[data-vx-rotate-word]');
    const reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let rotateTimer: number | undefined;
    let rotateTransitionTimer: number | undefined;
    if (rotateWord) {
      const words = [
        { text: 'languages', lang: 'en', dir: 'ltr' },
        { text: 'زبانوں', lang: 'ur', dir: 'rtl' },
        { text: 'idiomas', lang: 'es', dir: 'ltr' },
        { text: 'اللغات', lang: 'ar', dir: 'rtl' },
        { text: 'भाषाओं', lang: 'hi', dir: 'ltr' },
      ];
      let idx = 0;
      const setWord = (item: { text: string; lang: string; dir: string }) => {
        rotateWord.textContent = item.text;
        rotateWord.setAttribute('lang', item.lang);
        rotateWord.setAttribute('dir', item.dir);
      };
      const stopRotate = () => {
        if (rotateTimer) window.clearTimeout(rotateTimer);
        if (rotateTransitionTimer) window.clearTimeout(rotateTransitionTimer);
        rotateWord.classList.remove('is-changing');
      };
      const scheduleRotate = () => {
        if ((reduceMotion && reduceMotion.matches) || document.hidden) return;
        rotateTimer = window.setTimeout(() => {
          rotateWord.classList.add('is-changing');
          rotateTransitionTimer = window.setTimeout(() => {
            idx = (idx + 1) % words.length;
            setWord(words[idx]);
            rotateWord.classList.remove('is-changing');
            scheduleRotate();
          }, 320);
        }, 2700);
      };
      const restartRotate = () => {
        stopRotate();
        if (reduceMotion && reduceMotion.matches) {
          idx = 0;
          setWord(words[0]);
        }
        scheduleRotate();
      };
      const onMotionChange = () => restartRotate();
      const onVisibility = () => restartRotate();
      reduceMotion?.addEventListener('change', onMotionChange);
      document.addEventListener('visibilitychange', onVisibility);
      restartRotate();
      // store cleanup refs on element dataset isn't needed; we'll clean up below
      (rotateWord as any).__cleanupRotate = () => {
        stopRotate();
        reduceMotion?.removeEventListener('change', onMotionChange);
        document.removeEventListener('visibilitychange', onVisibility);
      };
    }

    // Mobile nav menu toggle
    const menuBtn = root.querySelector<HTMLElement>('[data-vx-menu-toggle]');
    const navLinks = root.querySelector<HTMLElement>('[data-vx-nav-links]');
    const menuCleanups: Array<() => void> = [];
    if (menuBtn && navLinks) {
      const setOpen = (open: boolean) => {
        menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        navLinks.setAttribute('data-open', open ? 'true' : 'false');
        menuBtn.textContent = open ? 'Close' : 'Menu';
      };
      setOpen(false);
      const onToggle = () => {
        const open = menuBtn.getAttribute('aria-expanded') === 'true';
        setOpen(!open);
      };
      menuBtn.addEventListener('click', onToggle);
      menuCleanups.push(() => menuBtn.removeEventListener('click', onToggle));

      // Close menu when a nav link is clicked (for in-page anchors / navigation)
      navLinks.querySelectorAll('a').forEach((a) => {
        const onClick = () => { if (window.matchMedia('(max-width: 980px)').matches) setOpen(false); };
        a.addEventListener('click', onClick);
        menuCleanups.push(() => a.removeEventListener('click', onClick));
      });
    }

    // Context tabs (Medical / Legal / Executive) - matches reference markup
    const pillCleanups: Array<() => void> = [];
    const sections = Array.from(root.querySelectorAll<HTMLElement>('.interpreter-section, .workspace-preview'));
    sections.forEach((section) => {
      const tabs = Array.from(section.querySelectorAll<HTMLElement>('[role="tab"]'));
      const activate = (nextTab: HTMLElement, moveFocus = false) => {
        tabs.forEach((tab) => {
          const selected = tab === nextTab;
          tab.setAttribute('aria-selected', String(selected));
          tab.tabIndex = selected ? 0 : -1;
          const panelId = tab.getAttribute('aria-controls');
          if (panelId) {
            const panel = section.querySelector<HTMLElement>('#' + panelId);
            if (panel) panel.hidden = !selected;
          }
        });
        if (moveFocus) nextTab.focus();
      };
      tabs.forEach((tab, index) => {
        const onClick = () => activate(tab);
        const onKeyDown = (event: KeyboardEvent) => {
          let nextIndex: number | undefined;
          if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
          else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
          else if (event.key === 'Home') nextIndex = 0;
          else if (event.key === 'End') nextIndex = tabs.length - 1;
          else return;
          event.preventDefault();
          const nextTab = tabs[nextIndex];
          if (nextTab) activate(nextTab, true);
        };
        tab.addEventListener('click', onClick);
        tab.addEventListener('keydown', onKeyDown);
        pillCleanups.push(() => {
          tab.removeEventListener('click', onClick);
          tab.removeEventListener('keydown', onKeyDown);
        });
      });
    });

    const cleanups: Array<() => void> = [];
    const glossaryForm = root.querySelector<HTMLFormElement>('[data-glossary-preview-form]');
    const glossaryInput = glossaryForm?.querySelector<HTMLInputElement>('input[name="term"]');
    const glossaryList = root.querySelector<HTMLElement>('.workspace-preview__term-list');
    const glossaryCount = root.querySelector<HTMLElement>('#workspace-panel-terminology .workspace-preview__sample-heading span:last-child');
    const glossaryStatus = root.querySelector<HTMLElement>('[data-glossary-preview-status]');
    if (glossaryForm && glossaryInput && glossaryList && glossaryCount && glossaryStatus) {
      const onGlossarySubmit = (event: SubmitEvent) => {
        event.preventDefault();
        const term = glossaryInput.value.trim();
        if (!term) return;

        const row = document.createElement('div');
        row.className = 'workspace-preview__term';
        const termLabel = document.createElement('span');
        termLabel.textContent = term;
        const translation = document.createElement('span');
        translation.textContent = 'Your translation';
        row.append(termLabel, translation);
        glossaryList.append(row);
        glossaryCount.textContent = `${glossaryList.children.length} TERMS`;
        glossaryStatus.textContent = `${term} added to this preview. It has not been saved.`;
        glossaryForm.reset();
      };
      glossaryForm.addEventListener('submit', onGlossarySubmit);
      cleanups.push(() => glossaryForm.removeEventListener('submit', onGlossarySubmit));
    }

    const items = Array.from(root.querySelectorAll<HTMLElement>('[data-nav-item]'));

    const panelTransforms = () => {
      const mobile = window.matchMedia('(max-width: 980px)').matches;
      return {
        mobile,
        hidden: mobile ? 'translateY(-6px)' : 'translateX(-50%) translateY(-8px)',
        visible: mobile ? 'translateY(0)' : 'translateX(-50%) translateY(0)',
      };
    };

    const closeAll = (except?: HTMLElement) => {
      const t = panelTransforms();
      items.forEach((item) => {
        if (except && item === except) return;
        const trigger = item.querySelector<HTMLElement>('[data-nav-trigger]');
        const panel = item.querySelector<HTMLElement>('[data-nav-panel]');
        if (trigger) trigger.setAttribute('aria-expanded', 'false');
        if (panel) {
          panel.style.opacity = '0';
          panel.style.transform = t.hidden;
          panel.style.pointerEvents = 'none';
          window.setTimeout(() => {
            if (trigger?.getAttribute('aria-expanded') !== 'true') {
              panel.style.display = 'none';
            }
          }, 220);
        }
      });
    };

    const openItem = (item: HTMLElement) => {
      const t = panelTransforms();
      closeAll(item);
      const trigger = item.querySelector<HTMLElement>('[data-nav-trigger]');
      const panel = item.querySelector<HTMLElement>('[data-nav-panel]');
      if (trigger) trigger.setAttribute('aria-expanded', 'true');
      if (panel) {
        panel.style.display = 'block';
        panel.style.opacity = '0';
        panel.style.pointerEvents = 'none';
        panel.style.transform = t.hidden;
        requestAnimationFrame(() => {
          panel.style.opacity = '1';
          panel.style.pointerEvents = 'auto';
          panel.style.transform = t.visible;
        });
      }
    };

    const toggleItem = (item: HTMLElement) => {
      const trigger = item.querySelector<HTMLElement>('[data-nav-trigger]');
      const isOpen = trigger?.getAttribute('aria-expanded') === 'true';
      if (isOpen) closeAll();
      else openItem(item);
    };

    items.forEach((item) => {
      const trigger = item.querySelector<HTMLElement>('[data-nav-trigger]');
      const panel = item.querySelector<HTMLElement>('[data-nav-panel]');
      if (!trigger || !panel) return;
      let closeTimer: number | undefined;

      const cancelClose = () => {
        if (closeTimer) { window.clearTimeout(closeTimer); closeTimer = undefined; }
      };
      const scheduleClose = () => {
        cancelClose();
        closeTimer = window.setTimeout(() => closeAll(), 180);
      };

      const onTriggerClick = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        cancelClose();
        toggleItem(item);
      };
      const onEnter = (e: Event) => {
        const pe = e as PointerEvent;
        if (pe.pointerType === 'touch') return;
        cancelClose();
        openItem(item);
      };
      const onLeave = (e: Event) => {
        const pe = e as PointerEvent;
        if (pe.pointerType === 'touch') return;
        const next = (e as MouseEvent).relatedTarget as Node | null;
        if (next && item.contains(next)) return;
        scheduleClose();
      };
      const onFocusIn = () => { cancelClose(); openItem(item); };
      const onFocusOut = (e: Event) => {
        const next = (e as FocusEvent).relatedTarget as Node | null;
        if (next && item.contains(next)) return;
        scheduleClose();
      };

      trigger.addEventListener('click', onTriggerClick);
      item.addEventListener('pointerenter', onEnter);
      item.addEventListener('pointerleave', onLeave);
      item.addEventListener('focusin', onFocusIn);
      item.addEventListener('focusout', onFocusOut);
      cleanups.push(() => {
        trigger.removeEventListener('click', onTriggerClick);
        item.removeEventListener('pointerenter', onEnter);
        item.removeEventListener('pointerleave', onLeave);
        item.removeEventListener('focusin', onFocusIn);
        item.removeEventListener('focusout', onFocusOut);
      });
    });

    const onDocClick = (e: Event) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (!items.some((item) => item.contains(target))) closeAll();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAll();
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    cleanups.push(() => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    });

    return () => {
      const rw = root.querySelector<HTMLElement>('[data-vx-rotate-word]') as any;
      if (rw && rw.__cleanupRotate) rw.__cleanupRotate();
      menuCleanups.forEach((fn) => fn());
      pillCleanups.forEach((fn) => fn());
      cleanups.forEach((fn) => fn());
    };
  }, []);

  return (
    <div
      className="vox-landing-redesign"
      dangerouslySetInnerHTML={{ __html: landingPageHtml }}
    />
  );
}

export function HowItWorksPage() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  const chapters = [
    {
      num: '01',
      title: isAr ? 'الفصل الأول: التحضير قبل الجلسة' : 'Chapter 01: Prepare before the call',
      lead: isAr
        ? 'استورد جدولك بالتوقيت المحلي والعالمي، تحقق من الميكروفون، وراجع المسرد.'
        : 'Import timing-only .ics blocks, run a local microphone signal check, and review domain terminology before joining.',
      bullets: isAr
        ? ['قراءة DTSTART و DTEND فقط', 'تجاهل عناوين الاجتماعات وأسماء المرضى', 'قائمة تحقق متدرجة للجاهزية']
        : ['Reads DTSTART and DTEND only', 'Discards event titles and attendee names', 'Structured pre-session readiness checklist'],
      illustration: <ChapterPrepareIllustration />,
    },
    {
      num: '02',
      title: isAr ? 'الفصل الثاني: التركيز أثناء الجلسة' : 'Chapter 02: Hold the session',
      lead: isAr
        ? 'شاشة تركيز داكنة تعرض المؤقت والمصطلحات المرتبطة بالجلسة فقط — دون أي تسجيل.'
        : 'Use a low-glare dark focus surface showing session timing and linked glossary terms—zero transcription, zero audio capture.',
      bullets: isAr
        ? ['واجهة منخفضة السطوع مريحة للعين', 'وصول سريع للمسرد عبر Cmd+K', 'حماية T3: العمل البشري الحصري']
        : ['Low-glare dark session view', 'Instant Cmd+K glossary lookup', 'Strict T3 human-only runtime seal'],
      illustration: <ChapterSessionIllustration />,
    },
    {
      num: '03',
      title: isAr ? 'الفصل الثالث: المتابعة والفوترة' : 'Chapter 03: Close and log cleanly',
      lead: isAr
        ? 'سجل المدة الفعلية والرسوم والملاحظات التشغيلية دون تخزين أي تفاصيل سريرية.'
        : 'Record completed duration, billing totals, and non-clinical operational handoffs without patient identifiers.',
      bullets: isAr
        ? ['حساب المدة والتعرفة بدقة جدولية', 'ربط تذاكر الدعم البشري عند الحاجة', 'تصدير بياناتك أو حذفها بالكامل']
        : ['Tabular duration and fee summaries', 'Human support escalation thread', 'Full user-controlled export and deletion'],
      illustration: <ChapterFollowupIllustration />,
    },
  ];

  return (
    <div className="pub-page">
      <section className="page-header-band">
        <div className="pub-container narrow-measure">
          <p className="eyebrow">{isAr ? 'فصول سير العمل' : 'Workflow'}</p>
          <h1 className="page-display">
            {isAr ? 'ثلاث مراحل تحترم تركيز المترجم' : 'Three operational stages around every session'}
          </h1>
          <p className="editorial-prose">
            {isAr
              ? 'صُممت كل مرحلة لتعمل مع أي منصة اتصال مرئية أو هاتفية دون لمس القناة الصوتية.'
              : 'Each stage supports what happens before and after your video or telephone interpreting session without touching the audio stream.'}
          </p>
        </div>
      </section>

      <section className="band-vellum">
        <div className="pub-container chapters-stack">
          {chapters.map((ch) => (
            <article key={ch.num} className="chapter-row">
              <div className="chapter-copy">
                <span className="chapter-num">{ch.num}</span>
                <h2>{ch.title}</h2>
                <p className="editorial-prose">{ch.lead}</p>
                <ul className="editorial-checklist">
                  {ch.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
              <div className="chapter-art">{ch.illustration}</div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function InterpretersPage() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  const exploreItems = isAr
    ? [
        { title: 'فحص الجهاز', description: 'تحقق من الميكروفون ومكبر الصوت محليًا قبل الجلسة.', to: '/login?returnTo=/app/device-check' },
        { title: 'التحضير ومسرد العينة', description: 'راجع المصطلحات وسياق الجلسة قبل البدء.', to: '/login?returnTo=/app/terminology' },
        { title: 'أدلة العمل', description: 'ملاحظات عملية حول التحضير والمصطلحات وحدود المنصة.', to: '/how-it-works' },
        { title: 'مساحة عمل المترجم', description: 'اطّلع على المكتب الذي ستستخدمه للمهام والتحضير.', to: '/app' },
        { title: 'مركز الثقة', description: 'كيف يتعامل VoxRelay مع الخصوصية والحدود والذكاء الاصطناعي.', to: '/privacy' },
      ]
    : [
        { title: 'Device check', description: 'Check your microphone and speaker locally before a session.', to: '/login?returnTo=/app/device-check' },
        { title: 'Prep & sample glossary', description: 'Review terms and session context before you go live.', to: '/login?returnTo=/app/terminology' },
        { title: 'Field guides', description: 'Practical notes on preparation, terminology, and platform boundaries.', to: '/how-it-works' },
        { title: 'Your interpreting workspace', description: 'See the desk you’ll use for assignments and preparation.', to: '/app' },
        { title: 'Trust center', description: 'How VoxRelay handles privacy, boundaries, and AI.', to: '/privacy' },
      ];

  return (
    <div className="pub-page">
      <section className="page-header-band">
        <div className="pub-container hero-split-enterprise">
          <div>
            <p className="eyebrow">{isAr ? 'للمترجمين' : 'For interpreters'}</p>
            <h1 className="page-display">
              {isAr ? 'مكتب منضبط لممارسة مستقلة' : 'A disciplined desk for independent practice'}
            </h1>
            <p className="editorial-prose">
              {isAr
                ? 'احتفظ بأزواج اللغات، وفحوص الجاهزية، ومسارد CSV ثنائية اللغة، وسجلات الفوترة في مساحة عمل واحدة واضحة.'
                : 'Keep language pairs, readiness checks, bilingual CSV glossaries, and billing records organized in one predictable workspace.'}
            </p>
            <div className="hero-cta-row">
              <Link to="/contact" className="cta-primary-pill">
                {isAr ? 'طلب حساب مترجم' : 'Request interpreter access'}
              </Link>
            </div>
          </div>
          <div className="hero-illustration-wrap">
            <InterpretersIllustration />
          </div>
        </div>
      </section>

      <section className="band-vellum">
        <div className="pub-container split-editorial-rows">
          <div className="split-editorial-lead">
            <p className="eyebrow">{isAr ? 'مصمم للعمل اليومي' : 'Built for the work'}</p>
            <h2 className="section-display">{isAr ? 'موثوقية يومية' : 'Built for daily reliability'}</h2>
          </div>
          <div className="ruled-statement-list">
            <div className="ruled-statement-row">
              <div>
                <h3>{isAr ? 'استيراد تقويم .ics بنقرة' : 'Clean .ics calendar intake'}</h3>
                <p>{isAr ? 'يعالج المنطقة الزمنية ويحسب الدقائق تلقائياً.' : 'Converts timestamps to UTC + your local zone automatically.'}</p>
              </div>
            </div>
            <div className="ruled-statement-row">
              <div>
                <h3>{isAr ? 'فحص الصوت قبل الدخول' : 'Browser microphone verification'}</h3>
                <p>{isAr ? 'يعمل محلياً عبر Web Audio API دون حفظ أي ملف.' : 'Measures real-time microphone RMS locally without recording.'}</p>
              </div>
            </div>
            <div className="ruled-statement-row">
              <div>
                <h3>{isAr ? 'تصدير UTF-16 المتوافق مع Excel' : 'UTF-16 Excel-safe glossary export'}</h3>
                <p>{isAr ? 'تظهر الحروف العربية بدقة تامة عند فتح الملف في Excel.' : 'Preserves Arabic diacritics and right-to-left strings cleanly.'}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="band-paper">
        <div className="pub-container">
          <div className="split-editorial-rows">
            <div className="split-editorial-lead">
              <p className="eyebrow">{isAr ? 'قبل تسجيل الدخول' : 'Before you sign in'}</p>
              <h2 className="section-display">{isAr ? 'استكشف قبل أن تبدأ' : 'Explore before you sign in'}</h2>
              <p className="editorial-prose" style={{ marginTop: 12 }}>
                {isAr
                  ? 'أدوات عامة ومعاينات تساعدك على فهم مساحة العمل قبل إنشاء حساب.'
                  : 'Public tools and previews to understand the workspace before you create an account.'}
              </p>
            </div>
            <div className="explore-tools-list">
              {exploreItems.map((item) => (
                <Link key={item.title} to={item.to} className="explore-tool-row">
                  <span className="explore-tool-name">{item.title}</span>
                  <span className="explore-tool-desc">{item.description}</span>
                  <span className="explore-tool-arrow" aria-hidden="true">↗</span>
                </Link>
              ))}
              <div className="explore-tool-cta">
                <Link to="/login?mode=signup&returnTo=/app" className="cta-primary-pill">
                  {isAr ? 'أنشئ مساحة عملك' : 'Create your workspace'}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function OrganizationsPage() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  return (
    <div className="pub-page">
      <section className="page-header-band">
        <div className="pub-container hero-split-enterprise">
          <div>
            <p className="eyebrow">{isAr ? 'للمؤسسات وفرق التنسيق' : 'For organizations'}</p>
            <h1 className="page-display">
              {isAr ? 'إشراف منضبط يحترم خصوصية المريض' : 'Operational visibility without clinical overreach'}
            </h1>
            <p className="editorial-prose">
              {isAr
                ? 'أدر طلبات الانضمام، الصلاحيات، وسجلات التدقيق الموقّتة مع بقاء الملاحظات الشخصية للمترجم خاصة.'
                : 'Coordinate access approvals, role boundaries, support SLAs, and append-only audit trails while keeping interpreters’ private preparation notes strictly personal.'}
            </p>
            <div className="hero-cta-row">
              <Link to="/contact" className="cta-primary-pill">
                {isAr ? 'طلب وصول للمؤسسة' : 'Request organization access'}
              </Link>
            </div>
          </div>
          <div className="hero-illustration-wrap">
            <OrganizationsIllustration />
          </div>
        </div>
      </section>

      <section className="band-vellum">
        <div className="pub-container index-grid-4">
          <div className="index-cell">
            <span className="index-kicker">{isAr ? 'الصلاحيات' : 'RBAC'}</span>
            <h3>{isAr ? 'أربعة أدوار واضحة' : 'Scoped roles'}</h3>
            <p>{isAr ? 'مترجم، منسق مؤسسة، موظف دعم، ومدير منصة.' : 'Interpreter, org admin, support agent, and platform admin.'}</p>
          </div>
          <div className="index-cell">
            <span className="index-kicker">{isAr ? 'الخصوصية' : 'Isolation'}</span>
            <h3>{isAr ? 'عزل الملاحظات الشخصية' : 'Note isolation'}</h3>
            <p>{isAr ? 'المديرون يرون الحالة والمدة دون الملاحظات الخاصة.' : 'Org admins see scheduling status, never personal prep notes.'}</p>
          </div>
          <div className="index-cell">
            <span className="index-kicker">{isAr ? 'الدعوات' : 'Onboarding'}</span>
            <h3>{isAr ? 'طابور موافقة موثق' : 'Reviewed queue'}</h3>
            <p>{isAr ? 'دعوات لمرة واحدة وتوثيق في صندوق البريد الصادر.' : 'Admin approval queue generating single-use invite links.'}</p>
          </div>
          <div className="index-cell">
            <span className="index-kicker">{isAr ? 'التدقيق' : 'Audit'}</span>
            <h3>{isAr ? 'سجل أحداث قابل للتصدير' : 'Append-only log'}</h3>
            <p>{isAr ? 'تتبع تسجيل الدخول والموافقات والتغييرات الحساسة.' : 'Records approvals, sign-ins, and deletions transparently.'}</p>
          </div>
        </div>
      </section>
    </div>
  );
}

export function PrivacyPage() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  return (
    <div className={`pub-page ${privacyTypography.page}`}>
      <section className="page-header-band">
        <div className="pub-container hero-split-enterprise">
          <div>
            <p className="eyebrow">{isAr ? 'ميثاق الخصوصية' : 'Privacy charter'}</p>
            <h1 className="page-display">
              {isAr ? 'البيانات التي لا نجمعها هي خط الدفاع الأول' : 'What we refuse to store is our primary safeguard'}
            </h1>
            <p className="editorial-prose">
              {isAr
                ? 'صُممت بنية VOXRELAY لتستبعد الصوت المباشر والتفريغ النصي وبيانات المرضى من الأساس.'
                : 'Privacy in interpreting is architectural, not a checkbox. VOXRELAY excludes live speech, transcripts, and patient identities by design.'}
            </p>
          </div>
          <div className="hero-illustration-wrap">
            <PrivacyVaultIllustration />
          </div>
        </div>
      </section>

      <section className="band-vellum">
        <div className="pub-container essay-layout">
          <aside className="essay-toc" aria-label={isAr ? 'فهرس المقال' : 'Essay contents'}>
            <p className="eyebrow">{isAr ? 'المحتويات' : 'Sections'}</p>
            <a href="#zero-capture">{isAr ? '01 · عدم تسجيل الصوت' : '01 · Zero audio capture'}</a>
            <a href="#ics-hygiene">{isAr ? '02 · تقليص بيانات المواعيد' : '02 · Timing-only scheduling'}</a>
            <a href="#pii-redaction">{isAr ? '03 · تنقيح المساعد المعرفي' : '03 · Assistant PII redaction'}</a>
            <a href="#export-delete">{isAr ? '04 · التصدير والحذف' : '04 · Export & erasure'}</a>
            <a href="#cookies-sessions">{isAr ? '05 · ملفات تعريف الارتباط والجلسات' : '05 · Cookies & sessions'}</a>
          </aside>

          <article className="essay-body">
            <section id="zero-capture" className="essay-section">
              <h2>{isAr ? '01 · لا تسجيل صوتي ولا تفريغ نصي' : '01 · Zero audio capture and zero transcription'}</h2>
              <p className="editorial-prose">
                {isAr
                  ? 'يعمل فحص الميكروفون عبر Web Audio API محلياً داخل المتصفح لقراءة مستوى الصوت فقط. لا توجد أي واجهة برمجية لرفع الصوت أو تخزينه أو تحويله إلى نص.'
                  : 'The pre-session device check runs locally inside your browser using Web Audio API RMS metering. No audio buffers are recorded, uploaded, transcribed, or sent to any external speech endpoint.'}
              </p>
              <blockquote className="editorial-pullquote">
                {isAr
                  ? '«أفضل وسيلة لحماية سرية الجلسة الطبية هي ألا يمر صوتها عبر خوادمنا مطلقاً.»'
                  : '“The cleanest safeguard for confidential interpreting is ensuring live session speech never touches our servers.”'}
              </blockquote>
            </section>

            <section id="ics-hygiene" className="essay-section">
              <h2>{isAr ? '02 · تقليص بيانات التقويم' : '02 · Timing-only calendar intake'}</h2>
              <p className="editorial-prose">
                {isAr
                  ? 'عند استيراد ملف .ics، يلتقط المحلل حقلي DTSTART و DTEND لحساب الوقت والمدة بالدقائق فقط، ويتجاهل الحقول الوصفية وأسماء الحضور.'
                  : 'When importing an .ics file, the parser extracts only DTSTART and DTEND to derive UTC/local timing and duration. Event titles, locations, attendee emails, and clinical descriptions are ignored.'}
              </p>
            </section>

            <section id="pii-redaction" className="essay-section">
              <h2>{isAr ? '03 · تنقيح البيانات الشخصية في المساعد' : '03 · PII redaction in the Work Assistant'}</h2>
              <p className="editorial-prose">
                {isAr
                  ? 'يقوم المساعد تلقائياً بتنقيح البريد الإلكتروني وأرقام الهواتف والمعرّفات قبل توليد الإجابة الموثقة، ويرفض أي طلب لترجمة محادثات حية أو تقديم استشارة طبية أو قانونية.'
                  : 'Every question sent to /api/assistant passes a regex redaction filter stripping emails, phone numbers, and government ID patterns before response synthesis, and hard-blocks live translation or clinical/legal advice.'}
              </p>
            </section>

            <section id="export-delete" className="essay-section">
              <h2>{isAr ? '04 · حق التصدير والحذف الكامل' : '04 · Full user export and erasure'}</h2>
              <p className="editorial-prose">
                {isAr
                  ? 'يمكنك تصدير مساردك وجداولك وإغلاق حسابك أو إبطال جلساتك النشطة من صفحة الإعدادات.'
                  : 'Operators can export glossaries and assignment records, inspect active device sessions, sign out everywhere, or remove records cleanly from workspace settings.'}
              </p>
            </section>

            <section id="cookies-sessions" className="essay-section">
              <h2>{isAr ? '05 · ملفات تعريف الارتباط والجلسات' : '05 · Cookies & sessions'}</h2>
              <p className="editorial-prose">
                {isAr
                  ? 'يستخدم VOXRELAY ملفات تعريف ارتباط أساسية للمصادقة فقط عند الحاجة. لا نستخدم ملفات تعريف ارتباط للتحليلات أو الإعلان أو التسويق.'
                  : 'VOXRELAY uses only the cookies needed for authentication and session security. We do not use analytics, advertising, or marketing cookies.'}
              </p>
              <p className="editorial-prose">
                {isAr
                  ? 'ملف جلسة محلي (voxrelay_session) هو ملف HttpOnly يملكه الخادم. عند تفعيل Supabase، قد تُستخدم ملفات تعريف ارتباط مصادقة يديرها المتصفح بواسطة @supabase/ssr؛ وهي ليست HttpOnly لأن عميل المتصفح يحتاج إليها، لكنها تستخدم SameSite=Lax وSecure في الإنتاج ومسار /.'
                  : 'The local workspace session cookie (voxrelay_session) is server-owned and HttpOnly. When Supabase Auth is configured, Supabase browser-managed auth cookies may be used by @supabase/ssr; these are not HttpOnly because the browser client must read/update them, but they are configured with SameSite=Lax, Secure in production, and Path=/.'}
              </p>
              <p className="editorial-prose">
                {isAr
                  ? 'خيار "تذكرني على هذا الجهاز" في تسجيل الدخول يتحكم في استمرار الجلسة: بدون تحديده تكون ملفات المصادقة جلسة متصفح وتنتهي عند إغلاق المتصفح (مع حد خادم أقصى يوم واحد للجلسة المحلية). عند تحديده تستمر الجلسة حتى 30 يوماً كحد أقصى للمتصفح، مع الالتزام بسياسات انتهاء صلاحية Supabase refresh token.'
                  : 'The "Remember me on this device" sign-in option controls persistence: unchecked uses browser-session auth cookies that end when the browser session closes (local server session capped at 1 day). Checked keeps auth persistence for up to 30 days in the browser, while Supabase refresh-token expiry and project security policies remain authoritative.'}
              </p>
              <p className="editorial-prose">
                {isAr
                  ? 'لا تُخزن كلمات المرور أو بيانات المرضى أو الهوية السريرية في ملفات تعريف الارتباط. يمكنك إدارة التفضيلات أو مسح ملفات تعريف الارتباط الاختيارية من الإعدادات > Cookie management، كما يمكنك تسجيل الخروج أو إبطال الجلسات لمسح جلسات المصادقة.'
                  : 'Passwords, patient data, clinical content, and unnecessary identifiers are never stored in cookies. You can manage cookie preferences and clear optional cookies from Settings &gt; Cookie management, and sign out or revoke sessions to clear auth sessions.'}
              </p>
            </section>
          </article>
        </div>
      </section>
    </div>
  );
}

export function FaqPage({ onOpenAssistant }: { onOpenAssistant?: (q?: string) => void }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  const items = isAr
    ? [
        {
          q: 'ماذا يمكنني أن أجهّز في VoxRelay؟',
          a: 'يمكنك تنظيم مواعيد العمل، ومراجعة المسرد الخاص بك، وإجراء فحص محلي للجهاز قبل الجلسة، والاحتفاظ بملاحظات تشغيلية غير سريرية. VoxRelay مساحة تحضير وتنسيق — وليست مكانًا لتخزين سجلات المرضى أو محتوى الجلسات.',
        },
        {
          q: 'هل يوفر VoxRelay وظائف ترجمة أو يستضيف المكالمات؟',
          a: 'لا. VoxRelay لا يوفر سوقًا للوظائف ولا يستضيف مكالمات الترجمة. هو مساحة عمل للمترجم المستقل أو المؤسسة لتنظيم التحضير والتنسيق والدعم التشغيلي.',
        },
        {
          q: 'هل يمكنني استخدامه بمفردي أو مع فريق؟',
          a: 'نعم. يمكن للمترجم المستقل استخدام مساحة عمل شخصية، ويمكن للمؤسسات طلب مساحة للتنسيق والإشراف التشغيلي ضمن حدود واضحة.',
        },
        {
          q: 'هل يستبدل VoxRelay المترجم؟',
          a: 'لا. VoxRelay مبني لدعم عمل المترجم البشري، لا لاستبداله. القرار اللغوي والمهني يبقى للإنسان دائمًا.',
        },
        {
          q: 'هل يسجل VoxRelay محادثاتي؟',
          a: 'لا. VoxRelay لا يسجل محادثات الترجمة. فحص الميكروفون يعمل محليًا على جهازك للتحقق من الإشارة فقط، ولا يرفع صوت الجلسة.',
        },
      ]
    : [
        {
          q: 'What can I prepare in VoxRelay?',
          a: 'You can organize timing-only schedule blocks, review your own glossary, run a local device check before a session, and keep non-clinical operational notes. VoxRelay is a preparation and coordination workspace — not a place for patient records or session content.',
        },
        {
          q: 'Does VoxRelay provide interpreting jobs or host calls?',
          a: 'No. VoxRelay does not provide an interpreting job marketplace and does not host interpreting calls. It is a workspace for independent interpreters and organizations to handle preparation, coordination, and operational support.',
        },
        {
          q: 'Can I use it on my own or with a team?',
          a: 'Yes. An independent interpreter can use a personal workspace, and organizations can request access for coordination and operational oversight within clear boundaries.',
        },
        {
          q: 'Does VoxRelay replace the interpreter?',
          a: 'No. VoxRelay is built to support human interpreting work, not replace it. Language judgment and professional responsibility remain with the interpreter.',
        },
        {
          q: 'Does VoxRelay record my conversations?',
          a: 'No. VoxRelay does not record interpreting conversations. The microphone check runs locally on your device to confirm signal only, and it does not upload session audio.',
        },
      ];

  return (
    <div className="pub-page">
      <section className="page-header-band">
        <div className="pub-container narrow-measure">
          <p className="eyebrow">{isAr ? 'الأسئلة الشائعة' : 'FAQ'}</p>
          <h1 className="page-display" style={{ fontSize: 'clamp(40px, 5vw, 68px)', lineHeight: 0.98, letterSpacing: '-0.02em', marginBottom: 18 }}>
            {isAr ? (
              <>قليل من <em style={{ fontStyle: 'italic' }}>الوضوح</em>.</>
            ) : (
              <>A little <em style={{ fontStyle: 'italic' }}>clarity</em>.</>
            )}
          </h1>
          <p className="editorial-prose" style={{ fontSize: 18, maxWidth: '34ch' }}>
            {isAr ? 'الأساسيات، قبل أن تبدأ.' : 'The essentials, before you get started.'}
          </p>
        </div>
      </section>

      <section className="band-paper" style={{ paddingTop: 24, paddingBottom: 88 }}>
        <div className="pub-container narrow-measure">
          <div className="faq-editorial">
            {items.map((item) => (
              <details key={item.q} className="faq-editorial-row">
                <summary className="faq-editorial-summary">
                  <span className="faq-editorial-question">{item.q}</span>
                </summary>
                <div className="faq-editorial-answer">
                  <p className="editorial-prose" style={{ maxWidth: '62ch' }}>{item.a}</p>
                </div>
              </details>
            ))}
          </div>

          <div style={{ marginTop: 40, paddingTop: 24, borderTop: '1px solid rgba(25,26,22,0.14)', display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
            <Link to="/contact" className="editorial-inline-link">
              {isAr ? 'تواصل معنا' : 'Contact us'}
            </Link>
            {onOpenAssistant && (
              <button
                type="button"
                className="editorial-inline-link"
                onClick={() => onOpenAssistant(isAr ? 'كيف يمكنني البدء؟' : 'How do I get started?')}
              >
                {isAr ? 'اسأل المساعد' : 'Ask the assistant'}
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export function StatusPage() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const [statusData, setStatusData] = useState<{
    ok: boolean;
    storageMode: string;
    directDatabaseAccess: string;
    aiProviderEnabled: boolean;
    checkedAt: string;
  } | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchStatus = useCallback(async () => {
    const t0 = performance.now();
    try {
      const r = await fetch('/api/status', { cache: 'no-store' });
      const d = await r.json();
      setStatusData(d);
      setLatencyMs(Math.max(1, Math.round(performance.now() - t0)));
    } catch {
      setStatusData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void fetchStatus();
    }, 0);
    return () => window.clearTimeout(id);
  }, [fetchStatus]);

  return (
    <div className="pub-page">
      <section className="page-header-band">
        <div className="pub-container narrow-measure">
          <p className="eyebrow">{isAr ? 'حالة النظام الحية' : 'Live diagnostics'}</p>
          <h1 className="page-display">{isAr ? 'حالة المنصة والجاهزية' : 'System status'}</h1>
          <div style={{ marginTop: 14 }}>
            <button
              type="button"
              className="vx-filter-chip is-active"
              onClick={() => {
                setLoading(true);
                void fetchStatus();
              }}
            >
              {isAr ? 'إعادة فحص الآن' : 'Run live re-check'}
              {latencyMs !== null ? ` · ${latencyMs} ms` : ''}
            </button>
          </div>
        </div>
      </section>

      <section className="band-vellum">
        <div className="pub-container narrow-measure">
          {loading ? (
            <div className="status-skeletons">
              <Skeleton height="44px" />
              <Skeleton height="44px" />
              <Skeleton height="44px" />
            </div>
          ) : statusData ? (
            <div className="ruled-ledger status-ledger">
              <div className="ruled-ledger-row">
                <span>{isAr ? 'صحة واجهة البرمجة (/api/health)' : 'API Health (/api/health)'}</span>
                <Badge tone={statusData.ok ? 'sage' : 'danger'}>
                  {statusData.ok ? (isAr ? 'متصل' : 'Operational') : (isAr ? 'متعثر' : 'Degraded')}
                </Badge>
              </div>
              <div className="ruled-ledger-row">
                <span>{isAr ? 'محرك التخزين الفعلي' : 'Persistence backend'}</span>
                <code>{statusData.storageMode}</code>
              </div>
              <div className="ruled-ledger-row">
                <span>{isAr ? 'عزل قاعدة البيانات المباشرة' : 'Public DB RLS lock'}</span>
                <code>{statusData.directDatabaseAccess}</code>
              </div>
              <div className="ruled-ledger-row">
                <span>{isAr ? 'محرك المساعد المعرفي' : 'Assistant engine'}</span>
                <code>{statusData.aiProviderEnabled ? 'Anthropic + Grounded KB' : 'Grounded KB + Research'}</code>
              </div>
              <div className="ruled-ledger-row">
                <span>{isAr ? 'وقت الفحص (UTC)' : 'Checked at (UTC)'}</span>
                <code>{statusData.checkedAt}</code>
              </div>
            </div>
          ) : (
            <p className="editorial-prose">
              {isAr ? 'تعذر الوصول إلى نقطة فحص الحالة.' : 'Unable to reach /api/status.'}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

export function ContactPage() {
  const [searchParams] = useSearchParams();
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [audience, setAudience] = useState(() => searchParams.get('audience') === 'organization' ? 'organization' : 'interpreter');
  const [organization, setOrganization] = useState('');
  const [country, setCountry] = useState('');
  const [languages, setLanguages] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedId, setSubmittedId] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          audience,
          organization,
          country,
          languages,
          message,
          website,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || (isAr ? 'تحقق من البيانات المدخلة.' : 'Please check your submission.'));
      } else {
        setSubmittedId(data.id || 'queued');
      }
    } catch {
      setError(isAr ? 'تعذر إرسال الطلب حالياً.' : 'Unable to submit request right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="pub-page">
      <section className="page-header-band">
        <div className="pub-container narrow-measure">
          <p className="eyebrow">{isAr ? 'طلب الوصول' : 'Request access'}</p>
          <h1 className="page-display">
            {isAr ? 'ابدأ مساحة عمل VOXRELAY الخاصة بك' : 'Request access to VOXRELAY'}
          </h1>
          <p className="editorial-prose">
            {isAr
              ? 'يراجع فريقنا الطلبات ويصدر رابط دعوة لمرة واحدة مع تأكيد بريدي مباشر.'
              : 'Every request enters our review queue. Approved operators receive a single-use invite link and confirmation notice.'}
          </p>
        </div>
      </section>

      <section className="band-vellum">
        <div className="pub-container narrow-measure">
          {submittedId ? (
            <div className="editorial-card editorial-card--success" role="status">
              <Badge tone="sage">{isAr ? 'تم استلام الطلب' : 'Request queued'}</Badge>
              <h2>{isAr ? 'شكراً لتواصلك مع VOXRELAY' : 'Access request recorded'}</h2>
              <p className="editorial-prose">
                {isAr
                  ? 'تم تسجيل طلبك في طابور المراجعة وتجهيز رسالة التأكيد. رقم المرجع:'
                  : 'Your request has been saved in the review queue and your confirmation email is queued. Reference ID:'}
              </p>
              <code className="ref-code">{submittedId}</code>
              <div className="hero-cta-row">
                <Link to="/status" className="cta-secondary-pill">
                  {isAr ? 'عرض حالة النظام' : 'View system status'}
                </Link>
              </div>
            </div>
          ) : (
            <form className="editorial-form" onSubmit={handleSubmit}>
              {error && (
                <div className="form-alert--error" role="alert">
                  {error}
                </div>
              )}

              <div className="form-two-col">
                <Field label={isAr ? 'الاسم الكامل' : 'Full name'} htmlFor="contact-name" required>
                  <Input
                    id="contact-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    placeholder={isAr ? 'مثال: سارة المنصور' : 'e.g. Nadia Al-Mansoor'}
                  />
                </Field>
                <Field label={isAr ? 'البريد الإلكتروني للعمل' : 'Work email'} htmlFor="contact-email" required>
                  <Input
                    id="contact-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="name@organization.org"
                  />
                </Field>
              </div>

              <div className="form-two-col">
                <Field label={isAr ? 'الفئة / الدور' : 'Role'} htmlFor="contact-audience">
                  <Select
                    id="contact-audience"
                    value={audience}
                    onValueChange={setAudience}
                    ariaLabel={isAr ? 'الفئة / الدور' : 'Role'}
                    options={[
                      { value: 'interpreter', label: isAr ? 'مترجم فوري مستقل' : 'Independent interpreter' },
                      { value: 'organization', label: isAr ? 'مستشفى أو فريق لغات' : 'Clinic or language team' },
                      { value: 'support', label: isAr ? 'شريك دعم وتشغيل' : 'Operations / support partner' },
                    ]}
                  />
                </Field>
                <Field label={isAr ? 'أزواج اللغات' : 'Language pairs'} htmlFor="contact-langs">
                  <Input
                    id="contact-langs"
                    value={languages}
                    onChange={(e) => setLanguages(e.target.value)}
                    placeholder="EN ↔ AR"
                  />
                </Field>
              </div>

              <div className="form-two-col">
                <Field label={isAr ? 'المؤسسة (اختياري)' : 'Organization (optional)'} htmlFor="contact-org">
                  <Input
                    id="contact-org"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                  />
                </Field>
                <Field label={isAr ? 'البلد / المنطقة' : 'Country / region'} htmlFor="contact-country">
                  <Input
                    id="contact-country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  />
                </Field>
              </div>

              <Field label={isAr ? 'نبذة عن احتياج العمل' : 'Workflow notes'} htmlFor="contact-msg" required>
                <Textarea
                  id="contact-msg"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    isAr
                      ? 'اذكر متطلبات التحضير أو عدد المترجمين دون إدراج بيانات مرضى...'
                      : 'Describe scheduling or glossary needs without patient identifiers...'
                  }
                />
              </Field>

              <div className="hp-field" aria-hidden="true">
                <label htmlFor="contact-website">Website</label>
                <input
                  id="contact-website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div className="form-submit-row">
                <Button type="submit" size="lg" loading={submitting}>
                  {isAr ? 'إرسال طلب الوصول' : 'Submit access request'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}

export function NotFoundPage() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  return (
    <div className="pub-page">
      <section className="page-header-band">
        <div className="pub-container narrow-measure center-stack">
          <NotFoundIllustration />
          <p className="eyebrow">404</p>
          <h1 className="page-display">
            {isAr ? 'هذه الصفحة غير موجودة في الفهرس' : 'This page is not in the index'}
          </h1>
          <p className="editorial-prose">
            {isAr
              ? 'ربما تغيّر الرابط أو أُغلق. يمكنك العودة إلى الصفحة الرئيسية أو استعراض الأسئلة.'
              : 'The address may have moved. Return to the home ledger or open the command palette with Cmd+K.'}
          </p>
          <div className="hero-cta-row">
            <Link to="/" className="cta-primary-pill">
              {isAr ? 'العودة للرئيسية' : 'Back to home'}
            </Link>
            <Link to="/faq" className="cta-secondary-pill">
              {isAr ? 'الأسئلة الشائعة' : 'Open FAQ'}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
