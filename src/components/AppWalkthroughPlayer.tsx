import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import './app-walkthrough-player.css';

const SCENE_MS = 8000;
const TICK_MS = 100;

interface SceneMeta {
  num: string;
  label: string;
  labelAr: string;
  kicker: string;
  kickerAr: string;
  title: string;
  titleAr: string;
  desc: string;
  descAr: string;
  route: string;
  caption: string;
  captionAr: string;
}

const SCENES: SceneMeta[] = [
  {
    num: '01',
    label: 'Access & Sign In',
    labelAr: 'الدخول والوصول',
    kicker: 'Step 01 · Onboarding',
    kickerAr: 'الخطوة 01 · الانضمام',
    title: 'Request access, verify once, enter calmly',
    titleAr: 'اطلب الوصول وتحقق مرة واحدة بهدوء',
    desc: 'Submit your role and language pair. After human review, a single-use invite link activates your private workspace.',
    descAr: 'أرسل دورك وزوج اللغة. بعد المراجعة البشرية، يفعّل رابط الدعوة لمرة واحدة مساحة عملك الخاصة.',
    route: '/contact → /login',
    caption: 'No government ID or patient records ever collected.',
    captionAr: 'لا نجمع هوية حكومية أو سجلات مرضى أبداً.',
  },
  {
    num: '02',
    label: 'Timing-Only .ics',
    labelAr: 'استيراد .ics الزمني',
    kicker: 'Step 02 · Schedule',
    kickerAr: 'الخطوة 02 · الجدولة',
    title: 'Import timing blocks without client identifiers',
    titleAr: 'استورد أوقات الجلسات دون أي معرّفات شخصية',
    desc: 'Drop a calendar file to pull DTSTART and DTEND only. Event titles, attendee lists, and patient names are discarded immediately.',
    descAr: 'أفلت ملف التقويم لقراءة البداية والنهاية فقط. تُحذف العناوين والحاضرون وأسماء المرضى فوراً.',
    route: '/app/assignments',
    caption: 'Assignments flow safely: offered → scheduled → ready → completed.',
    captionAr: 'تتدرج المهمة بأمان: معروضة → مجدولة → جاهزة → مكتملة.',
  },
  {
    num: '03',
    label: 'Device Check',
    labelAr: 'فحص الجهاز',
    kicker: 'Step 03 · Audio Readiness',
    kickerAr: 'الخطوة 03 · جاهزية الصوت',
    title: 'Verify mic, headset, and network locally',
    titleAr: 'اختبر الميكروفون والسماعات والشبكة محلياً',
    desc: 'Run a quiet pre-call microphone waveform and stereo check directly inside your browser — zero audio is recorded or uploaded.',
    descAr: 'أجرِ فحصاً صامتاً للميكروفون داخل المتصفح مباشرة — دون تسجيل أو رفع أي صوت.',
    route: '/app/device-check',
    caption: 'Live signal test stays 100% local in your browser.',
    captionAr: 'يبقى اختبار الإشارة محلياً بالكامل داخل متصفحك.',
  },
  {
    num: '04',
    label: 'Terminology',
    labelAr: 'المصطلحات',
    kicker: 'Step 04 · Bilingual Glossary',
    kickerAr: 'الخطوة 04 · المسرد ثنائي اللغة',
    title: 'Keep private bilingual glossaries ready',
    titleAr: 'احتفظ بمساردك ثنائية اللغة جاهزة للبحث',
    desc: 'Search script-normalized domain terms in seconds, import UTF-16 CSV files, and export Excel-safe sheets per account.',
    descAr: 'ابحث في المصطلحات المتخصصة بسرعة، واستورد ملفات CSV وصدّرها بأمان لكل حساب.',
    route: '/app/terminology',
    caption: 'Every account keeps an isolated, private glossary.',
    captionAr: 'يحتفظ كل حساب بمسرد خاص ومعزول تماماً.',
  },
  {
    num: '05',
    label: 'Notes & Luma',
    labelAr: 'الملاحظات و Luma',
    kicker: 'Step 05 · Prep Flow',
    kickerAr: 'الخطوة 05 · التحضير الذكي',
    title: 'Clean shorthand notes and ask Luma about VoxRelay',
    titleAr: 'نظّم اختصاراتك واسأل Luma عن VoxRelay',
    desc: 'Note Flow tidies typed shorthand into clean speaker points. Luma guides you strictly inside VoxRelay with structured answers.',
    descAr: 'ينظّم تدفق الملاحظات اختصاراتك المكتوبة، ويرشدك Luma داخل VoxRelay فقط بإجابات منظّمة.',
    route: '/app/notes',
    caption: 'Strict T3 boundary: no live translation, no call recording, no medical advice.',
    captionAr: 'حدود T3 صارمة: لا ترجمة فورية ولا تسجيل ولا نصائح طبية.',
  },
  {
    num: '06',
    label: 'Focus & Close',
    labelAr: 'التركيز والإغلاق',
    kicker: 'Step 06 · Session Close-Out',
    kickerAr: 'الخطوة 06 · إنهاء الجلسة',
    title: 'Stay calm in Focus Mode, close out cleanly',
    titleAr: 'حافظ على تركيزك وأنهِ الجلسة بنظام',
    desc: 'Track timing and clarification timestamps on a low-glare dark screen, then log duration, exception tags, and billing totals.',
    descAr: 'تتبّع الوقت ونقاط التوضيح على شاشة هادئة، ثم سجّل المدة والفوترة دون بيانات سريرية.',
    route: '/app/session/:id',
    caption: 'Full user control: inspect logs or export JSON anytime from Settings.',
    captionAr: 'تحكم كامل: راجع السجلات أو صدّر بياناتك من الإعدادات.',
  },
];

function formatClock(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function SceneVisual({ index, isAr }: { index: number; isAr: boolean }) {
  if (index === 0) {
    return (
      <div className="vrw-card" aria-hidden="true">
        <div className="vrw-card-row">
          <span>{isAr ? 'طلب وصول جديد' : 'Access request submitted'}</span>
          <span className="vrw-badge vrw-badge--warm">{isAr ? 'قيد المراجعة' : 'Pending'}</span>
        </div>
        <div className="vrw-card-row is-kept">
          <span>{isAr ? 'مراجعة بشرية + رابط لمرة واحدة' : 'Human review → one-time invite'}</span>
          <span className="vrw-badge vrw-badge--ok"><ShieldCheck size={12} /> {isAr ? 'مؤكّد' : 'Verified'}</span>
        </div>
        <div className="vrw-card-row">
          <span>{isAr ? 'تسجيل الدخول الآمن (/login)' : 'Secure workspace sign-in'}</span>
          <span className="vrw-badge vrw-badge--ok">{isAr ? 'مفتوح' : 'Ready'}</span>
        </div>
      </div>
    );
  }
  if (index === 1) {
    return (
      <div className="vrw-card" aria-hidden="true">
        <div className="vrw-card-row is-dropped">
          <span>SUMMARY: Cardiology — Patient J. Doe</span>
          <span className="vrw-badge vrw-badge--muted">{isAr ? 'محذوف' : 'Discarded'}</span>
        </div>
        <div className="vrw-card-row is-dropped">
          <span>ATTENDEE: clinic-intake@domain.org</span>
          <span className="vrw-badge vrw-badge--muted">{isAr ? 'محذوف' : 'Discarded'}</span>
        </div>
        <div className="vrw-card-row is-kept">
          <span>DTSTART: 14:00 UTC · DTEND: 14:45 UTC</span>
          <span className="vrw-badge vrw-badge--ok">{isAr ? 'محتفظ به' : 'Kept'}</span>
        </div>
        <div className="vrw-card-row">
          <span>VR-CARD-01 · EN ↔ ES · VRI</span>
          <span className="vrw-badge vrw-badge--warm">scheduled</span>
        </div>
      </div>
    );
  }
  if (index === 2) {
    const heights = [0.35, 0.72, 0.5, 0.92, 0.6, 1, 0.45, 0.85, 0.55, 0.95, 0.62, 0.78, 0.42, 0.88, 0.52, 0.68];
    return (
      <div className="vrw-card" aria-hidden="true">
        <div className="vrw-wave">
          {heights.map((h, i) => (
            <span
              key={i}
              style={{
                animationDelay: `${(i % 6) * 0.11}s`,
                animationDuration: `${0.85 + h * 0.55}s`,
              }}
            />
          ))}
        </div>
        <div className="vrw-card-row is-kept">
          <span>{isAr ? 'الميكروفون وسماعة الرأس (محلياً)' : 'Mic signal · Stereo L/R check'}</span>
          <span className="vrw-badge vrw-badge--ok"><CheckCircle2 size={12} /> {isAr ? 'جاهز' : 'Pass'}</span>
        </div>
        <div className="vrw-card-row">
          <span>{isAr ? 'الصوت المسجل / المرفوع' : 'Audio recorded or uploaded'}</span>
          <span className="vrw-badge vrw-badge--muted">0 bytes</span>
        </div>
      </div>
    );
  }
  if (index === 3) {
    return (
      <div className="vrw-card" aria-hidden="true">
        <div className="vrw-card-row">
          <span>🔍 cardiology · {isAr ? 'مسرد خاص' : 'Private glossary'}</span>
          <span className="vrw-badge vrw-badge--warm">CSV / UTF-16</span>
        </div>
        <div className="vrw-card-row is-kept">
          <span><strong>Hypertension</strong></span>
          <span>Hipertensión · ارتفاع ضغط الدم</span>
        </div>
        <div className="vrw-card-row is-kept">
          <span><strong>Informed consent</strong></span>
          <span>Consentimiento informado</span>
        </div>
      </div>
    );
  }
  if (index === 4) {
    return (
      <div className="vrw-card" aria-hidden="true">
        <div className="vrw-card-row is-dropped">
          <span>Dr: pt BP ↑ 145 → recheck 15m</span>
          <span className="vrw-badge vrw-badge--muted">{isAr ? 'اختصار' : 'Shorthand'}</span>
        </div>
        <div className="vrw-card-row is-kept">
          <span><strong>Provider:</strong> Blood pressure elevated; recheck in 15 min.</span>
          <span className="vrw-badge vrw-badge--ok">{isAr ? 'منظّم' : 'Cleaned'}</span>
        </div>
        <div className="vrw-card-row">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
            <span className="vrw-mini-orb" />
            <span>{isAr ? 'Luma جاهز داخل VoxRelay فقط' : 'Luma · Strict VoxRelay scope'}</span>
          </span>
          <span className="vrw-badge vrw-badge--ok">T0–T3</span>
        </div>
      </div>
    );
  }
  return (
    <div className="vrw-card" aria-hidden="true">
      <div className="vrw-timer-face">
        <div style={{ fontSize: '0.7rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#E09F87', marginBottom: 4 }}>
          {isAr ? 'جلسة التركيز النشطة' : 'Session Focus · Active'}
        </div>
        <div className="vrw-timer-digits">00:14:22</div>
      </div>
      <div className="vrw-card-row is-kept">
        <span>{isAr ? 'إغلاق + توثيق الاستثناءات' : 'Close-out · Exception: none'}</span>
        <span className="vrw-badge vrw-badge--ok">completed</span>
      </div>
      <div className="vrw-card-row">
        <span>{isAr ? 'بيانات المرضى المحفوظة' : 'Patient dialogue / PHI stored'}</span>
        <span className="vrw-badge vrw-badge--muted">0 rows</span>
      </div>
    </div>
  );
}

export function AppWalkthroughPlayer({ isAr = false }: { isAr?: boolean }) {
  const [index, setIndex] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [playing, setPlaying] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [speed, setSpeed] = useState<1 | 1.5>(1);

  useEffect(() => {
    const onMotionPause = (ev: Event) => {
      const paused = Boolean((ev as CustomEvent<{ paused?: boolean }>).detail?.paused);
      if (paused) setPlaying(false);
    };
    window.addEventListener('voxrelay:motion-pause', onMotionPause);
    return () => window.removeEventListener('voxrelay:motion-pause', onMotionPause);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setElapsedMs((prev) => {
        const next = prev + TICK_MS * speed;
        if (next >= SCENE_MS) {
          setIndex((cur) => (cur + 1) % SCENES.length);
          return 0;
        }
        return next;
      });
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [playing, speed]);

  const jumpTo = (nextIdx: number) => {
    setIndex((nextIdx + SCENES.length) % SCENES.length);
    setElapsedMs(0);
  };

  const replay = () => {
    setIndex(0);
    setElapsedMs(0);
    setPlaying(true);
  };

  const scene = SCENES[index];
  const totalMs = SCENES.length * SCENE_MS;
  const currentMs = index * SCENE_MS + elapsedMs;

  return (
    <section className="vrw-band" aria-label={isAr ? 'جولة مرئية تفاعلية في VOXRELAY' : 'VOXRELAY interactive walkthrough video'}>
      <div className="pub-container">
        <div className="vrw-header">
          <div>
            <p className="vrw-eyebrow">{isAr ? 'جولة تفاعلية بالكود' : 'Interactive Product Reel'}</p>
            <h2 className="vrw-title">
              {isAr ? 'شاهد كيف يعمل VOXRELAY في 48 ثانية' : 'See how VOXRELAY works in 48 seconds'}
            </h2>
          </div>
          <span className="vrw-meta-pill">
            <span className="vrw-meta-dot" aria-hidden="true" />
            {isAr ? 'عرض مبرمج بالكامل · بدون ملفات فيديو ثقيلة' : 'Pure-code reel · Zero tracking · Instant HD'}
          </span>
        </div>

        <div className="vrw-shell">
          <div className={`vrw-screen${playing ? '' : ' is-paused'}`}>
            <div className="vrw-topbar">
              <div className="vrw-brand">
                <span>VoxRelay</span>
                <span className="vrw-brand-badge">{isAr ? `فصل ${scene.num}/06` : `Scene ${scene.num}/06`}</span>
              </div>
              <span className="vrw-clock">
                {formatClock(currentMs / 1000)} / {formatClock(totalMs / 1000)}
              </span>
            </div>

            <div className="vrw-stage">
              <div key={scene.num} className="vrw-scene">
                <div>
                  <p className="vrw-scene-kicker">{isAr ? scene.kickerAr : scene.kicker}</p>
                  <h3 className="vrw-scene-title">{isAr ? scene.titleAr : scene.title}</h3>
                  <p className="vrw-scene-desc">{isAr ? scene.descAr : scene.desc}</p>
                  <span className="vrw-route-chip">{scene.route}</span>
                </div>
                <SceneVisual index={index} isAr={isAr} />
              </div>
            </div>

            <div className="vrw-caption">
              <span>{isAr ? scene.captionAr : scene.caption}</span>
            </div>

            <div className="vrw-controls">
              <div className="vrw-timeline" role="tablist" aria-label={isAr ? 'فصول العرض' : 'Walkthrough scenes'}>
                {SCENES.map((s, i) => {
                  const width = i < index ? '100%' : i === index ? `${Math.min(100, (elapsedMs / SCENE_MS) * 100)}%` : '0%';
                  return (
                    <button
                      key={s.num}
                      type="button"
                      role="tab"
                      aria-selected={i === index}
                      aria-label={`${s.num} ${isAr ? s.labelAr : s.label}`}
                      className="vrw-seg"
                      onClick={() => jumpTo(i)}
                    >
                      <span className="vrw-seg-fill" style={{ width }} />
                    </button>
                  );
                })}
              </div>

              <div className="vrw-bar">
                <div className="vrw-bar-group">
                  <button
                    type="button"
                    className="vrw-btn vrw-btn--primary"
                    onClick={() => setPlaying((p) => !p)}
                    aria-label={playing ? (isAr ? 'إيقاف مؤقت' : 'Pause walkthrough') : (isAr ? 'تشغيل' : 'Play walkthrough')}
                  >
                    {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
                    <span>{playing ? (isAr ? 'إيقاف' : 'Pause') : (isAr ? 'تشغيل' : 'Play')}</span>
                  </button>
                  <button
                    type="button"
                    className="vrw-btn"
                    onClick={() => jumpTo(index - 1)}
                    aria-label={isAr ? 'المشهد السابق' : 'Previous scene'}
                  >
                    <ChevronLeft size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="vrw-btn"
                    onClick={() => jumpTo(index + 1)}
                    aria-label={isAr ? 'المشهد التالي' : 'Next scene'}
                  >
                    <ChevronRight size={14} aria-hidden="true" />
                  </button>
                </div>

                <div className="vrw-bar-group">
                  <button
                    type="button"
                    className="vrw-btn"
                    onClick={() => setSpeed((s) => (s === 1 ? 1.5 : 1))}
                    aria-label={isAr ? 'تغيير السرعة' : 'Toggle playback speed'}
                  >
                    {speed}×
                  </button>
                  <button
                    type="button"
                    className="vrw-btn"
                    onClick={replay}
                    aria-label={isAr ? 'إعادة التشغيل' : 'Replay walkthrough'}
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    <span>{isAr ? 'إعادة' : 'Replay'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="vrw-chapters">
          {SCENES.map((s, i) => (
            <button
              key={s.num}
              type="button"
              className={`vrw-chap${i === index ? ' is-active' : ''}`}
              onClick={() => jumpTo(i)}
            >
              <span className="vrw-chap-num">{s.num}</span>
              <span className="vrw-chap-label">{isAr ? s.labelAr : s.label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
