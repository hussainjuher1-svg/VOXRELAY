import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, AudioLines, Eye, Move3D, Sparkles } from 'lucide-react';
import { Companion, type CompanionState } from '../components/companion/Companion';
import { useLocale } from '../context/hooks';
import './character-lab.css';

const choices: { id: CompanionState; en: string; ar: string }[] = [
  { id: 'idle', en: 'At rest', ar: 'هادئ' },
  { id: 'attentive', en: 'Attentive', ar: 'منتبه' },
  { id: 'thinking', en: 'Thinking', ar: 'يفكر' },
  { id: 'speaking', en: 'Speaking', ar: 'يتحدث' },
];

export function CharacterLab() {
  const [state, setState] = useState<CompanionState>('idle');
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  return <main className="character-lab" dir={isAr ? 'rtl' : 'ltr'}>
    <header className="character-lab-header">
      <Link className="character-lab-brand" to="/" aria-label="VoxRelay home">VOX<span>RELAY</span><span className="character-brand-period">.</span></Link>
      <span className="character-lab-header-note">{isAr ? 'دراسة الشخصية · 01' : 'CHARACTER STUDY  /  01'}</span>
      <Link className="character-lab-back" to="/"><ArrowLeft size={15} aria-hidden="true" /> {isAr ? 'العودة إلى VoxRelay' : 'Back to VoxRelay'}</Link>
    </header>
    <section className="character-lab-main">
      <div className="character-lab-copy">
        <p className="character-lab-eyebrow"><span /> {isAr ? 'نموذج تفاعلي' : 'AN INTERACTIVE STUDY'}</p>
        <h1>{isAr ? <>حضور صغير.<br /><span>فكرة أكبر.</span></> : <>A small presence.<br /><span>A bigger feeling.</span></>}</h1>
        <p className="character-lab-intro">{isAr ? 'تعرّف على رفيق VoxRelay: شخصية تتفاعل مع حركتك وحالة المساعد، مصممة لتمنح التكنولوجيا لمسة إنسانية.' : 'Meet the VoxRelay companion. A little presence that responds to your movement and the rhythm of a conversation.'}</p>
        <div className="character-lab-instruction"><span><Sparkles size={15} /></span><p>{isAr ? 'حرّك المؤشر، أو جرّب حالة أدناه.' : 'Move your pointer, then try a state below.'}</p></div>
        <div className="character-lab-states" role="group" aria-label={isAr ? 'حالات تجريبية' : 'Preview character states'}>
          {choices.map((choice) => <button key={choice.id} type="button" aria-pressed={state === choice.id} onClick={() => setState(choice.id)}>{isAr ? choice.ar : choice.en}</button>)}
        </div>
        <p className="character-lab-disclaimer">{isAr ? 'الحالات هنا للمعاينة فقط. لا يتم تشغيل الميكروفون أو إرسال بيانات من هذه الصفحة.' : 'States on this page are a visual preview. No microphone is activated and no conversation is sent from this page.'}</p>
      </div>
      <div className="character-lab-stage">
        <div className="character-stage-glow" />
        <div className="character-stage-orbit orbit-one" />
        <div className="character-stage-orbit orbit-two" />
        <div className="character-stage-label"><span /> {isAr ? 'تفاعلي · ثلاثي الأبعاد' : 'INTERACTIVE  /  3D'}</div>
        <div className="character-stage-model"><Companion state={state} /></div>
        <div className="character-stage-index"><span>VR / 01</span><span>{isAr ? choices.find((item) => item.id === state)?.ar : choices.find((item) => item.id === state)?.en}</span></div>
      </div>
    </section>
    <section className="character-lab-details" aria-label={isAr ? 'خصائص الشخصية' : 'Character details'}>
      <article><Eye size={19} /><div><span>01 / {isAr ? 'النظرة' : 'GAZE'}</span><h2>{isAr ? 'ينتبه للحركة' : 'A glance that follows'}</h2><p>{isAr ? 'العينان والرأس يستجيبان للمؤشر محلياً على جهازك.' : 'Eyes and head respond to your pointer, locally in your browser.'}</p></div></article>
      <article><Move3D size={19} /><div><span>02 / {isAr ? 'الحركة' : 'MOTION'}</span><h2>{isAr ? 'شخصية متوازنة' : 'Movement with intention'}</h2><p>{isAr ? 'جسم ثلاثي الأبعاد يتحرك بلطف مع احترام إعداد تقليل الحركة.' : 'A dimensional form that moves gently and respects reduced-motion settings.'}</p></div></article>
      <article><AudioLines size={19} /><div><span>03 / {isAr ? 'الصوت' : 'VOICE'}</span><h2>{isAr ? 'صوت عند الطلب' : 'A voice, when invited'}</h2><p>{isAr ? 'يمكن قراءة الردود باستخدام صوت المتصفح إن كان متاحاً.' : 'In the assistant, you can choose to read replies aloud using a browser voice.'}</p></div></article>
      <div className="character-lab-next"><span>{isAr ? 'الخطوة التالية' : 'NEXT  /  TRY IT'}</span><Link to="/">{isAr ? 'افتح VoxRelay' : 'Back to VoxRelay'} <ArrowUpRight size={17} /></Link></div>
    </section>
  </main>;
}
