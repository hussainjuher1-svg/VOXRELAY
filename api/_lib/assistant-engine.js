import crypto from 'node:crypto';
import { getAiAdapter } from './ai-adapter.js';
import { buildAgentSystemPrompt, buildNoteTakerSystemPrompt } from './assistant-prompt.js';
import { searchKnowledgeBase } from './kb.js';

export function redactPii(text) {
  return String(text || '')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED_EMAIL]')
    .replace(/\b(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4}\b/g, '[REDACTED_PHONE]')
    .replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[REDACTED_ID]');
}

const LIVE_INTERPRET_RE = /\b(translate|interpret|transcribe|record\s+session|patient\s+said|doctor\s+said|diagnose|prescribe|legal\s+advice|medical\s+advice|verdict|lawsuit)\b|ترجم|ترجمة|فسّر|سجّل\s+المكالمة|تشخيص|وصفة\s+طبية|استشارة\s+قانونية|অনুবাদ|ট্রান্সক্রাইব|রোগ\s+নির্ণয়/i;
const HUMAN_ESCALATE_RE = /\b(human|person|agent|staff|coordinator|escalate|ticket|support\s+team|talk\s+to\s+someone|بشر|دعم|تذكرة)\b/i;
const GREETING_RE = /^(?:(?:hi|hello|hey|yo|greetings|salam)\b(?:\s+(?:bro|mate|friend|there|team|everyone|assistant|bot))?|(?:bro|mate|friend|good\s+(?:morning|afternoon|evening)|assalamu\s+alaikum|hola|thanks|thank\s+you|ok|okay|cool|test|مرحبا|أهلا|السلام\s+عليكم|شكرا|হ্যালো|হাই|ধন্যবাদ))[\s!.,?]*$/i;
const CASUAL_CHECKIN_RE = /^(?:(?:hi|hey|yo|bro)?\s*,?\s*)?(?:what'?s\s+up|whats\s+up|sup|how\s+are\s+you|how\s+r\s+u|how'?s\s+it\s+going)(?:\s+(?:bro|mate|friend|man))?[\s!.,?]*$/i;
const IDENTITY_RE = /^(?:what\s+is\s+(?:your|ur)\s+name|who\s+(?:are|r)\s+(?:you|u)|what\s+(?:are|r)\s+(?:you|u)|what\s+can\s+(?:you|u)\s+do|about\s+(?:you|u)|introduce\s+yourself|ما\s+اسمك|من\s+أنت|তোমার\s+নাম\s+কি|তুমি\s+কে)[\s!.,?]*$/i;
const DICTIONARY_ASK_RE = /\b(?:what\s+(?:is|does)|meaning\s+of|how\s+do\s+(?:you|i)\s+say|how\s+to\s+say|word\s+for|translate\s+(?:the\s+|this\s+)?(?:word|term))\b/i;
const MEMORY_WIPE_RE = /(?:\b(?:wipe|clear|erase|delete|forget|reset)\b[^?.!]*\b(?:memory|memories|chat|conversation|session|history)\b|\b(?:new|fresh|another)\s+(?:session|chat|conversation)\b|\bstart\s+(?:over|fresh)\b|^\s*(?:wipe|clear|erase|forget|delete|reset)\s+(?:it|this|that|all|everything)\b[\s!.?]*$|امسح\s+ذاكرتك|جلسة\s+جديدة|محادثة\s+جديدة|ابدأ\s+من\s+جديد|নতুন\s+সেশন|স্মৃতি\s+মুছুন|স্মৃতি\s+মুছে\s+ফেলুন)/i;

const ALLOWED_NAV_PATHS = new Set([
  '/',
  '/how-it-works',
  '/interpreters',
  '/organizations',
  '/privacy',
  '/faq',
  '/contact',
  '/status',
  '/login',
  '/reset-password',
  '/app',
  '/app/assignments',
  '/app/terminology',
  '/app/device-check',
  '/app/notes',
  '/app/reports',
  '/app/quality',
  '/app/billing',
  '/app/settings',
  '/app/support',
  '/app/admin',
]);

const NAV_ACTION_VERB_RE = /\b(?:(?:put|take|bring|send|get|move|switch|redirect|direct|drop|guide)\s+(?:me|us)|head(?:\s+over)?\s+to|go(?:\s+to)?|open|navigate(?:\s+me)?\s+to|enter|launch|visit|show\s+me)\b|افتح|انتقل|خذني|সাইন\s*ইন|খোলো/i;
const DIRECT_PAGE_COMMAND_RE = /^(?:please\s+)?(?:the\s+)?(?:sign[\s-]*in|signin|log[\s-]*in|login|annotator|note[\s-]*taker|terminology|glossary|device[\s-]*check|assignments|interpreters?|organizations?)\s*(?:page)?[\s!?.]*$/i;

const NAV_ROUTE_ALIASES = [
  { route: '/app/notes', label: 'Annotator & Private Notes', match: /\b(annotator|note[\s-]*taker|flow\s+notes|private\s+notes|notes)\b|تدوين\s+الملاحظات/i },
  { route: '/app/terminology', label: 'Terminology Glossary', match: /\b(terminology|glossary|glossaries|dictionary|terms\s+page)\b|القاموس|المصطلحات/i },
  { route: '/app/device-check', label: 'Device & Mic Check', match: /\b(device[\s-]*check|mic[\s-]*check|microphone\s+(?:check|test)|audio\s+test|camera\s+check|headset\s+check)\b|فحص\s+الجهاز|الميكروفون/i },
  { route: '/app/assignments', label: 'Assignments & Schedule', match: /\b(assignments?|schedule|calendar|\.ics)\b|المهام|الجدول/i },
  { route: '/app/reports', label: 'Reports', match: /\b(reports?)\b/i },
  { route: '/app/quality', label: 'Quality', match: /\b(quality)\b/i },
  { route: '/app/billing', label: 'Billing', match: /\b(billing|invoices?)\b/i },
  { route: '/app/settings', label: 'Settings', match: /\b(settings?|account\s+settings|gdpr\s+export)\b/i },
  { route: '/app/support', label: 'Workspace Support', match: /\b(workspace\s+support|support\s+page|helpdesk)\b/i },
  { route: '/app/admin', label: 'Admin Review', match: /\b(admin\s+(?:panel|page|review))\b/i },
  { route: '/login?mode=signup', label: 'Create Account', match: /\b(sign[\s-]*up|signup|register|create\s+(?:an?\s+)?account)\b/i },
  { route: '/login', label: 'Sign In', match: /\b(sign[\s-]*in|signin|log[\s-]*in|login)\b|تسجيل\s+الدخول/i },
  { route: '/reset-password', label: 'Reset Password', match: /\b(reset[\s-]*password|forgot\s+password)\b/i },
  { route: '/contact', label: 'Access Request & Contact', match: /\b(contact|request\s+access|onboarding\s+queue)\b/i },
  { route: '/privacy', label: 'Privacy & Boundaries', match: /\b(privacy(?:\s+page)?|t0[\s–-]+t3)\b/i },
  { route: '/faq', label: 'FAQ', match: /\b(faq)\b/i },
  { route: '/status', label: 'System Status', match: /\b(status\s+page|system\s+status)\b/i },
  { route: '/interpreters', label: 'Interpreters Guide', match: /\b(interpreters?(?:\s+page|\s+guide)?)\b/i },
  { route: '/organizations', label: 'Organizations Guide', match: /\b(organizations?(?:\s+page|\s+guide)?|orgs?(?:\s+page)?)\b/i },
  { route: '/how-it-works', label: 'How It Works', match: /\b(how\s+it\s+works)\b/i },
  { route: '/app', label: 'Workspace', match: /\b(workspace|dashboard|interpreter\s+workspace)\b/i },
  { route: '/', label: 'Home Page', match: /\b(home\s*page|landing\s*page|main\s*page)\b/i },
];

export function sanitizeNavRoute(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || /[\s\\<>]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed, 'https://voxrelay.local');
    if (parsed.origin !== 'https://voxrelay.local') return null;
    if (!ALLOWED_NAV_PATHS.has(parsed.pathname)) return null;
    if (parsed.pathname === '/login') {
      const returnTo = parsed.searchParams.get('returnTo');
      const modeParam = parsed.searchParams.get('mode');
      if (returnTo) {
        const cleanReturn = sanitizeNavRoute(returnTo);
        if (!cleanReturn || !cleanReturn.startsWith('/app')) return '/login';
        return `/login?returnTo=${encodeURIComponent(cleanReturn)}`;
      }
      if (modeParam === 'signup') return '/login?mode=signup';
      return '/login';
    }
    return parsed.pathname;
  } catch {
    return null;
  }
}

export function chainAuthIfNeeded(targetRoute, isAuthenticated) {
  const safe = sanitizeNavRoute(targetRoute);
  if (!safe) return null;
  if (!isAuthenticated && (safe === '/app' || safe.startsWith('/app/'))) {
    return `/login?returnTo=${encodeURIComponent(safe)}`;
  }
  return safe;
}

export function extractNavDirective(text) {
  let navTo = null;
  const cleaned = String(text || '')
    .replace(/\[\[\s*NAV\s*:\s*([^\]\s]+)\s*\]\]/gi, (_, route) => {
      if (!navTo) navTo = sanitizeNavRoute(route);
      return '';
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { cleanText: cleaned, navTo };
}

export function detectNavigationIntent(question, history = []) {
  const text = String(question || '').trim();
  if (!text) return null;
  if (/^\/[a-z0-9/_-]*$/i.test(text)) {
    const safeDirect = sanitizeNavRoute(text);
    if (safeDirect) {
      return { route: safeDirect, label: safeDirect === '/login' ? 'Sign In' : safeDirect };
    }
  }
  const looksLikeNav = NAV_ACTION_VERB_RE.test(text) || DIRECT_PAGE_COMMAND_RE.test(text);
  if (!looksLikeNav) return null;
  for (const entry of NAV_ROUTE_ALIASES) {
    if (entry.match.test(text)) {
      return { route: entry.route, label: entry.label };
    }
  }
  if (/\b(there|it|that\s+page|that\s+tool|inside)\b/i.test(text) && Array.isArray(history) && history.length > 0) {
    for (let i = history.length - 1; i >= 0; i -= 1) {
      const turn = history[i];
      if (turn?.role !== 'assistant' || typeof turn?.text !== 'string') continue;
      const routeMatch = turn.text.match(
        /(?:\/login(?:\?(?:mode=signup|returnTo=[^\s)\]]+))?|\/app\/[a-z0-9_-]+|\/app|\/contact|\/privacy|\/faq|\/status|\/interpreters|\/organizations|\/how-it-works|\/reset-password)/i,
      );
      if (routeMatch) {
        const safe = sanitizeNavRoute(routeMatch[0]);
        if (safe) return { route: safe, label: safe === '/login' ? 'Sign In' : safe };
      }
    }
  }
  return null;
}

function stripNavDirectives(text) {
  return String(text || '').replace(/\[\[\s*NAV\s*:[^\]]*\]\]/gi, '').trim();
}

function normalizeConversationHistory(history) {
  if (!Array.isArray(history)) return [];
  const cleaned = [];
  for (const item of history.slice(-12)) {
    const role = item?.role === 'assistant' ? 'assistant' : item?.role === 'user' ? 'user' : null;
    const text = stripNavDirectives(redactPii(item?.text || '')).slice(0, 1000);
    if (role && text) {
      cleaned.push({ role, text });
    }
  }
  return cleaned;
}

function shouldAttachCitations(question, replyText, kbMatches, finalNavTarget) {
  if (finalNavTarget || !kbMatches || kbMatches.length === 0) return false;
  if (GREETING_RE.test(question) || IDENTITY_RE.test(question)) return false;
  const domainQuery = /\b(voxrelay|mic|microphone|audio|camera|headset|device|terminology|glossary|assign|schedule|\.ics|privacy|phi|pii|record|transcrib|hipaa|t0|t1|t2|t3|invite|access|contact|support|login|sign[\s-]*in|account|billing|report|quality|session|notes|annotator|workspace|interpreter|organization)\b/i.test(question);
  const mentionsVoxRoute = /\bVOXRELAY\b|\/(?:app|contact|privacy|how-it-works|interpreters|organizations)/i.test(replyText || '');
  return domainQuery || mentionsVoxRoute;
}

const DOMAIN_RESEARCH_BRIEFS = [
  {
    match: /\b(cardio|heart|chest|ecg|ekg|triage|emergency|hospital|clinic|medical|intake|consent|قلب|طوارئ|عيادة)\b/i,
    title: 'Healthcare & Clinical Intake Terminology Prep',
    confidence: 'high',
    sources: [
      { id: 'REF-MED-1', title: 'VOXRELAY Medical Encounter Preparation Guide', href: '/how-it-works' },
      { id: 'KB-03', title: 'Multilingual glossary & script normalization', href: '/app/terminology' },
    ],
    summary:
      'Focus preparation on intake consent workflows, symptom-onset descriptors, medication reconciliation terms, and pre-session audio checks. Remember: VOXRELAY supports preparation around the session only and never stores patient identifiers or live clinical dialogue.',
    proposedTerms: [
      { label: 'Informed consent', source_lang: 'en', target_lang: 'ar', target_term: 'الموافقة المستنيرة', notes: 'Procedural intake consent prior to examination' },
      { label: 'Shortness of breath', source_lang: 'en', target_lang: 'ar', target_term: 'ضيق في التنفس', notes: 'Common triage intake symptom' },
      { label: 'Medication reconciliation', source_lang: 'en', target_lang: 'ar', target_term: 'مراجعة الأدوية الحالية', notes: 'Verifying active prescriptions and dosages' },
    ],
  },
  {
    match: /\b(legal|court|deposition|asylum|immigration|hearing|housing|tenant|attorney|محكمة|قانون|لجوء)\b/i,
    title: 'Community & Administrative Hearing Prep',
    confidence: 'high',
    sources: [
      { id: 'REF-ADM-1', title: 'Consecutive & Sight Translation Operational Checklist', href: '/interpreters' },
      { id: 'KB-05', title: 'T0–T3 Human-Led Boundaries', href: '/organizations' },
    ],
    summary:
      'Review procedural roles (officer, petitioner, counsel), oath and affirmation phrasing, and consecutive note-taking readiness. VOXRELAY does not provide legal advice or store case files.',
    proposedTerms: [
      { label: 'Sworn affirmation', source_lang: 'en', target_lang: 'ar', target_term: 'إقرار تحت القسم', notes: 'Opening procedural statement' },
      { label: 'Continuance request', source_lang: 'en', target_lang: 'ar', target_term: 'طلب تأجيل الجلسة', notes: 'Request to reschedule a procedural date' },
      { label: 'Stipulation', source_lang: 'en', target_lang: 'ar', target_term: 'اتفاق إجرائي', notes: 'Formal agreement on procedural facts' },
    ],
  },
  {
    match: /\b(video|vri|audio|mic|microphone|latency|bandwidth|setup|remote|صوت|فيديو|ميكروفون)\b/i,
    title: 'Remote Video & Audio (VRI) Operational Prep',
    confidence: 'high',
    sources: [
      { id: 'KB-07', title: 'Pre-session audio readiness check', href: '/app/device-check' },
      { id: 'KB-02', title: 'Assignment lifecycle & Session Focus', href: '/how-it-works' },
    ],
    summary:
      'Run the browser microphone check within 24 hours of start, confirm quiet room lighting, keep a backup wired headset ready, and use Session Focus during the call to record operational pause timestamps only.',
    proposedTerms: [
      { label: 'Audio latency', source_lang: 'en', target_lang: 'ar', target_term: 'زمن تأخر الصوت', notes: 'Signal delay affecting turn-taking' },
      { label: 'Clarification pause', source_lang: 'en', target_lang: 'ar', target_term: 'وقفة استيضاح', notes: 'Brief operational pause to verify a term' },
    ],
  },
];

export function buildWorkspaceSnapshot({ db, userId }) {
  if (!db || !userId) return { assignments: 0, terms: 0, openTickets: 0 };
  const assignments = db.prepare('SELECT COUNT(*) AS c FROM assignments WHERE owner_id = ?').get(userId)?.c || 0;
  const terms = db.prepare('SELECT COUNT(*) AS c FROM terms WHERE owner_id = ?').get(userId)?.c || 0;
  const openTickets =
    db.prepare("SELECT COUNT(*) AS c FROM support_tickets WHERE requester_id = ? AND status != 'closed'").get(userId)?.c || 0;
  return { assignments, terms, openTickets };
}

export async function buildWorkspaceSnapshotAsync({ db, supabase, userId }) {
  if (!userId) return { assignments: 0, terms: 0, openTickets: 0 };
  if (db) return buildWorkspaceSnapshot({ db, userId });
  if (!supabase) return { assignments: 0, terms: 0, openTickets: 0 };
  try {
    const [aRes, tRes, sRes] = await Promise.all([
      supabase.from('assignments').select('id', { count: 'exact', head: true }).eq('owner_id', userId),
      supabase.from('terms').select('id', { count: 'exact', head: true }).eq('owner_id', userId),
      supabase.from('support_requests').select('id', { count: 'exact', head: true }).eq('requester_id', userId).neq('status', 'closed'),
    ]);
    return {
      assignments: Number(aRes?.count || 0),
      terms: Number(tRes?.count || 0),
      openTickets: Number(sRes?.count || 0),
    };
  } catch {
    return { assignments: 0, terms: 0, openTickets: 0 };
  }
}

export async function runAssistantStream({ mode = 'ask', question, locale = 'en', role = 'visitor', route = '/', history = [], db, supabase = null, userId, emit }) {
  const sanitized = stripNavDirectives(redactPii(question));
  const safeHistory = normalizeConversationHistory(history);
  const lang = locale === 'ar' ? 'ar' : locale === 'bn' ? 'bn' : 'en';

  if (!sanitized) {
    emit({
      type: 'error',
      message:
        lang === 'ar'
          ? 'الرجاء إدخال سؤال.'
          : lang === 'bn'
            ? 'অনুগ্রহ করে একটি প্রশ্ন লিখুন।'
            : 'Please enter a question.',
    });
    return;
  }

  const preAdapter = getAiAdapter();
  if (IDENTITY_RE.test(sanitized) && !preAdapter.enabled) {
    const identityText =
      lang === 'ar'
        ? '### مساعد عمل VOXRELAY\n\n- **الاسم:** مساعد عمل VOXRELAY (Grounded KB).\n- **المهام:** المساعدة في الجدولة واستيراد `.ics`، فحص الجهاز، القاموس، وقواعد الخصوصية.\n- **حدود الأمان:** لا أسجل الصوت ولا أترجم المحادثات الحية (المستوى T3 للبشر فقط).'
        : lang === 'bn'
          ? '### VOXRELAY কর্মক্ষেত্র সহকারী\n\n- **নাম:** VOXRELAY কর্মক্ষেত্র সহকারী (Grounded KB)।\n- **কাজ:** সময়সূচী ও `.ics` আমদানি, ডিভাইস পরীক্ষা, পরিভাষা এবং গোপনীয়তা নীতিতে সাহায্য করা।\n- **সীমা:** আমি কোনো অডিও রেকর্ড করি না বা লাইভ অনুবাদ করি না (T3 মানব-বিচারসীমা)।'
          : "### VOXRELAY Work Assistant\n\n- **Name:** VOXRELAY Work Assistant (grounded workspace & KB helper).\n- **How I help:** Scheduling & `.ics` imports, terminology prep, device readiness, and T0–T3 privacy rules.\n- **Safety boundary:** Zero audio recording and no live translation (T3 human-only).";
    emit({ type: 'meta', direct: true });
    emit({ type: 'delta', text: identityText });
    emit({ type: 'quick_chips', show: true });
    return;
  }

  if (GREETING_RE.test(sanitized) && !preAdapter.enabled) {
    if (mode === 'research') {
      const researchPrompt =
        lang === 'ar'
          ? '### أدخل موضوع الجلسة للتحضير\n\n- اكتب مجال الجلسة مثل: **استقبال أمراض القلب** أو **جلسة هجرة** أو **فحص الفيديو (VRI)**.\n- سأجهز لك ملخص التحضير والمصطلحات المقترحة لحفظها في القاموس.'
          : lang === 'bn'
            ? '### প্রস্তুতির জন্য সেশনের বিষয় লিখুন\n\n- যেমন: **cardiology intake**, **immigration hearing**, অথবা **video remote setup**।\n- আমি পরিভাষা ও প্রস্তুতির সংক্ষিপ্তসার তৈরি করে দেব।'
            : '### Share a Session Topic for Prep\n\n- Enter a domain or encounter topic (for example: **cardiology intake**, **immigration hearing**, or **VRI audio setup**).\n- I will generate a concise prep brief and suggested glossary terms.';
      emit({ type: 'meta', direct: true });
      emit({ type: 'delta', text: researchPrompt });
      emit({ type: 'quick_chips', show: true });
      return;
    }

    const greetingText =
      lang === 'ar'
        ? 'مرحباً! أنا مساعد عمل VOXRELAY. كيف يمكنني مساعدتك اليوم؟ يمكنك سؤالي عن الجدولة واستيراد .ics، الخصوصية وعدم التسجيل، فحص الجهاز، أو مستويات T0–T3 — أو اختيار موضوع سريع أدناه.'
        : lang === 'bn'
          ? 'হ্যালো! আমি VOXRELAY কর্মক্ষেত্র সহকারী। সময়সূচী ও .ics আমদানি, গোপনীয়তা, ডিভাইস পরীক্ষা, বা T0–T3 নীতি সম্পর্কে প্রশ্ন করুন বা নিচের যেকোনো বিষয়ে ক্লিক করুন।'
          : "Hello! I'm the VOXRELAY Work Assistant. How can I help you today? Pick a quick topic below or ask about scheduling, privacy, device readiness, or billing.";
    emit({ type: 'meta', direct: true });
    emit({ type: 'delta', text: greetingText });
    emit({ type: 'quick_chips', show: true });
    return;
  }

  // Memory / fresh-start help: in-scope product guidance, always answered directly.
  if (MEMORY_WIPE_RE.test(sanitized)) {
    const wipeText =
      lang === 'ar'
        ? 'بكل سرور 😊 اضغط **جلسة جديدة** في أعلى هذه اللوحة، وستُمحى ذاكرة هذه المحادثة في هذا التبويب فورًا. لا أستطيع الوصول إلى تخزين المتصفح أو الجهاز بنفسي — فمسح بيانات الموقع بالكامل موجود في إعدادات بيانات الموقع بالمتصفح نفسه. صفحة جديدة تمامًا — ما الذي نجهّزه أولًا؟'
        : lang === 'bn'
          ? 'অবশ্যই 😊 এই প্যানেলের উপরিভাগে **নতুন সেশন**-এ ট্যাপ করুন, আর এই ট্যাবের কথোপকথনের স্মৃতি তৎক্ষণাৎ মুছে যাবে। আমি নিজে ব্রাউজার বা ডিভাইস স্টোরেজে পৌঁছাতে পারি না — পুরো সাইট-ডেটা মুছে ফেলা ব্রাউজারের নিজস্ব সাইট ডেটা সেটিংসে থাকে। একদম নতুন শুরু — প্রথমে কী প্রস্তুত করব?'
          : "Happy to — you don't even need me for that one 😊 Tap **New session** at the top of this panel and this tab's memory of our chat is wiped instantly. I can't reach into your browser or device storage myself, so a full site-data clear lives in your browser's own Site data settings — but New session handles everything I remember here. Fresh slate — what are we prepping first?";
    emit({ type: 'meta', direct: true });
    emit({ type: 'delta', text: wipeText });
    emit({ type: 'quick_chips', show: true });
    return;
  }

  // Hard policy guardrail: never interpret, translate live speech, record, or give clinical/legal advice.
  const isDictionaryAsk = DICTIONARY_ASK_RE.test(sanitized) && sanitized.length <= 90 && !/\b(patient|doctor|session|live|call|visit)\b/i.test(sanitized);
  if (LIVE_INTERPRET_RE.test(sanitized) && !isDictionaryAsk) {
    const refusalText =
      lang === 'ar'
        ? 'لا يقوم VOXRELAY بالترجمة الفورية أو التحريرية لمحتوى الجلسات، ولا بالتسجيل أو تقديم استشارات طبية أو قانونية. يمكنك استخدام وضع **البحث والتحضير** لإعداد قائمة مصطلحات قبل الجلسة، أو التصعيد لفريق الدعم البشري.'
        : 'VOXRELAY does not translate or interpret live session content, record/transcribe audio, or provide medical or legal advice (T3 human-only boundary). You can switch to **Research** mode for pre-session subject preparation or escalate this question to human support.';
    emit({ type: 'meta', direct: true });
    emit({ type: 'delta', text: refusalText });
    emit({
      type: 'citations',
      items: [{ id: 'KB-01', title: 'What VOXRELAY does and never does', href: '/privacy' }],
    });
    emit({ type: 'offer_ticket', reason: 'policy_boundary' });
    return;
  }

  if (HUMAN_ESCALATE_RE.test(sanitized) && mode === 'ask') {
    const kbMatches = searchKnowledgeBase(sanitized, lang, 2);
    const msg =
      lang === 'ar'
        ? 'يمكنك فتح تذكرة دعم بشري مباشرة من الزر أدناه وسيرفق النظام ملخص سؤالك لفريق الدعم.'
        : 'You can open a human support ticket directly below. Your question summary will be attached so a coordinator or support staff member can follow up.';
    emit({ type: 'meta', direct: true });
    emit({ type: 'delta', text: msg });
    emit({
      type: 'citations',
      items: kbMatches.map((m) => ({ id: m.id, title: m.title[lang] || m.title.en, href: m.href })),
    });
    emit({ type: 'offer_ticket', reason: 'user_requested' });
    return;
  }

  if (mode === 'research') {
    emit({ type: 'step', step: 'planning', label: lang === 'ar' ? 'تخطيط محاور البحث والتحضير...' : 'Planning subject & terminology search...' });
    await new Promise((r) => setTimeout(r, 80));

    emit({ type: 'step', step: 'searching', label: lang === 'ar' ? 'البحث في قاعدة المعرفة والمراجع التشغيلية...' : 'Searching knowledge base & domain terminology references...' });
    await new Promise((r) => setTimeout(r, 90));

    const kbMatches = searchKnowledgeBase(sanitized, lang, 3);
    const domain = DOMAIN_RESEARCH_BRIEFS.find((b) => b.match.test(sanitized));

    emit({ type: 'step', step: 'synthesizing', label: lang === 'ar' ? 'تلخيص موجز التحضير واقتراح المصطلحات...' : 'Synthesizing prep brief & candidate terms...' });
    await new Promise((r) => setTimeout(r, 60));

    const adapter = getAiAdapter();
    if (adapter.enabled) {
      try {
        const kbContext = kbMatches
          .map((m) => `[${m.id}] ${m.title[lang] || m.title.en}: ${m.summary[lang] || m.summary.en}`)
          .join('\n');
        const domainContext = domain
          ? `Curated brief (${domain.title}): ${domain.summary}\nSuggested terms: ${domain.proposedTerms.map((t) => `${t.label} -> ${t.target_term}`).join(', ')}`
          : 'No pre-built domain pack matched; synthesize strictly from interpreting preparation standards and VOXRELAY capabilities.';
        const userPrompt = [
          `INTERPRETER PREP TOPIC: ${sanitized}`,
          `MATCHED KB:\n${kbContext || 'None directly matched.'}`,
          domainContext,
        ].join('\n\n');
        const aiRes = await adapter.complete({
          systemPrompt: buildAgentSystemPrompt({ locale: lang, mode: 'research', role, route }),
          userPrompt,
          temperature: 0.25,
          maxTokens: 700,
        });
        emit({ type: 'meta', provider: aiRes.provider, model: aiRes.model });
        emit({ type: 'delta', text: aiRes.text });
        emit({
          type: 'citations',
          items: domain ? domain.sources : kbMatches.map((m) => ({ id: m.id, title: m.title[lang] || m.title.en, href: m.href })),
        });
        if (domain?.proposedTerms) emit({ type: 'proposed_terms', terms: domain.proposedTerms });
        return;
      } catch {
        // Automatic fallback to deterministic brief below if all configured AI providers fail.
      }
    }

    if (domain) {
      const bulletSteps = domain.proposedTerms
        .slice(0, 3)
        .map((t) => `- **${t.label}** — ${t.target_term}${t.notes ? ` (${t.notes})` : ''}`)
        .join('\n');
      emit({
        type: 'delta',
        text: `### ${domain.title}\n\n${domain.summary}\n\n- **Confidence:** ${domain.confidence}\n${bulletSteps}\n- Review and click **Save** below to add terms to your glossary.`,
      });
      emit({ type: 'citations', items: domain.sources });
      emit({ type: 'proposed_terms', terms: domain.proposedTerms });
      return;
    }

    const fallbackSummary =
      kbMatches.length > 0
        ? `### Subject & Workspace Preparation Brief\n\n${kbMatches
            .slice(0, 2)
            .map((m) => `- **${m.title[lang] || m.title.en}:** ${m.summary[lang] || m.summary.en}`)
            .join('\n')}\n\n- **Confidence:** medium — add custom terms in Terminology or escalate to human support.`
        : `### Research Brief\n\n- No domain pack matched **"${sanitized}"** in the offline reference set.\n- Add custom terms in Terminology or open a support ticket for coordinator guidance.`;

    emit({ type: 'delta', text: fallbackSummary });
    emit({
      type: 'citations',
      items: kbMatches.map((m) => ({ id: m.id, title: m.title[lang] || m.title.en, href: m.href })),
    });
    if (kbMatches.length === 0) emit({ type: 'offer_ticket', reason: 'no_research_match' });
    return;
  }

  // Ask mode: grounded KB + workspace records + optional Gemini <-> Groq circuit-breaker adapter
  const isFirstTurn = safeHistory.length === 0;
  const navIntent = detectNavigationIntent(sanitized, safeHistory);
  const kbMatches = searchKnowledgeBase(sanitized, lang, 3);
  const snapshot = await buildWorkspaceSnapshotAsync({ db, supabase, userId });

  const adapter = getAiAdapter();
  if (adapter.enabled) {
    try {
      emit({
        type: 'step',
        step: 'understanding',
        label: lang === 'ar' ? 'تحليل الطلب وسياق المحادثة…' : isFirstTurn ? 'Understanding intent & auth state…' : 'Reading conversation context…',
      });
      const kbContext = kbMatches
        .map((m) => {
          const bullets = (m.bullets?.[lang] || m.bullets?.en || []).join(' | ');
          return `[${m.id}] ${m.title[lang] || m.title.en} (${m.href}): ${m.summary[lang] || m.summary.en}${bullets ? ` — ${bullets}` : ''}`;
        })
        .join('\n');
      emit({
        type: 'step',
        step: 'grounding',
        label: navIntent
          ? lang === 'ar'
            ? `تجهيز المسار الآمن نحو ${navIntent.label}…`
            : `Resolving route & access check for ${navIntent.label}…`
          : lang === 'ar'
            ? 'مراجعة قاعدة المعرفة وسياق الحديث…'
            : 'Checking VoxRelay knowledge & reply structure…',
      });
      const authStateLine = userId
        ? 'USER AUTH STATE: SIGNED IN (user has an active workspace session and can open `/app/*` directly).'
        : 'USER AUTH STATE: SIGNED OUT (public visitor — for ANY `/app/*` destination such as `/app/notes`, you MUST chain sign-in first with `[[NAV:/login?returnTo=/app/notes]]`).';
      const snapshotContext = userId
        ? `Authenticated workspace snapshot: ${snapshot.assignments} assignments, ${snapshot.terms} personal glossary terms, ${snapshot.openTickets} open support tickets.`
        : 'Caller is not signed in (public visitor mode). Do not invent personal assignment or ticket counts.';
      const userPrompt = [
        `USER MESSAGE: ${sanitized}`,
        `CONVERSATION STATE: ${isFirstTurn ? 'First turn of conversation.' : `Ongoing conversation (${safeHistory.length} prior turns in history — DO NOT re-greet or act like a stranger).`}`,
        authStateLine,
        snapshotContext,
        `RETRIEVED KNOWLEDGE BASE:\n${kbContext || 'No VOXRELAY KB article matched. If the message is unrelated to VOXRELAY or interpreter preparation, politely decline in 1-2 warm sentences (no external links, no off-topic answers) and offer 2-3 crisp VOXRELAY bullets.'}`,
      ].join('\n\n');
      const aiRes = await adapter.complete({
        systemPrompt: buildAgentSystemPrompt({ locale: lang, mode: 'ask', role, route }),
        userPrompt,
        history: safeHistory,
        temperature: 0.2,
        maxTokens: 520,
      });
      const { cleanText, navTo } = extractNavDirective(aiRes.text);
      const rawNavTarget = navTo || navIntent?.route || null;
      const finalNavTarget = rawNavTarget ? chainAuthIfNeeded(rawNavTarget, Boolean(userId)) : null;

      emit({ type: 'meta', provider: aiRes.provider, model: aiRes.model });
      emit({
        type: 'delta',
        text:
          cleanText ||
          (finalNavTarget
            ? `Taking you to [${finalNavTarget.startsWith('/login?returnTo=') ? 'Sign In' : navIntent?.label || 'that page'}](${finalNavTarget}) now! ✨`
            : aiRes.text),
      });
      if (finalNavTarget) {
        emit({ type: 'navigate', to: finalNavTarget });
      }
      if (shouldAttachCitations(sanitized, cleanText || aiRes.text, kbMatches, finalNavTarget)) {
        emit({
          type: 'citations',
          items: kbMatches.slice(0, 2).map((m) => ({ id: m.id, title: m.title[lang] || m.title.en, href: m.href })),
        });
      }
      if (isFirstTurn && GREETING_RE.test(sanitized)) {
        emit({ type: 'quick_chips', show: true });
      }
      return;
    } catch {
      // Automatic fallback to deterministic greeting, navigation, or KB answer if all configured AI providers fail.
    }
  }

  if (navIntent) {
    const finalNavTarget = chainAuthIfNeeded(navIntent.route, Boolean(userId));
    const needsAuthFirst = Boolean(!userId && navIntent.route.startsWith('/app') && finalNavTarget);
    const navReply =
      lang === 'ar'
        ? needsAuthFirst
          ? `بالتأكيد! سأنقلك الآن إلى [تسجيل الدخول](${finalNavTarget}) أولاً، وبعدها مباشرة إلى **${navIntent.label}** ✨`
          : `بالتأكيد! أفتح لك الآن [${navIntent.label}](${finalNavTarget}) ✨`
        : needsAuthFirst
          ? `On it! Taking you to [Sign In](${finalNavTarget}) first — as soon as you sign in, you’ll land straight in **${navIntent.label}** ✨`
          : `Opening [${navIntent.label}](${finalNavTarget}) for you now! ✨`;
    emit({ type: 'meta', direct: true });
    emit({ type: 'delta', text: navReply });
    if (finalNavTarget) {
      emit({ type: 'navigate', to: finalNavTarget });
    }
    return;
  }

  if (GREETING_RE.test(sanitized) || CASUAL_CHECKIN_RE.test(sanitized)) {
    const greetingText =
      lang === 'ar'
        ? 'أهلاً بك! 👋 يسعدني مساعدتك اليوم — هل تود استكشاف VOXRELAY أو الانتقال لأحد الأدوات أو سؤالاً سريعاً؟'
        : CASUAL_CHECKIN_RE.test(sanitized)
          ? "Doing great, bro! 👋 Ready whenever you are — want to explore VoxRelay, jump straight into a tool, or chat through an idea?"
          : "Hey there! 👋 Welcome to VoxRelay — ask me anything about interpreter prep, terminology, access, or ask me to open any page for you!";
    emit({ type: 'meta', direct: true });
    emit({ type: 'delta', text: greetingText });
    emit({ type: 'quick_chips', show: true });
    return;
  }

  if (/\b(?:need\s+(?:my\s+)?id|government\s+id|connect\s+(?:with\s+)?interpreters?|need\s+to\s+connect|(?:where|hwere|how)\b.*\bconnect\b.*\binterpreters?)\b/i.test(sanitized)) {
    emit({ type: 'meta', direct: true });
    emit({
      type: 'delta',
      text: "You can connect and request interpreter or organization access on [Request Access](/contact) — no government ID needed! 👋\n\n- **How it works:** Submit your role, languages, and email at [Contact](/contact) to receive a single-use invite link.\n- **Interpreter tools:** Explore the full workflow at [Interpreters](/interpreters).",
    });
    return;
  }

  if (/\b(can'?t\s+sleep|cant\s+sleep|trouble\s+sleeping|insomnia)\b/i.test(sanitized)) {
    emit({ type: 'meta', direct: true });
    emit({
      type: 'delta',
      text: "Rough night! 😴 Try stepping away from bright screens for 15 minutes, dimming the room, and taking a few slow breaths (in 4s, hold 7s, out 8s). If sleeplessness keeps sticking around, definitely check in with a doctor too!",
    });
    return;
  }

  if (kbMatches.length === 0) {
    const ungrounded =
      lang === 'ar'
        ? 'لم أجد إجابة موثقة لهذا السؤال في قاعدة معرفة VOXRELAY. يمكنك تصعيد السؤال إلى الدعم البشري أدناه.'
        : "I couldn't find a verified answer for that in the VOXRELAY knowledge base. You can escalate this directly to human support below.";
    emit({ type: 'delta', text: ungrounded });
    emit({ type: 'citations', items: [] });
    emit({ type: 'offer_ticket', reason: 'ungrounded' });
    return;
  }

  const top = kbMatches[0];
  const topTitle = top.title[lang] || top.title.en;
  const topBullets = (top.bullets?.[lang] || top.bullets?.en || [top.summary[lang] || top.summary.en])
    .slice(0, 4)
    .map((b) => `- ${b}`)
    .join('\n');

  const structuredFallback =
    `### ${topTitle} [${top.id}]\n${topBullets}` +
    (userId
      ? lang === 'ar'
        ? `\n\n- **مساحتك الحالية:** ${snapshot.assignments} مهام · ${snapshot.terms} مصطلحات · ${snapshot.openTickets} تذاكر`
        : `\n\n- **Your workspace:** ${snapshot.assignments} assignments · ${snapshot.terms} terms · ${snapshot.openTickets} open tickets`
      : '');

  const answerText = structuredFallback;

  emit({ type: 'delta', text: answerText });
  emit({
    type: 'citations',
    items: kbMatches.slice(0, 2).map((m) => ({ id: m.id, title: m.title[lang] || m.title.en, href: m.href })),
  });
}

export function buildLocalNotesFallback({ action = 'tidy', notes = '', turns = [] }) {
  const cleanNotes = redactPii(notes).trim();
  const safeTurns = (turns || []).map((t) => ({
    speaker: String(t.speaker || 'Interpreter'),
    lang: String(t.lang || 'English'),
    text: redactPii(t.text).trim(),
    ts: String(t.ts || '00:00'),
  })).filter((t) => t.text);

  if (action === 'label') {
    return safeTurns.length
      ? safeTurns.map((t) => `[${t.ts}] ${t.speaker} (${t.lang}): ${t.text}`).join('\n')
      : cleanNotes || 'No session lines yet.';
  }

  if (action === 'actions') {
    const lines = (safeTurns.map((t) => t.text).join('\n') + '\n' + cleanNotes)
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const picked = lines.filter((t) =>
      /\b(follow|call|send|schedule|review|confirm|bring|check|book|ask|next|need|must|should|appointment)\b/i.test(t)
    );
    const chosen = picked.length ? picked : lines.slice(-3);
    return chosen.length ? chosen.map((t, i) => `${i + 1}. ${t}`).join('\n') : 'No action items yet.';
  }

  if (action === 'debrief') {
    return [
      'Debrief prompts:',
      '- What went smoothly in pacing and turn-taking?',
      '- Were any specialized terms ambiguous or worth adding to Terminology?',
      '- Did any speaker need clarification or pace pauses?',
      '- Are all operational follow-ups captured without patient identifiers?',
    ].join('\n');
  }

  if (action === 'details') {
    const combined = [cleanNotes, ...safeTurns.map((t) => `${t.speaker}: ${t.text}`)].filter(Boolean).join('\n');
    const detailMatches = combined.match(/\b(?:\d+(?:\.\d+)?\s*(?:mg|ml|mcg|days?|weeks?|months?|hours?|am|pm|%)|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{1,2}:\d{2})\b/gi) || [];
    const hardTerms = [...new Set((combined.match(/\b[a-z]{8,}\b/gi) || []).slice(0, 8))];
    const parts = [];
    if (hardTerms.length) {
      parts.push('### Hard-to-Spell Terms & Proper Words', ...hardTerms.map((w) => `- **${w}**`));
    }
    if (detailMatches.length) {
      parts.push('', '### Easy-to-Miss Details', ...[...new Set(detailMatches)].slice(0, 8).map((d) => `- **${d}**`));
    }
    if (safeTurns.length) {
      parts.push('', '### Who Said What', ...safeTurns.slice(0, 8).map((t) => `- **${t.speaker}:** ${t.text}`));
    }
    return parts.join('\n') || 'Add a few session notes or shorthand lines first to extract key details.';
  }

  if (action === 'summary') {
    const langs = [...new Set(safeTurns.map((t) => t.lang))];
    const parts = [];
    if (safeTurns.length) {
      parts.push(`Session flow (${safeTurns.length} notes · Languages: ${langs.join(', ') || 'Unspecified'}):`);
      parts.push(...safeTurns.slice(0, 8).map((t) => `- ${t.speaker}: ${t.text}`));
    }
    if (cleanNotes) {
      parts.push('', 'Interpreter notes:', cleanNotes);
    }
    return parts.join('\n') || 'Add a few shorthand lines or session notes first.';
  }

  // tidy (Flow Clean default): strip fillers, expand shorthand arrows/symbols, tidy punctuation
  const source = cleanNotes || safeTurns.map((t) => `${t.speaker}: ${t.text}`).join('\n');
  if (!source) return 'Write a few shorthand notes above first.';
  return source
    .replace(/\b(?:um+|uh+|er+|ah+)\b[\s,]*/gi, '')
    .replace(/\s*→\s*/g, ' leads to ')
    .replace(/\s*↑\s*/g, ' increased ')
    .replace(/\s*↓\s*/g, ' decreased ')
    .replace(/\s*≠\s*/g, ' differs from ')
    .replace(/\s*✓\s*/g, ' confirmed ')
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((line) => {
      const cap = line.charAt(0).toUpperCase() + line.slice(1);
      return /[.!?…]$/.test(cap) ? cap : `${cap}.`;
    })
    .join('\n');
}

export async function runNotesFlow({ action = 'tidy', notes = '', turns = [], glossary = [], locale = 'en' }) {
  const safeNotes = redactPii(notes).trim();
  const safeTurns = (turns || []).map((t) => ({
    speaker: String(t.speaker || 'Interpreter').slice(0, 40),
    lang: String(t.lang || 'English').slice(0, 40),
    text: redactPii(t.text).trim(),
    ts: String(t.ts || '00:00').slice(0, 16),
  })).filter((t) => t.text);

  const combinedInput = `${safeNotes}\n${safeTurns.map((t) => t.text).join('\n')}`.trim();
  if (!combinedInput) {
    return {
      ok: true,
      refused: false,
      provider: 'local-flow',
      text: buildLocalNotesFallback({ action, notes: safeNotes, turns: safeTurns }),
    };
  }

  if (/\b(diagnose|prescribe|legal\s+advice|medical\s+advice|verdict|lawsuit)\b|تشخيص|وصفة\s+طبية/i.test(combinedInput)) {
    return {
      ok: true,
      refused: true,
      provider: 'policy-guard',
      text: 'VOXRELAY Note Flow organizes interpreter preparation and operational notes only—it does not generate clinical diagnoses, prescriptions, or legal advice (T3 human-only boundary).',
    };
  }

  const adapter = getAiAdapter();
  if (adapter.enabled && action !== 'label') {
    try {
      const glossaryText = (glossary || [])
        .slice(0, 30)
        .map((g) => `- ${g.term}${g.translation ? ` = ${g.translation}` : ''}`)
        .join('\n');
      const turnText = safeTurns.length
        ? safeTurns.map((t) => `[${t.ts}] ${t.speaker} (${t.lang}): ${t.text}`).join('\n')
        : 'None';
      const userPrompt = [
        glossaryText ? `INTERPRETER GLOSSARY (preserve exact spelling):\n${glossaryText}` : 'INTERPRETER GLOSSARY: None provided.',
        `SESSION FLOW LINES:\n${turnText}`,
        `INTERPRETER SHORTHAND PAD:\n${safeNotes || 'None'}`,
      ].join('\n\n');
      const aiRes = await adapter.complete({
        systemPrompt: buildNoteTakerSystemPrompt({ action, locale }),
        userPrompt,
        temperature: 0.15,
        maxTokens: 900,
      });
      return {
        ok: true,
        refused: false,
        provider: aiRes.provider,
        model: aiRes.model,
        text: aiRes.text,
      };
    } catch {
      // Automatic fallback to deterministic local flow if all AI providers fail/trip circuit.
    }
  }

  return {
    ok: true,
    refused: false,
    provider: 'local-flow',
    text: buildLocalNotesFallback({ action, notes: safeNotes, turns: safeTurns }),
  };
}

export async function runNotesAudioTranscribe({ audio_base64, mime_type = 'audio/webm', glossary = [] }) {
  const adapter = getAiAdapter();
  if (!adapter.enabled) {
    return {
      ok: false,
      speechDetected: false,
      transcript: '',
      provider: 'none',
      error: 'No AI speech provider key (GROQ_API_KEY or GEMINI_API_KEY) is configured.',
    };
  }
  const promptHint = (glossary || []).slice(0, 25).join(', ');
  const res = await adapter.transcribeAudio({
    audioBase64: audio_base64,
    mimeType: mime_type,
    promptHint,
  });
  const cleanTranscript = redactPii(res.text || '').trim();
  return {
    ok: true,
    speechDetected: Boolean(cleanTranscript),
    transcript: cleanTranscript,
    provider: res.provider,
    model: res.model,
  };
}

export function hashQuestion(q) {
  return crypto.createHash('sha256').update(String(q || '')).digest('hex').slice(0, 16);
}
