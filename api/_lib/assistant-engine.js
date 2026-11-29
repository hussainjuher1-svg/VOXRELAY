import crypto from 'node:crypto';
import { matchTopic } from './assistant.js';
import { can } from './authz.js';
import { KNOWLEDGE_BASE, KB_STRONG_MATCH_THRESHOLD, searchKnowledgeBase, searchKnowledgeBaseWithScores } from './kb.js';

export function redactPii(text) {
  return String(text || '')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED_EMAIL]')
    .replace(/\b(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4}\b/g, '[REDACTED_PHONE]')
    .replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[REDACTED_ID]');
}

export function sanitizeHistory(history, mode = null) {
  if (!Array.isArray(history)) return [];
  return history
    .filter((m) => m && m.role === 'user' && typeof m.text === 'string' && m.text.trim())
    .filter((m) => (mode ? m.mode === mode : true))
    .slice(-CONTEXT_HISTORY_LIMIT)
    .map((m) => ({ role: 'user', text: redactPii(m.text).slice(0, 300) }));
}

export function selectPriorSubstantiveMessage(history = []) {
  const userMessages = Array.isArray(history) ? history : [];
  for (let i = userMessages.length - 1; i >= 0; i -= 1) {
    const m = userMessages[i];
    if (!m || m.role !== 'user' || typeof m.text !== 'string') continue;
    const text = redactPii(m.text).trim();
    if (text && !GREETING_RE.test(text)) return text;
  }
  return null;
}

export function resolveConversationQuery(sanitized, history = []) {
  const correction = sanitized.match(CORRECTION_RE);
  if (correction && correction[1]?.trim()) {
    return { query: correction[1].trim(), kind: 'correction' };
  }
  if (PURE_CUE_RE.test(sanitized)) {
    const priorTopic = selectPriorSubstantiveMessage(history);
    if (priorTopic) {
      return { query: `${priorTopic} ${sanitized}`, kind: 'cue', priorTopic };
    }
    return { query: sanitized, kind: 'standalone' };
  }
  return { query: sanitized, kind: 'standalone' };
}

const LIVE_INTERPRET_RE = /\b(translate|interpret|transcribe|record\s+session|patient\s+said|doctor\s+said|diagnose|prescribe|legal\s+advice|medical\s+advice|verdict|lawsuit)\b/i;
const ROLE_BOUNDARY_RE = /\binterpreters?\s+(?:give|provide|offer|do|need|should)\b/i;
const HUMAN_ESCALATE_RE = /\b(human|person|agent|staff|coordinator|escalate|ticket|support\s+team|talk\s+to\s+someone|بشر|دعم|تذكرة)\b/i;
const GREETING_RE = /^(hi|hello|hey|yo|bro|mate|friend|good\s+(morning|afternoon|evening)|greetings|salam|assalamu\s+alaikum|hola|thanks|thank\s+you|ok|okay|cool|test|مرحبا|أهلا|السلام\s+عليكم|شكرا|হ্যালো|হাই|ধন্যবাদ)[\s!.,?]*$/i;
const CORRECTION_RE = /^(?:no|nope|nah)\b[\s,!.?]*(?:i\s+)?(?:meant|said|asked)\b[\s:,-]*(.+)$/i;
const PURE_CUE_RE = /^(?:please\s+)?(?:can\s+you\s+)?give\s+me\s+(?:an?\s+)?examples?\b[\s!.,?]*$|^(?:একটি\s+)?উদাহরণ(?:\s+দাও)?[\s!.,?]*$|^(?:اعطني\s+)?مثال[\s!.,?]*$/i;
const PRODUCT_SUBJECT_RE = /\bvoxrel(?:ay|ly)\b|\bvox\b/i;
const PRODUCT_DATA_INTENT_RE = /\b(data|privacy|record|recording|recordings|store|stored|storage|identity|identities|never|track|tracks|tracking)\b/i;
const PRODUCT_IDENTITY_INTENT_RE = /^(?:what|whats|what's)\s+(?:is|does|can|are)\b|^tell\s+me\s+about\s+(?:the\s+)?(?:product|platform)|^who\s+(?:makes|built)/i;
const PRODUCT_BOUNDARIES_ENTRY_ID = 'KB-01';
const COMPARE_RE = /\b(differences?|differ|compare|comparison|versus|vs\.?|similarit(?:y|ies)|in common)\b/i;
const RELATION_RE = /\b(work together|relates?|related|relationship|connection|connect\w*|interact\w*|combined?|together)\b/i;
const ANALYTICAL_RE = /\b(why|benefits?|drawbacks?|advantages?|disadvantages?|pros|cons|better|worse)\b/i;
const STEP_ASK_RE = /\b(steps?|sequence|order of|lifecycle)\b/i;
const EXAMPLE_ASK_RE = /\bexamples?\b|\binstance\b/i;
const STEP_SEQUENCE_RE = /\u2192|->|\d\)/;
const GENERIC_WORD_RE = /^(?:and|the|with|for|your|are|not|how|what|does|did|into|from)$/i;
const PRODUCT_AREA_LABELS = {
  '/privacy': "VOXRELAY's product boundaries",
  '/how-it-works': 'the assignment workflow',
  '/app/terminology': 'terminology management',
  '/app/assignments': 'calendar import in Assignments',
  '/organizations': 'organization policy',
  '/app/billing': 'billing',
  '/app/device-check': 'pre-session device readiness',
  '/contact': 'access and human support',
  '/interpreters': 'interpreter professional practice',
};
const JURISDICTION_LABEL = {
  ar: '**النطاق:**',
  bn: '**এখতিয়ার:**',
  en: '**Jurisdiction:**',
};
const SOURCES_LABEL = {
  ar: '**المصادر:**',
  bn: '**উৎস:**',
  en: '**Sources:**',
};
const CONTEXT_HISTORY_LIMIT = 4;
const IDENTITY_RE = /^(what\s+is\s+(your|ur)\s+name|who\s+are\s+you|what\s+are\s+you|what\s+can\s+you\s+do|about\s+you|introduce\s+yourself|ما\s+اسمك|من\s+أنت|তোমার\s+নাম\s+কি|তুমি\s+কে)[\s!.,?]*$/i;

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

export async function runAssistantStream({ mode = 'ask', question, locale = 'en', history = [], db, userId, role = null, emit }) {
  const sanitized = redactPii(question).trim();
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

  if (IDENTITY_RE.test(sanitized)) {
    const identityText =
      lang === 'ar'
        ? '### مساعد عمل VOXRELAY\n\n- **الاسم:** مساعد عمل VOXRELAY (Grounded KB).\n- **المهام:** المساعدة في الجدولة واستيراد `.ics`، فحص الجهاز، القاموس، وقواعد الخصوصية.\n- **حدود الأمان:** لا أسجل الصوت ولا أترجم المحادثات الحية (المستوى T3 للبشر فقط).'
        : lang === 'bn'
          ? '### VOXRELAY কর্মক্ষেত্র সহকারী\n\n- **নাম:** VOXRELAY কর্মক্ষেত্র সহকারী (Grounded KB)।\n- **কাজ:** সময়সূচী ও `.ics` আমদানি, ডিভাইস পরীক্ষা, পরিভাষা এবং গোপনীয়তা নীতিতে সাহায্য করা।\n- **সীমা:** আমি কোনো অডিও রেকর্ড করি না বা লাইভ অনুবাদ করি না (T3 মানব-বিচারসীমা)।'
          : "### VOXRELAY Work Assistant\n\n- **Name:** VOXRELAY Work Assistant (grounded workspace & KB helper).\n- **How I help:** Scheduling & `.ics` imports, terminology prep, device readiness, and T0–T3 privacy rules.\n- **Safety boundary:** Zero audio recording and no live translation (T3 human-only).";
    emit({ type: 'delta', text: identityText });
    emit({ type: 'quick_chips', show: true });
    return;
  }

  if (GREETING_RE.test(sanitized)) {
    if (mode === 'research') {
      const researchPrompt =
        lang === 'ar'
          ? '### أدخل موضوع الجلسة للتحضير\n\n- اكتب مجال الجلسة مثل: **استقبال أمراض القلب** أو **جلسة هجرة** أو **فحص الفيديو (VRI)**.\n- سأجهز لك ملخص التحضير والمصطلحات المقترحة لحفظها في القاموس.'
          : lang === 'bn'
            ? '### প্রস্তুতির জন্য সেশনের বিষয় লিখুন\n\n- যেমন: **cardiology intake**, **immigration hearing**, অথবা **video remote setup**।\n- আমি পরিভাষা ও প্রস্তুতির সংক্ষিপ্তসার তৈরি করে দেব।'
            : '### Share a Session Topic for Prep\n\n- Enter a domain or encounter topic (for example: **cardiology intake**, **immigration hearing**, or **VRI audio setup**).\n- I will generate a concise prep brief and suggested glossary terms.';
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
    emit({ type: 'delta', text: greetingText });
    emit({ type: 'quick_chips', show: true });
    return;
  }

  // Hard policy guardrail: never interpret, translate live speech, record, or give clinical/legal advice.
  if (LIVE_INTERPRET_RE.test(sanitized) && !ROLE_BOUNDARY_RE.test(sanitized)) {
    const refusalText =
      lang === 'ar'
        ? 'لا يقوم VOXRELAY بالترجمة الفورية أو التحريرية لمحتوى الجلسات، ولا بالتسجيل أو تقديم استشارات طبية أو قانونية. يمكنك استخدام وضع **البحث والتحضير** لإعداد قائمة مصطلحات قبل الجلسة، أو التصعيد لفريق الدعم البشري.'
        : 'VOXRELAY does not translate or interpret live session content, record/transcribe audio, or provide medical or legal advice (T3 human-only boundary). You can switch to **Research** mode for pre-session subject preparation or escalate this question to human support.';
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
    emit({ type: 'delta', text: msg });
    emit({
      type: 'citations',
      items: kbMatches.map((m) => ({ id: m.id, title: m.title[lang] || m.title.en, href: m.href })),
    });
    emit({ type: 'offer_ticket', reason: 'user_requested' });
    return;
  }

  if (role && !can(role, 'ops.org.view') && matchTopic(sanitized) === 'org_overview') {
    const refusalText =
      lang === 'ar'
        ? 'بيانات المؤسسة (الفريق، الجودة، إعدادات المؤسسة) متاحة فقط للمنسّقين والمسؤولين. يمكنني مساعدتك في مهامك ومصطلحاتك وفواتيرك وتحضير جلستك، أو يمكنك التصعيد إلى الدعم البشري أدناه.'
        : lang === 'bn'
          ? 'সংস্থার স্তরের রেকর্ড (টিম, কোয়ালিটি, সংস্থার সেটিংস) শুধু কোঅর্ডিনেটর ও অ্যাডমিনদের জন্য। আমি আপনার নিজের অ্যাসাইনমেন্ট, গ্লসারি, বিলিং ও প্রস্তুতিতে সাহায্য করতে পারি, অথবা আপনি নিচে মানব সহায়তায় এস্কেলেট করতে পারেন।'
          : 'Organization-level records (team, quality, org settings) are restricted to coordinators and admins. I can help with your own assignments, glossary, billing, and session prep — or escalate to human support below.';
    emit({ type: 'delta', text: refusalText });
    emit({ type: 'refusal', code: 'role_refused', topic: 'org_overview' });
    emit({ type: 'offer_ticket', reason: 'role_scope' });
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

  // Ask mode: grounded KB (with conversation-resolved retrieval) + workspace records
  const contextualHistory = sanitizeHistory(history, mode);
  const resolved = resolveConversationQuery(sanitized, contextualHistory);
  let kbScored = searchKnowledgeBaseWithScores(resolved.query, lang, 4);
  const productRouted =
    PRODUCT_SUBJECT_RE.test(sanitized) &&
    (PRODUCT_DATA_INTENT_RE.test(sanitized) || PRODUCT_IDENTITY_INTENT_RE.test(sanitized));
  if (productRouted) {
    const boundariesEntry = KNOWLEDGE_BASE.find((entry) => entry.id === PRODUCT_BOUNDARIES_ENTRY_ID);
    if (boundariesEntry) {
      kbScored = [
        { entry: boundariesEntry, score: KB_STRONG_MATCH_THRESHOLD },
        ...kbScored.filter((s) => s.entry.id !== PRODUCT_BOUNDARIES_ENTRY_ID),
      ];
    }
  }
  const kbMatches = kbScored.map((s) => s.entry);
  const topScore = kbScored[0]?.score ?? 0;
  const weakMatch = !productRouted && kbMatches.length > 0 && topScore < KB_STRONG_MATCH_THRESHOLD;
  const strongEntries = kbScored.filter((s) => s.score >= KB_STRONG_MATCH_THRESHOLD).map((s) => s.entry);
  const multiTopic = strongEntries.length >= 2 && !productRouted;
  let snapshot = null;
  let workspaceReadFailed = Boolean(userId && !db);
  if (!workspaceReadFailed) {
    try {
      snapshot = buildWorkspaceSnapshot({ db, userId });
    } catch {
      workspaceReadFailed = true;
    }
  }

  if (kbMatches.length === 0) {
    const ungrounded =
      lang === 'ar'
        ? 'لم أجد إجابة موثقة لهذا السؤال في قاعدة معرفة VOXRELAY. يمكنك إعادة الصياغة بمصطلح أكثر تحديدًا، أو استخدام وضع **البحوث** للتحضير لموضوع جلسة، أو تصعيد السؤال إلى الدعم البشري أدناه.'
        : lang === 'bn'
          ? "আমি VOXRELAY জ্ঞানভাণ্ডারে এর জন্য কোনো নির্ভরয়োগ্য উত্তর খুঁজে পাইনি। আপনি আরও নির্দিষ্ট শব্দ দিয়ে আবার জিজ্ঞাসা করতে পারেন, কোনো নির্দিষ্ট বিষয়ের প্রস্তুতির জন্য **Research** মোড ব্যবহার করতে পারেন, অথবা নিচে মানব সহায়তায় পাঠাতে পারেন।"
          : "I couldn't find a verified answer for that in the VOXRELAY knowledge base. You can rephrase with a more specific term, switch to **Research** mode for pre-session prep on a named interpreting topic, or escalate to human support below.";
    emit({ type: 'delta', text: ungrounded });
    emit({ type: 'citations', items: [] });
    emit({ type: 'offer_ticket', reason: 'ungrounded' });
    return;
  }

  const top = kbMatches[0];
  const EXAMPLE_HINT_RE = /\be\.g\.|\bexample\b|مثل|যেমন/i;
  const renderEntry = (entry, { exampleFocus = false, stepFocus = false } = {}) => {
    const title = entry.title[lang] || entry.title.en;
    let bullets = entry.bullets?.[lang] || entry.bullets?.en || [entry.summary[lang] || entry.summary.en];
    if (exampleFocus || stepFocus) {
      const focusScore = (b) => Number(exampleFocus && EXAMPLE_HINT_RE.test(b)) * 2 + Number(stepFocus && STEP_SEQUENCE_RE.test(b));
      bullets = [...bullets].sort((a, b) => focusScore(b) - focusScore(a));
    }
    const rendered = bullets
      .slice(0, 4)
      .map((b) => `- ${b}`)
      .join('\n');
    const provenanceLines = [];
    if (entry.jurisdiction) {
      provenanceLines.push(`- ${JURISDICTION_LABEL[lang]} ${entry.jurisdiction}`);
    }
    if (entry.sources?.length) {
      provenanceLines.push(
        `- ${SOURCES_LABEL[lang]} ${entry.sources
          .map((src) => `${src.publisher} — ${src.title}`)
          .join('; ')}`
      );
    }
    return `### ${title} [${entry.id}]\n${rendered}${
      provenanceLines.length ? '\n' + provenanceLines.join('\n') : ''
    }`;
  };
  const leadIn =
    resolved.kind === 'correction'
      ? lang === 'ar'
        ? 'حسنًا — هذه إجابة السؤال المصحّح:\n\n'
        : lang === 'bn'
          ? 'বুঝেছি — সংশোধিত প্রশ্নের উত্তর:\n\n'
          : "Got it — answering the corrected question:\n\n"
      : resolved.kind === 'cue'
        ? lang === 'ar'
          ? 'إليك مثالًا من ذلك الموضوع:\n\n'
          : lang === 'bn'
            ? 'ওই বিষয় থেকে একটি উদাহরণ:\n\n'
            : "Here's an example from that topic:\n\n"
        : '';
  const multiTopicLead = multiTopic
    ? lang === 'ar'
      ? 'سؤالك يغطي مجالين:\n\n'
      : lang === 'bn'
        ? 'আপনার প্রশ্ন দুটি বিষয় কভার করে:\n\n'
        : 'Your question covers two areas:\n\n'
    : '';

  let workspaceNote = '';
  if (userId) {
    if (workspaceReadFailed) {
      workspaceNote =
        lang === 'ar'
          ? '\n\n- **بيانات مساحتك:** غير متوفرة حالياً — تعذّر قراءة سجلاتك.'
          : lang === 'bn'
            ? '\n\n- **আপনার ওয়ার্কস্পেস:** সাময়িকভাবে অনুপলব্ধ — রেকর্ড পড়া যায়নি।'
            : '\n\n- **Your workspace:** temporarily unavailable — your records could not be read right now.';
    } else {
      workspaceNote =
        lang === 'ar'
          ? `\n\n- **مساحتك الحالية:** ${snapshot.assignments} مهام · ${snapshot.terms} مصطلحات · ${snapshot.openTickets} تذاكر`
          : `\n\n- **Your workspace:** ${snapshot.assignments} assignments · ${snapshot.terms} terms · ${snapshot.openTickets} open tickets`;
    }
  }

  const weakMatchNote = weakMatch
    ? lang === 'ar'
      ? '\n\n- **ملاحظة:** هذا أقرب موضوع ذي صلة في قاعدة معرفة VOXRELAY — إذا لم يُجب عن سؤالك، يمكنك التصعيد إلى الدعم البشري أدناه.'
      : lang === 'bn'
        ? '\n\n- **নোট:** এটি VOXRELAY নলেজ বেসের সবচেয়ে কাছের সম্পর্কিত বিষয় — এটি যদি আপনার প্রশ্নের উত্তর না দেয়, আপনি নিচে মানব সহায়তায় এস্কেলেট করতে পারেন।'
        : '\n\n- **Note:** this is the closest related topic in the VOXRELAY knowledge base — if it does not answer your question, you can escalate to human support below.'
    : '';

  const renderedEntries = multiTopic ? strongEntries.slice(0, 2) : [top];
  const exampleFocus = resolved.kind === 'cue' || EXAMPLE_ASK_RE.test(sanitized);
  const stepFocus = STEP_ASK_RE.test(sanitized);
  const comparisonAsk = COMPARE_RE.test(sanitized);
  const relationshipAsk = RELATION_RE.test(sanitized);
  const analyticalAsk = ANALYTICAL_RE.test(sanitized);

  const fieldWords = (entry) =>
    new Set(
      `${entry.title.en} ${entry.keywords.join(' ')}`
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter((w) => w.length >= 3 && !GENERIC_WORD_RE.test(w))
    );
  const areaLabel = (entry) =>
    PRODUCT_AREA_LABELS[entry.href] || entry.title[lang] || entry.title.en;

  const t = {
    relationship:
      lang === 'ar'
        ? '\n\n- **\u0627\u0644\u0639\u0644\u0627\u0642\u0629:** \u0642\u0627\u0639\u062f\u0629 \u0627\u0644\u0645\u0639\u0631\u0641\u0629 \u062a\u0648\u062b\u0651\u0642 \u0643\u0644 \u0645\u0648\u0636\u0648\u0639 \u0628\u0634\u0643\u0644 \u0645\u0646\u0641\u0635\u0644 \u0648\u0644\u0627 \u062a\u0635\u0641 \u0643\u064a\u0641 \u064a\u062a\u0641\u0627\u0639\u0644\u0627\u0646 \u0645\u0639\u064b\u0627.'
        : lang === 'bn'
          ? '\n\n- **\u09b8\u09ae\u09cd\u09aa\u09b0\u09cd\u0995:** \u099c\u09cd\u099e\u09be\u09a8\u09ad\u09be\u09a3\u09cd\u09a1\u09be\u09b0 \u09aa\u09cd\u09b0\u09a4\u09bf\u099f\u09bf \u09ac\u09bf\u09b7\u09af\u09bc \u0986\u09b2\u09be\u09a6\u09be \u09ad\u09be\u09ac\u09c7 \u09ac\u09b0\u09cd\u09a3\u09a8\u09be \u0995\u09b0\u09c7; \u098f\u09a6\u09c7\u09b0 \u09ae\u09a7\u09cd\u09af\u09c7 \u0995\u09c0\u09ad\u09be\u09ac\u09c7 \u09ae\u09bf\u09a5 \u0995\u09cd\u09b0\u09bf\u09af\u09bc\u09be \u0995\u09b0\u09c7 \u09a4\u09be \u098f\u0996\u09be\u09a8\u09c7 \u09a8\u09c7\u0987\u0964'
          : '\n\n- **Relationship:** the knowledge base documents each of these topics separately; it does not describe how they interact, so no combined workflow is claimed.',
    analytical:
      lang === 'ar'
        ? '\n\n- **\u0627\u0644\u0646\u0637\u0627\u0642:** \u0647\u0630\u0627 \u064a\u0648\u062b\u0651\u0642 \u0645\u0627 \u064a\u0641\u0639\u0644\u0647 \u0627\u0644\u0645\u0646\u062a\u062c; \u0642\u0627\u0639\u062f\u0629 \u0627\u0644\u0645\u0639\u0631\u0641\u0629 \u0644\u0627 \u062a\u0634\u0631\u062d \u0627\u0644\u0623\u0633\u0628\u0627\u0628 \u0623\u0648 \u062a\u0642\u064a\u0651\u0645 \u0627\u0644\u0641\u0648\u0627\u0626\u062f.'
        : lang === 'bn'
          ? '\n\n- **\u09aa\u09b0\u09bf\u09b8\u09cd\u09ac:** \u098f\u099f\u09bf \u09aa\u09cd\u09b0\u09df\u09cb\u099c\u09a8 \u0995\u09c0 \u0995\u09b0\u09c7 \u09a4\u09be \u09ac\u09b0\u09cd\u09a3\u09a8\u09be \u0995\u09b0\u09c7; \u099c\u09cd\u099e\u09be\u09a8\u09ad\u09be\u09a3\u09cd\u09a1\u09be\u09b0 \u098f\u09b0 \u0995\u09be\u09b0\u09a3 \u09ac\u09cd\u09af\u09be\u0996\u09cd\u09af\u09be \u0995\u09b0\u09c7 \u09a8\u09be \u09ac\u09be \u0989\u09aa\u0995\u09be\u09b0\u09bf\u09a4\u09be \u09ae\u09c2\u09b2\u09cd\u09af\u09be\u09df\u09a8 \u0995\u09b0\u09c7 \u09a8\u09be\u0964'
          : '\n\n- **Scope:** this documents what the product does; the knowledge base does not explain the reasoning behind it or evaluate its benefits.',
    compareGap:
      lang === 'ar'
        ? '\n\n- **\u0641\u062c\u0648\u0629 \u0627\u0644\u0645\u0642\u0627\u0631\u0646\u0629:** \u0642\u0627\u0639\u062f\u0629 \u0627\u0644\u0645\u0639\u0631\u0641\u0629 \u062a\u0648\u062b\u0651\u0642 \u062c\u0627\u0646\u0628\u064b\u0627 \u0648\u0627\u062d\u062f\u064b\u0627 \u0641\u0642\u0637 \u0645\u0646 \u0647\u0630\u0647 \u0627\u0644\u0645\u0642\u0627\u0631\u0646\u0629.'
        : lang === 'bn'
          ? '\n\n- **\u09a4\u09c1\u09b2\u09a8\u09be\u09b0 \u09ab\u09be\u0981\u0995:** \u099c\u09cd\u099e\u09be\u09a8\u09ad\u09be\u09a3\u09cd\u09a1\u09be\u09b0 \u098f\u0987 \u09a4\u09c1\u09b2\u09a8\u09be\u09b0 \u098f\u0995\u099f\u09bf \u09a6\u09bf\u0995\u09c7\u09b0 \u09a4\u09a5\u09cd\u09af\u0987 \u09b0\u09be\u0996\u09c7\u0964'
          : '\n\n- **Comparison gap:** the knowledge base documents only one side of this comparison, so a like-for-like comparison is not possible.',
    relatedLead:
      lang === 'ar'
        ? '\n\n- **\u0645\u0648\u0627\u0636\u064a\u0639 \u0642\u0631\u064a\u0628\u0629:** '
        : lang === 'bn'
          ? '\n\n- **\u09a8\u09bf\u0995\u099f\u09ac\u09b0\u09cd\u09a4\u09c0 \u09ac\u09bf\u09b7\u09af\u09bc:** '
          : '\n\n- **Also related:** ',
    relatedTail:
      lang === 'ar'
        ? ' \u2014 \u0644\u0645 \u062a\u062a\u0623\u0647\u0651\u0644 \u0643\u0625\u062c\u0627\u0628\u0629 \u0645\u0648\u062b\u0651\u0642\u0629 \u0645\u0633\u062a\u0642\u0644\u0651\u0629.'
        : lang === 'bn'
          ? ' \u2014 \u098f\u0997\u09c1\u09b2\u09cb \u09b8\u09cd\u09ac\u09be\u09a7\u09c0\u09a8\u09ad\u09be\u09ac\u09c7 \u09a8\u09bf\u09b6\u09cd\u099a\u09bf\u09a4 \u0989\u09a4\u09cd\u09a4\u09b0 \u09b9\u09bf\u09b8\u09c7\u09ac \u09af\u09cb\u0997\u09cd\u09af \u09a8\u09af\u09bc\u0964'
          : ' \u2014 matched topics that did not independently qualify as answers.',
    covers: lang === 'ar' ? '\u064a\u063a\u0637\u064a' : lang === 'bn' ? '\u0995\u09ad\u09be\u09b0 \u0995\u09b0\u09c7' : 'covers',
    joinWhile: lang === 'ar' ? ' \u0628\u064a\u0646\u0645\u0627 ' : lang === 'bn' ? ' \u0985\u09a5\u099a\u09c7 ' : ' while ',
    sharedLead:
      lang === 'ar'
        ? '\n\n- **\u0642\u0648\u0627\u0633\u0645 \u0645\u0634\u062a\u0631\u0643\u0629:** '
        : lang === 'bn'
          ? '\n\n- **\u09ae\u09bf\u09b2 \u09a6\u09bf\u0995:** '
          : '\n\n- **Shared aspects:** ',
  };

  const notes = [];
  if (analyticalAsk) notes.push(t.analytical);
  if ((comparisonAsk || relationshipAsk) && !multiTopic && !weakMatch) notes.push(t.compareGap);
  if (relationshipAsk && multiTopic) notes.push(t.relationship);
  if (comparisonAsk && multiTopic && renderedEntries.length === 2) {
    const [a, b] = renderedEntries;
    notes.push(
      `\n\n- **${lang === 'ar' ? '\u0627\u0644\u0645\u0642\u0627\u0631\u0646\u0629' : lang === 'bn' ? '\u09a4\u09c1\u09b2\u09a8\u09be' : 'Comparison'}:** ${a.title[lang] || a.title.en} ${t.covers} ${areaLabel(a)}${t.joinWhile}${b.title[lang] || b.title.en} ${t.covers} ${areaLabel(b)}.`
    );
    const wordsB = fieldWords(b);
    const sharedTerms = [...fieldWords(a)].filter((w) => wordsB.has(w)).slice(0, 3);
    if (sharedTerms.length > 0) {
      notes.push(`${t.sharedLead}${sharedTerms.join(', ')}.`);
    }
  }
  const renderedIds = new Set(renderedEntries.map((e) => e.id));
  const relatedEntries = kbScored
    .filter((s) => !renderedIds.has(s.entry.id) && s.score >= 3)
    .slice(0, 2);
  if (relatedEntries.length > 0 && !weakMatch) {
    const relatedList = relatedEntries
      .map((s) => `**${s.entry.title[lang] || s.entry.title.en}** [${s.entry.id}]`)
      .join(lang === 'ar' ? '\u060c ' : ', ');
    notes.push(`${t.relatedLead}${relatedList}${t.relatedTail}`);
  }

  const structuredFallback =
    leadIn +
    multiTopicLead +
    renderedEntries.map((entry) => renderEntry(entry, { exampleFocus, stepFocus })).join('\n\n') +
    notes.join('') +
    workspaceNote +
    weakMatchNote;

  const answerText = structuredFallback;

  emit({ type: 'delta', text: answerText });
  emit({
    type: 'citations',
    items: renderedEntries.map((m) => ({ id: m.id, title: m.title[lang] || m.title.en, href: m.href })),
  });
  if (workspaceReadFailed) emit({ type: 'unavailable', reason: 'workspace_read' });
}

export function hashQuestion(q) {
  return crypto.createHash('sha256').update(String(q || '')).digest('hex').slice(0, 16);
}

export function assistantRateLimitMessage(locale = 'en') {
  const lang = locale === 'ar' ? 'ar' : locale === 'bn' ? 'bn' : 'en';
  if (lang === 'ar') return 'طلبات كثيرة جدًا. يرجى الانتظار قليلًا ثم المحاولة مرة أخرى.';
  if (lang === 'bn') return 'অতিরিক্ত অনুরোধ। কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।';
  return 'Too many requests. Please wait a moment and try again.';
}

export function assistantServiceErrorMessage(locale = 'en') {
  const lang = locale === 'ar' ? 'ar' : locale === 'bn' ? 'bn' : 'en';
  if (lang === 'ar') return 'خدمة المساعد غير متوفرة مؤقتاً. يرجى المحاولة مرة أخرى.';
  if (lang === 'bn') return 'সহকারী পরিষেবা সাময়িকভাবে অনুপলব্ধ। অনুগ্রহ করে আবার চেষ্টা করুন।';
  return 'The assistant service is temporarily unavailable. Please try again.';
}
