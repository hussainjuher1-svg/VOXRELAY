import '@fontsource/kalam/700.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import privacyTypography from './PrivacyTypography.module.css';
import { PublicArtwork } from '../components/PublicArtwork';
import { StatusSnapshotIllustration, StatusWritingIllustration } from '../components/StatusWritingIllustration';
import { useLocale } from '../context/hooks';
import landingRedesignHtml from './landing-redesign-body.html?raw';
import {
  ChapterFollowupIllustration,
  ChapterPrepareIllustration,
  ChapterSessionIllustration,
  NotFoundIllustration,
} from '../components/EditorialIllustrations';
import { Button } from '../components/ui/Button';
import { Field, Input, Textarea } from '../components/ui/Field';
import { Badge, Skeleton } from '../components/ui/Primitives';
import { Select } from '../components/ui/Select';




export function HomePage() {
  return <LandingRedesign />;
}


function LandingRedesign() {
  useEffect(() => {
    const id = 'voxrelay-landing-fonts-v2';
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Instrument+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.vox-landing-redesign');
    if (!root) return;
    const cleanups: Array<() => void> = [];

    // Showcase (workspace tabs)
    const IC: Record<string, string> = {
      t: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4z"/><path d="M8 17h11"/>',
      d: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
      a: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
      v: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    };
    const SH = [
      { k:'t', n:'Terminology', h:'Terms that stay yours.', p:'Build private glossaries by language pair, in your own words. Nothing is shared unless you choose.', c:'#e3d7f3', m:`<div class="mh"><b>English ↔ Spanish</b><span class="mono">4 terms</span></div><div class="mr"><span>informed consent</span><span>consentimiento informado</span></div><div class="mr"><span>blood pressure</span><span>presión arterial</span></div><div class="mr"><span>outpatient</span><span>paciente ambulatorio</span></div><div class="mr"><span>referral</span><span>remisión</span></div><div class="mf"><span>Add a term…</span><i>Add</i></div>` },
      { k:'d', n:'Device check', h:'Know it works before you join.', p:'Test your microphone, speakers and connection in your browser. Nothing is recorded or uploaded.', c:'#f6dccb', m:`<div class="mh"><b>Device check</b><span class="chip2">Checked locally</span></div><div class="mm"><span>Microphone</span><em><u style="width:82%"></u></em></div><div class="mm"><span>Speakers</span><em><u style="width:68%"></u></em></div><div class="mm"><span>Connection</span><em><u style="width:90%"></u></em></div><p class="mn">Nothing is recorded or uploaded.</p>` },
      { k:'a', n:'Assignments', h:'Walk in prepared.', p:'See your assignments, the briefing and the terms to review, all before the session starts.', c:'#d3e3f0', m:`<div class="mh"><b>This week</b><span class="mono">3 assignments</span></div><div class="mr"><span><b>Cardiology follow-up</b><br>Tue 09:30 · Video</span><span class="chip2">Arabic ↔ English</span></div><div class="mr"><span><b>Intake interview</b><br>Wed 14:00 · Phone</span><span class="chip2">Bengali ↔ English</span></div><div class="mr"><span><b>Contract review</b><br>Fri 11:15 · Video</span><span class="chip2">French ↔ English</span></div>` },
      { k:'v', n:'Availability', h:'Your time, clearly shared.', p:'Show when you are free. Teams see it at a glance, without chasing messages.', c:'#f4e6bd', m:`<div class="mh"><b>Availability</b><span class="mono">Next week</span></div><div class="wk"><div><span>Mon</span><i>09–13</i></div><div><span>Tue</span><i>14–18</i></div><div><span>Wed</span><i>09–13</i><i>14–17</i></div><div><span>Thu</span><i class="x">Off</i></div><div><span>Fri</span><i>10–15</i></div></div>` },
    ];
    const tb = root.querySelector<HTMLElement>('#tabs2');
    const tl = root.querySelector<HTMLElement>('#tile');
    const tt = root.querySelector<HTMLElement>('#tt');
    const mock = root.querySelector<HTMLElement>('#mock');
    if (tb && tl && tt && mock) {
      tb.innerHTML = SH.map((x, i) => `<button role="tab" aria-selected="${i===0}" data-i="${i}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${IC[x.k]}</svg>${x.n}</button>`).join('');
      const sh = (i: number) => {
        const x = SH[i];
        tl.style.setProperty('--tc', x.c);
        tt.innerHTML = `<h3>${x.h}</h3><p>${x.p}</p>`;
        mock.innerHTML = `<div class="mc">${x.m}</div>`;
        mock.classList.remove('sw');
        void mock.offsetWidth;
        mock.classList.add('sw');
        tb.querySelectorAll('button').forEach((b, j) => b.setAttribute('aria-selected', j === i ? 'true' : 'false'));
      };
      const onClick = (e: Event) => {
        const b = (e.target as HTMLElement).closest('button');
        if (!b) return;
        const i = Number((b as HTMLButtonElement).dataset.i || '0');
        sh(i);
      };
      tb.addEventListener('click', onClick);
      sh(0);
      cleanups.push(() => tb.removeEventListener('click', onClick));
    }

    // Marquee languages
    const tr = root.querySelector<HTMLElement>('#tr');
    if (tr && !tr.dataset.ready) {
      const L = ['বাংলা','Español','Français','العربية','Português','हिन्दी','中文','Kiswahili','Русский','Tagalog'];
      const h = L.map((x) => `<span>${x}</span>`).join('');
      tr.innerHTML = h + h;
      tr.dataset.ready = 'true';
    }

    // Rotating word in hero headline (spec: #w, .o class)
    const w = root.querySelector<HTMLElement>('#w');
    const reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    if (w) {
      const W = ['زبانوں','langues','idiomas','ভাষার','भाषाओं','lenguas'];
      let wi = 0;
      let timer: number | undefined;
      let fade: number | undefined;
      const stop = () => { if (timer) window.clearTimeout(timer); if (fade) window.clearTimeout(fade); w.classList.remove('o'); };
      const run = () => {
        stop();
        if (reduceMotion && reduceMotion.matches) { w.textContent = 'languages'; return; }
        timer = window.setTimeout(function tick() {
          if (document.hidden) { timer = window.setTimeout(tick, 2600); return; }
          w.classList.add('o');
          fade = window.setTimeout(() => {
            wi = (wi + 1) % W.length;
            w.textContent = W[wi];
            w.classList.remove('o');
            timer = window.setTimeout(tick, 2600);
          }, 350);
        }, 2600);
      };
      const onVis = () => { if (!document.hidden) { /* keep running */ } };
      const onMotion = () => run();
      reduceMotion?.addEventListener?.('change', onMotion);
      document.addEventListener('visibilitychange', onVis);
      run();
      cleanups.push(() => { stop(); reduceMotion?.removeEventListener?.('change', onMotion); document.removeEventListener('visibilitychange', onVis); });
    }

    // Give the organization illustration the same subtle hand-drawn ink treatment.
    const orgArt = root.querySelector<SVGSVGElement>('#organizations .dd2');
    const orgNoise = orgArt?.querySelector<SVGFETurbulenceElement>('.landing-org-noise');
    if (orgArt && orgNoise) {
      let seed = 1;
      let timer: number | undefined;
      let visible = typeof IntersectionObserver === 'undefined';
      const update = () => {
        if (timer !== undefined) window.clearInterval(timer);
        timer = undefined;
        if (reduceMotion?.matches || document.hidden || !visible) {
          orgNoise.setAttribute('seed', '1');
          return;
        }
        timer = window.setInterval(() => {
          seed = seed % 4 + 1;
          orgNoise.setAttribute('seed', String(seed));
        }, 160);
      };
      const observer = typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); })
        : null;
      observer?.observe(orgArt);
      reduceMotion?.addEventListener?.('change', update);
      document.addEventListener('visibilitychange', update);
      update();
      cleanups.push(() => {
        if (timer !== undefined) window.clearInterval(timer);
        observer?.disconnect();
        reduceMotion?.removeEventListener?.('change', update);
        document.removeEventListener('visibilitychange', update);
      });
    }

    // FAQ accordion
    root.querySelectorAll<HTMLButtonElement>('.q button').forEach((b) => {
      const onClick = () => {
        const parent = b.parentElement;
        if (!parent) return;
        const o = parent.classList.toggle('open');
        b.setAttribute('aria-expanded', o ? 'true' : 'false');
      };
      b.addEventListener('click', onClick);
      cleanups.push(() => b.removeEventListener('click', onClick));
    });

    // Mega menu
    const bar = root.querySelector<HTMLElement>('.pill');
    const mega = root.querySelector<HTMLElement>('#mega');
    const nw = root.querySelector<HTMLElement>('.navw');
    if (bar && mega && nw) {
      const bs = Array.from(bar.querySelectorAll<HTMLButtonElement>('.l[data-p]'));
      const close = () => {
        mega.hidden = true;
        bs.forEach((b) => b.setAttribute('aria-expanded', 'false'));
      };
      const open = (k: string) => {
        mega.hidden = false;
        mega.querySelectorAll<HTMLElement>('.mp').forEach((p) => { p.hidden = p.dataset.p !== k; });
        bs.forEach((b) => b.setAttribute('aria-expanded', b.dataset.p === k ? 'true' : 'false'));
        mega.classList.remove('fadeo');
        // restart animation
        void mega.offsetWidth;
        mega.classList.add('fadeo');
      };
      let ht: number | undefined;
      bs.forEach((b) => {
        const onClick = (e: Event) => { e.stopPropagation(); const k = b.dataset.p || ''; if (b.getAttribute('aria-expanded') === 'true' && !mega.hidden) close(); else open(k); };
        const onEnter = () => { if (ht) window.clearTimeout(ht); open(b.dataset.p || ''); };
        b.addEventListener('click', onClick);
        b.addEventListener('mouseenter', onEnter);
        cleanups.push(() => { b.removeEventListener('click', onClick); b.removeEventListener('mouseenter', onEnter); });
      });
      const onLeave = () => { ht = window.setTimeout(close, 200); };
      const onEnterNav = () => { if (ht) window.clearTimeout(ht); };
      const onMegaClick = (e: Event) => { if ((e.target as HTMLElement).closest('a')) close(); };
      const onDocClick = (e: Event) => { if (!(e.target as HTMLElement).closest('.navw')) close(); };
      const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
      nw.addEventListener('mouseleave', onLeave);
      nw.addEventListener('mouseenter', onEnterNav);
      mega.addEventListener('click', onMegaClick);
      document.addEventListener('click', onDocClick);
      document.addEventListener('keydown', onKey);
      cleanups.push(() => {
        nw.removeEventListener('mouseleave', onLeave);
        nw.removeEventListener('mouseenter', onEnterNav);
        mega.removeEventListener('click', onMegaClick);
        document.removeEventListener('click', onDocClick);
        document.removeEventListener('keydown', onKey);
        if (ht) window.clearTimeout(ht);
      });
    }

    // Scroll reveal
    const reduce = reduceMotion && reduceMotion.matches;
    if (!reduce && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        es.forEach((e) => { if (e.isIntersecting) { (e.target as HTMLElement).classList.add('on'); io.unobserve(e.target); } });
      }, { threshold: 0.12 });
      root.querySelectorAll('section h2,section .mono,.three>div,.fc,.pane,.q,.fg>div,.two>div').forEach((el) => {
        el.classList.add('rv');
        io.observe(el);
      });
      cleanups.push(() => io.disconnect());
    }

    // Context chips (Medical / Legal / Executive)
    const CX = [
      'Review case terminology, confirm assignment details and check your device before a clinical session. Accuracy and professional judgment remain yours.',
      'Confirm exhibit lists, review statutory citations, and verify your audio feed before a deposition or hearing. Precision and counsel remain yours.',
      'Align briefing terms, verify stakeholder names, and test your room setup before a board session. Clarity and leadership remain yours.',
    ];
    const cr = Array.from(root.querySelectorAll<HTMLButtonElement>('#cr button'));
    const cxEl = root.querySelector<HTMLElement>('#cx');
    const sessionArt = Array.from(root.querySelectorAll<HTMLImageElement>('[data-session-art]'));
    if (cr.length && cxEl) {
      const cx = (i: number) => {
        cxEl.textContent = CX[i];
        cxEl.classList.remove('sw');
        void cxEl.offsetWidth;
        cxEl.classList.add('sw');
        cr.forEach((b, j) => b.setAttribute('aria-pressed', i === j ? 'true' : 'false'));
        sessionArt.forEach((art, j) => { art.hidden = i !== j; });
      };
      cr.forEach((b, i) => {
        b.disabled = false;
        const on = () => cx(i);
        b.addEventListener('click', on);
        cleanups.push(() => b.removeEventListener('click', on));
      });
      cx(0);
    }

    return () => { cleanups.forEach((fn) => fn()); };
  }, []);

  return (
    <div
      id="landing-redesign-root"
      className="vox-landing-redesign"
      dangerouslySetInnerHTML={{ __html: landingRedesignHtml }}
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
    <div className="pub-page public-page--workflow">
      <section className="page-header-band">
        <div className="pub-container public-intro">
          <div className="public-intro__copy">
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
          <figure className="workflow-folio" aria-hidden="true">
            <img src="/images/editorial-folio.webp" alt="" />
            <figcaption><span>VOXRELAY / FIELD NOTES</span><span>01 — 03</span></figcaption>
          </figure>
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
    <div className="pub-page public-page--interpreters">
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
            <PublicArtwork kind="interpreter" />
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
    <div className="pub-page public-page--organizations">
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
            <PublicArtwork kind="organization" />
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

// A shared filter lets the artwork's ink gently change shape without moving the panel or its text.
function SketchInkFilter() {
  const svgRef = useRef<SVGSVGElement>(null);
  const noiseRef = useRef<SVGFETurbulenceElement>(null);

  useEffect(() => {
    const root = svgRef.current?.parentElement;
    if (!root) return;
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const targets = root.querySelectorAll('.trust-panel__art, .status-cover, .status-snapshot');
    const visible = new Set<Element>();
    let seed = 1;
    let timer: number | undefined;
    let isVisible = typeof IntersectionObserver === 'undefined';
    const update = () => {
      if (timer !== undefined) window.clearInterval(timer);
      timer = undefined;
      if (media?.matches || document.hidden || !isVisible) {
        noiseRef.current?.setAttribute('seed', '1');
        return;
      }
      timer = window.setInterval(() => {
        seed = seed % 4 + 1;
        noiseRef.current?.setAttribute('seed', String(seed));
      }, 160);
    };
    const observer = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((entries) => {
          entries.forEach((entry) => entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target));
          isVisible = visible.size > 0;
          update();
        })
      : null;
    targets.forEach((target) => observer?.observe(target));
    media?.addEventListener?.('change', update);
    document.addEventListener('visibilitychange', update);
    update();
    return () => {
      if (timer !== undefined) window.clearInterval(timer);
      observer?.disconnect();
      media?.removeEventListener?.('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  return (
    <svg ref={svgRef} className="sketch-filter-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <filter id="sketch-ink" x="-3%" y="-3%" width="106%" height="106%">
          <feTurbulence ref={noiseRef} type="turbulence" baseFrequency="0.025" numOctaves="2" seed="1" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" />
        </filter>
      </defs>
    </svg>
  );
}

function TrustIllustration({ src, variant, label, title, lazy = false }: {
  src: string;
  variant: 'hero' | 'section' | 'faq';
  label: string;
  title: string;
  lazy?: boolean;
}) {
  return (
    <figure className={`trust-panel trust-panel--${variant}`}>
      <div className="trust-panel__art" aria-hidden="true">
        <img className="trust-art" src={src} alt="" loading={lazy ? 'lazy' : 'eager'} />
      </div>
      <figcaption className="trust-panel__caption">
        <span>{label}</span>
        <strong>{title}</strong>
      </figcaption>
    </figure>
  );
}

export function PrivacyPage() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  return (
    <div className={`pub-page public-page--privacy ${privacyTypography.page}`}>
      <SketchInkFilter />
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
            <TrustIllustration variant="hero" src="/images/privacy-overview-art.webp" label={isAr ? 'ميثاق الخصوصية' : 'PRIVACY CHARTER'} title={isAr ? 'الخصوصية من الأساس.' : 'Privacy, by design.'} />
          </div>
        </div>
        <nav className="pub-container privacy-shortcuts" aria-label={isAr ? 'الانتقال إلى أقسام الخصوصية' : 'Jump to privacy sections'}>
          <a href="#zero-capture"><span>01</span>{isAr ? 'عدم تسجيل الصوت' : 'Zero audio capture'}<b aria-hidden="true">↗</b></a>
          <a href="#ics-hygiene"><span>02</span>{isAr ? 'تقليص بيانات المواعيد' : 'Timing-only scheduling'}<b aria-hidden="true">↗</b></a>
          <a href="#cookies-sessions"><span>05</span>{isAr ? 'ملفات تعريف الارتباط والجلسات' : 'Cookies & sessions'}<b aria-hidden="true">↗</b></a>
        </nav>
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
              <TrustIllustration variant="section" src="/images/privacy-platform-art.webp" label={isAr ? 'حدود المنصة' : 'PLATFORM BOUNDARIES'} title={isAr ? 'حدود واضحة.' : 'A clear boundary.'} lazy />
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
              <TrustIllustration variant="section" src="/images/privacy-ai-art.webp" label={isAr ? 'حدود المساعد' : 'ASSISTANT BOUNDARIES'} title={isAr ? 'مساعدة مدروسة.' : 'Thoughtful assistance.'} lazy />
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
    <div className="pub-page public-page--faq">
      <SketchInkFilter />
      <section className="faq-index">
        <div className="pub-container faq-index__grid">
          <div className="faq-index__intro">
            <p className="eyebrow">{isAr ? 'الأسئلة الشائعة' : 'Frequently asked questions'}</p>
            <h1 className="page-display">{isAr ? <>قليل من <em>الوضوح</em>.</> : <>A little <em>clarity</em>.</>}</h1>
            <p className="editorial-prose">{isAr ? 'الأساسيات، قبل أن تبدأ.' : 'The essentials, before you get started.'}</p>
            <TrustIllustration variant="faq" src="/images/faq-art.webp" label={isAr ? 'الأسئلة الشائعة' : 'FREQUENTLY ASKED'} title={isAr ? 'إجابات واضحة.' : 'Questions, answered.'} />
            <div className="faq-index__note" aria-hidden="true"><span>✳</span><small>VOXRELAY<br />FIELD NOTES / 05</small></div>
          </div>
          <div className="faq-index__content">
            <div className="faq-index__label"><span>{isAr ? 'الأسئلة' : 'THE QUESTIONS'}</span><span>01 — 05</span></div>
            <div className="faq-editorial">
              {items.map((item, index) => (
                <details key={item.q} className="faq-editorial-row">
                  <summary className="faq-editorial-summary">
                    <span className="faq-index__number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                    <span className="faq-editorial-question">{item.q}</span>
                    <span className="faq-index__toggle" aria-hidden="true"></span>
                  </summary>
                  <div className="faq-editorial-answer"><p className="editorial-prose">{item.a}</p></div>
                </details>
              ))}
            </div>
            <div className="faq-index__help">
              <Link to="/contact" className="editorial-inline-link">{isAr ? 'تواصل معنا' : 'Contact us'}</Link>
              {onOpenAssistant && <button type="button" className="editorial-inline-link" onClick={() => onOpenAssistant(isAr ? 'كيف يمكنني البدء؟' : 'How do I get started?')}>{isAr ? 'اسأل المساعد' : 'Ask the assistant'}</button>}
            </div>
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
    <div className="pub-page public-page--status">
      <section className="status-masthead">
        <div className="pub-container">
          <div className="status-masthead__index">
            <span>{isAr ? 'فحص الخدمة' : 'SERVICE CHECK'}</span>
            <span>{isAr ? 'حالة المنصة' : 'VOXRELAY / STATUS'}</span>
          </div>
          <div className="status-cover">
            <StatusWritingIllustration />
            <div className="status-cover__copy">
              <p className="status-kicker">{isAr ? 'حالة النظام الحية' : 'Live diagnostics'}</p>
              <h1>{isAr ? 'حالة المنصة والجاهزية' : <>System<br />status</>}</h1>
            </div>
          </div>
          <div className="status-masthead__grid">
            <div className="status-masthead__copy">
              <p>{isAr ? 'نظرة على نتائج فحص الخدمة الحالية.' : 'A current view of the service checks.'}</p>
            </div>
            <div className="status-snapshot" aria-live="polite" aria-atomic="true">
              <StatusSnapshotIllustration />
              <div className="status-snapshot__top"><span>{isAr ? 'لقطة مباشرة' : 'CURRENT SNAPSHOT'}</span></div>
              <div className="status-snapshot__body">
                <span className={`status-indicator ${loading ? 'is-checking' : statusData?.ok ? 'is-operational' : 'is-unavailable'}`} aria-hidden="true"><span /></span>
                <div>
                  <span className="status-snapshot__label">{isAr ? 'صحة واجهة البرمجة' : 'API health'}</span>
                  <strong>{loading ? (isAr ? 'جارٍ الفحص' : 'Checking') : statusData ? (statusData.ok ? (isAr ? 'متصل' : 'Operational') : (isAr ? 'متعثر' : 'Degraded')) : (isAr ? 'غير متاح' : 'Unavailable')}</strong>
                </div>
              </div>
              <p>{loading ? (isAr ? 'جارٍ فحص الخدمة الآن.' : 'Checking the service now.') : statusData ? (isAr ? 'نتيجة آخر فحص للخدمة.' : 'Result of the latest service check.') : (isAr ? 'تعذر الوصول إلى فحص الحالة.' : 'Unable to reach the status check.')}</p>
            </div>
          </div>
          <div className="status-masthead__bottom">
            <span>{isAr ? 'عرض حالة الخدمة' : 'SERVICE OVERVIEW'}</span>
            <button type="button" className="status-refresh" onClick={() => { setLoading(true); void fetchStatus(); }}>
              <span aria-hidden="true">↻</span>
              {isAr ? 'إعادة فحص الآن' : 'Run live re-check'}
              {!loading && statusData && latencyMs !== null ? ` · ${latencyMs} ms` : ''}
            </button>
          </div>
        </div>
      </section>

      <section className="status-detail-section">
        <div className="pub-container status-detail-grid">
          <div className="status-detail-intro">
            <p className="status-kicker">{isAr ? 'تفاصيل الفحص' : 'THE DETAILS'}</p>
            <h2>{isAr ? 'فحوص الخدمة' : 'Service checks'}</h2>
            <p>{isAr ? 'تعكس هذه النتائج أحدث فحص، وليست سجلاً لتاريخ تشغيل الخدمة.' : 'These results reflect the latest check, not a history of uptime.'}</p>
          </div>
          <div className="status-results">
            <div className="status-results__heading"><span>{isAr ? 'مكونات الخدمة' : 'SERVICE COMPONENTS'}</span><span>{isAr ? 'آخر نتيجة' : 'LATEST RESULT'}</span></div>
            {loading ? (
              <div className="status-skeletons" role="status" aria-label={isAr ? 'جارٍ فحص الحالة' : 'Checking status'}>
                <Skeleton height="44px" /><Skeleton height="44px" /><Skeleton height="44px" />
              </div>
            ) : statusData ? (
              <dl className="status-ledger">
                <div className="status-result-row"><dt>{isAr ? 'صحة واجهة البرمجة (/api/health)' : 'API Health (/api/health)'}</dt><dd><Badge tone={statusData.ok ? 'sage' : 'danger'}>{statusData.ok ? (isAr ? 'متصل' : 'Operational') : (isAr ? 'متعثر' : 'Degraded')}</Badge></dd></div>
                <div className="status-result-row"><dt>{isAr ? 'محرك التخزين الفعلي' : 'Persistence backend'}</dt><dd><code>{statusData.storageMode}</code></dd></div>
                <div className="status-result-row"><dt>{isAr ? 'عزل قاعدة البيانات المباشرة' : 'Public DB RLS lock'}</dt><dd><code>{statusData.directDatabaseAccess}</code></dd></div>
                <div className="status-result-row"><dt>{isAr ? 'محرك المساعد المعرفي' : 'Assistant engine'}</dt><dd><code>{statusData.aiProviderEnabled ? 'Anthropic + Grounded KB' : 'Grounded KB + Research'}</code></dd></div>
                <div className="status-result-row"><dt>{isAr ? 'وقت الفحص (UTC)' : 'Checked at (UTC)'}</dt><dd><code>{statusData.checkedAt}</code></dd></div>
              </dl>
            ) : (
              <p className="status-error" role="status">{isAr ? 'تعذر الوصول إلى نقطة فحص الحالة.' : 'Unable to reach /api/status.'}</p>
            )}
          </div>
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
    <div className="pub-page public-page--contact">
      <section className="page-header-band">
        <div className="pub-container public-intro">
          <div className="public-intro__copy">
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
          <PublicArtwork kind="contact" />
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
