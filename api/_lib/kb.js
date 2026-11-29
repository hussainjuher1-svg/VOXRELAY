export const KNOWLEDGE_BASE = [
  {
    id: 'KB-01',
    category: 'boundaries',
    href: '/privacy',
    title: {
      en: 'What VOXRELAY does and never does',
      ar: 'ما يفعله VOXRELAY وما لا يفعله أبداً',
    },
    summary: {
      en: 'VOXRELAY manages the operational workflow around remote interpreting sessions and never interprets, records audio, or stores client identities.',
      ar: 'يدير VOXRELAY سير العمل التشغيلي حول جلسات الترجمة عن بُعد ولا يترجم ولا يسجل الصوت ولا يحفظ بيانات العملاء.',
    },
    bullets: {
      en: [
        'Manages schedules, prep checklists, personal glossaries, device checks, billing logs, and human support.',
        'Never interprets, translates live dialogue, records audio, or transcribes sessions.',
        'Never stores patient, client, or caller identities (PHI/PII).',
      ],
      ar: [
        'يدير الجداول وقوائم التحضير ومسارد المصطلحات وفحص الأجهزة وسجلات الفوترة والدعم البشري.',
        'لا يترجم المحادثات الحية ولا يسجل الصوت ولا يفرغ الجلسات.',
        'لا يحفظ بيانات المرضى أو العملاء أو هوياتهم.',
      ],
    },
    keywords: ['privacy', 'record', 'recording', 'zero', 'transcript', 'translate', 'interpret', 'patient', 'phi', 'pii', 'never', 'boundary', 'boundaries', 'خصوصية', 'تسجيل', 'ترجمة', 'تفريغ'],
  },
  {
    id: 'KB-02',
    category: 'workflow',
    href: '/how-it-works',
    title: {
      en: 'Assignment lifecycle from offer to close-out',
      ar: 'دورة حياة المهمة من العرض حتى الإغلاق',
    },
    summary: {
      en: 'Assignments follow strict state transitions from offered through close-out, with a distraction-free Session Focus mode during live calls.',
      ar: 'تتبع المهام انتقالات حالة دقيقة من العرض حتى الإغلاق مع وضع التركيز أثناء الجلسة.',
    },
    bullets: {
      en: [
        'Workflow states: offered → scheduled → preparation_required → ready → in_progress → completed.',
        'Reschedule or cancel transitions are tracked with timestamps and audit events.',
        'Session Focus hides secondary UI during an active call and logs operational pauses only.',
      ],
      ar: [
        'مراحل المهمة: معروضة ← مجدولة ← تحتاج تحضيراً ← جاهزة ← قيد التنفيذ ← مكتملة.',
        'يتتبع النظام إعادة الجدولة والإلغاء بتوقيتات وسجل تدقيق.',
        'وضع التركيز يخفي التشتيت أثناء الجلسة ويسجل التوقفات التشغيلية فقط.',
      ],
    },
    keywords: ['assignment', 'assignments', 'schedule', 'workflow', 'offer', 'ready', 'session', 'close-out', 'status', 'lifecycle', 'مهمة', 'مهام', 'جدول', 'إغلاق'],
  },
  {
    id: 'KB-03',
    category: 'terminology',
    href: '/app/terminology',
    title: {
      en: 'Multilingual glossary, script search & CSV import/export',
      ar: 'المسرد متعدد اللغات والبحث واستيراد وتصدير CSV',
    },
    summary: {
      en: 'Terminology normalizes diacritics across scripts for instant search and supports UTF-8 / UTF-16 CSV import and Excel-safe BOM export.',
      ar: 'يوحد قسم المصطلحات علامات التشكيل عبر اللغات لبحث دقيق ويدعم استيراد وتصدير CSV بأمان.',
    },
    bullets: {
      en: [
        'Normalizes Latin accents, Arabic alef/teh/harakat, Hebrew nikud, and Devanagari (NFKC/NFD).',
        'Imports UTF-8 and UTF-16 CSV files with automatic BOM detection.',
        'Exports UTF-8 BOM CSV files so Arabic and multilingual characters open cleanly in Excel.',
      ],
      ar: [
        'يوحد التشكيل والهمزات والحركات عبر العربية والإنجليزية والعبرية والديفاناغاري.',
        'يدعم استيراد ملفات CSV بترميز UTF-8 وUTF-16 مع اكتشاف BOM تلقائياً.',
        'يصدر ملفات UTF-8 BOM لتفتح بشكل سليم في Excel.',
      ],
    },
    keywords: ['glossary', 'terminology', 'term', 'terms', 'csv', 'utf-8', 'utf-16', 'bom', 'arabic', 'search', 'excel', 'مصطلحات', 'مسرد', 'بحث'],
  },
  {
    id: 'KB-04',
    category: 'calendar',
    href: '/app/assignments',
    title: {
      en: 'Timing-only .ics calendar import & time zones',
      ar: 'استيراد تقويم .ics للتوقيت فقط والمناطق الزمنية',
    },
    summary: {
      en: 'Calendar .ics import reads start and end timestamps only while stripping titles, descriptions, and attendee data.',
      ar: 'يقرأ استيراد .ics أوقات البدء والانتهاء فقط ويتجاهل العناوين والوصف والحضور.',
    },
    bullets: {
      en: [
        'Drop or select an .ics file in Assignments to parse DTSTART and DTEND timestamps.',
        'Computes session start time and duration in minutes in your chosen time zone.',
        'Event summaries, attendee emails, and descriptions are discarded so client details never enter VOXRELAY.',
      ],
      ar: [
        'اسحب أو اختر ملف .ics في صفحة المهام لقراءة DTSTART وDTEND فقط.',
        'يحسب وقت البدء والمدة بالدقائق وفق منطقتك الزمنية.',
        'يتجاهل العناوين والوصف وبريد الحضور لحماية سرية العملاء.',
      ],
    },
    keywords: ['ics', 'calendar', 'import', 'scheduling', 'schedule', 'dtstart', 'dtend', 'timezone', 'time zone', 'utc', 'تقويم', 'استيراد', 'توقيت'],
  },
  {
    id: 'KB-05',
    category: 'policy',
    href: '/organizations',
    title: {
      en: 'T0–T3 assistance policy & human-only decisions',
      ar: 'سياسة المساعدة T0–T3 والقرارات البشرية فقط',
    },
    summary: {
      en: 'T0–T2 are optional admin-enabled operational assists, while T3 human judgment and live interpreting remain permanently locked.',
      ar: 'مستويات T0–T2 اختيارية وبموافقة المسؤول، بينما يبقى T3 مغلقاً للقرار البشري فقط.',
    },
    bullets: {
      en: [
        'T0–T2 cover non-clinical operational prep and reminders and are off until enabled by an org admin.',
        'T3 is permanently sealed as human-only: live interpreting, clinical/legal judgment, QA grading, and disputes.',
        'Every policy change is versioned and recorded in the audit log.',
      ],
      ar: [
        'تشمل T0–T2 التحضير والتنبيهات التشغيلية وتكون معطلة حتى يفعلها مسؤول المنظمة.',
        'T3 مغلق دائماً للإنسان فقط: الترجمة الحية، القرارات الطبية والقانونية، وتقييم الجودة والنزاعات.',
        'يُحفظ كل تعديل في السياسة برقم إصدار وسجل تدقيق.',
      ],
    },
    keywords: ['t0', 't1', 't2', 't3', 't0-t3', 'operational', 'policy', 'human', 'tier', 'tiers', 'rbac', 'role', 'admin', 'coordinator', 'سياسة', 'بشري', 'صلاحيات'],
  },
  {
    id: 'KB-06',
    category: 'billing',
    href: '/app/billing',
    title: {
      en: 'Billing calculation, minimum minutes & rounding rules',
      ar: 'حساب الفواتير والحد الأدنى للدقائق وقواعد التقريب',
    },
    summary: {
      en: 'Billing applies your minimum-minute floor first, rounds up to your increment, and tracks invoiced vs. paid records.',
      ar: 'تطبق الفوترة الحد الأدنى أولاً ثم التقريب لأعلى مع تتبع حالة الفاتورة والدفع.',
    },
    bullets: {
      en: [
        'Applies your minimum-minute floor (e.g., 30 min) before calculating billable time.',
        'Rounds up to your selected increment (e.g., 15 min) and multiplies by your hourly rate.',
        'Tracks each logged entry as invoiced or paid.',
      ],
      ar: [
        'يطبق الحد الأدنى للدقائق أولاً (مثل 30 دقيقة) قبل الحساب.',
        'يقرب لأعلى إلى أقرب فاصل محدد (مثل 15 دقيقة) ويحسب القيمة بالساعة.',
        'يتتبع كل سجل بين حالة المفوتر والمدفوع.',
      ],
    },
    keywords: ['billing', 'invoice', 'paid', 'payout', 'payouts', 'rate', 'minutes', 'rounding', 'minimum', 'pay', 'فواتير', 'سعر', 'دقائق'],
  },
  {
    id: 'KB-07',
    category: 'device',
    href: '/app/device-check',
    title: {
      en: 'Pre-session audio & readiness check',
      ar: 'فحص جاهزية الصوت والجهاز قبل الجلسة',
    },
    summary: {
      en: 'Device check measures browser microphone, speaker, camera, and network RTT locally without recording or uploading audio.',
      ar: 'يقيس فحص الجهاز الميكروفون والسماعة والكاميرا والشبكة محلياً دون تسجيل أو رفع أي صوت.',
    },
    bullets: {
      en: [
        'Open **Device check** and pick your session profile (`Voice-only`, `Voice + Video`, or `Full`).',
        'Click **Test mic** to measure live signal dBFS, peak %, and sample rate locally via Web Audio API.',
        'Click **Play 440Hz tone** and **Confirm audible** to verify speaker output, then run **Test camera** if needed.',
        'Network RTT, jitter, packet loss, and WebRTC/Opus readiness are measured live — zero audio is ever recorded or uploaded.',
      ],
      ar: [
        'افتح **فحص الجهاز** واختر نوع الجلسة (`صوت فقط`، `صوت + فيديو`، أو `كامل`).',
        'اضغط **فحص الميكروفون** لقياس الإشارة محلياً عبر Web Audio API.',
        'اضغط **تشغيل نغمة 440Hz** ثم **تأكيد السماع**، وافحص الكاميرا عند الحاجة.',
        'تُقاس استجابة الشبكة والفقد وWebRTC مباشرة دون أي تسجيل أو رفع للصوت.',
      ],
    },
    keywords: ['device', 'microphone', 'mic', 'audio', 'check', 'readiness', 'latency', 'network', 'browser', 'speaker', 'camera', 'ميكروفون', 'صوت', 'جهاز'],
  },
  {
    id: 'KB-08',
    category: 'access',
    href: '/contact',
    title: {
      en: 'Requesting access, invites & human support',
      ar: 'طلب الوصول والدعوات والدعم البشري',
    },
    summary: {
      en: 'Request access with your role and languages for admin invite approval, or open a human support ticket directly.',
      ar: 'قدّم طلب وصول مع دورك ولغاتك، أو افتح تذكرة دعم بشري مباشرة.',
    },
    bullets: {
      en: [
        'Submit your role, languages, and work email on the **Request Access** page.',
        'Organization or platform admins review requests and issue one-time invite links.',
        'Need human help anytime? Open a ticket in **Support** or click **Human support** in this drawer.',
      ],
      ar: [
        'قدّم دورك ولغاتك وبريدك في صفحة **طلب الوصول**.',
        'يراجع المسؤولون الطلب ويرسلون رابط دعوة لمرة واحدة.',
        'يمكنك فتح تذكرة في **الدعم** أو مباشرة من هذا المساعد في أي وقت.',
      ],
    },
    keywords: ['access', 'request', 'invite', 'login', 'account', 'support', 'ticket', 'contact', 'help', 'دعم', 'وصول', 'دعوة', 'حساب'],
  },
  {
    id: 'KB-09',
    category: 'interpreting-practice',
    href: '/interpreters',
    title: {
      en: 'Interpreting modes: consecutive, simultaneous, sight & remote',
      ar: 'أنماط الترجمة الشفهية وأوجه استخدامها',
    },
    summary: {
      en: 'Consecutive interpreting renders a speaker’s segment after they pause; simultaneous renders in real time from a booth; sight translation reads a written text aloud; remote interpreting delivers these modes over video or audio platforms.',
      ar: 'الترجمة التتابعية تنقل مقاطع المتحدث بعد توقفه، والترجمة الفورية تنقل الخطاب آنًا من خلال كابينات مخصصة، والقراءة الشفوية تنقل نصًا مكتوبًا شفويًا، والترجمة عن بعد تنقل هذه الأنماط عبر منصات الفيديو والصوت.',
    },
    bullets: {
      en: [
        'Consecutive: the interpreter waits for a pause (often every 5–10 minutes) and renders the segment, usually with written notes.',
        'Simultaneous: real-time rendering from a sound-insulated booth while the speaker talks; teams alternate roughly every 20–30 minutes to manage concentration.',
        'Sight translation: reading a written text aloud in another language; whispered interpreting (chuchotage) serves one or two listeners.',
        'Remote interpreting delivers these modes over video/audio platforms; equipment quality, connection, and turn-taking need extra attention (AIIC distance-interpreting guidance).',
      ],
      ar: [
        'الترجمة التتابعية: ينتظر المترجم توقفًا (غالبًا كل 5–10 دقائق) ثم ينقل المقاطع مع التدوين عادةً.',
        'الترجمة الفورية: نقل آنيّ من خلال كابينا معزول صوتيًا أثناء حدوث المتحدث، مع تناوب فرق كل 20–30 دقيقة تقريبًا لحفظ التركيز.',
        'القراءة الشفوية: قراءة نص مكتوب بصوت مرتفع بلغة أخرى، والترجمة الهمسية تخدم مستمع إلى اثنين.',
        'الترجمة عن بعد تنقل هذه الأنماط عبر منصات الفيديو والصوت، وتحتاج عناية إضافية بالمعدات والاتصال وإدارة الأدوار.',
      ],
    },
    keywords: ['consecutive', 'simultaneous', 'sight', 'translation', 'chuchotage', 'whispered', 'booth', 'note-taking', 'modes', 'mode', 'remote', 'on-site', 'interpreter', 'interpreters', 'interpreting', 'conference', 'تتابعي', 'فورية'],
    jurisdiction: 'International (conference interpreting sector). Not tied to one jurisdiction’s law.',
    sources: [
      { title: 'Conference interpreting: modes and working standards', publisher: 'AIIC — International Association of Conference Interpreters', url: 'https://aiic.org/site/us/interpreting' },
    ],
  },
  {
    id: 'KB-10',
    category: 'interpreting-ethics',
    href: '/interpreters',
    title: {
      en: 'Interpreter role, ethics & professional boundaries',
      ar: 'دور المترجم الشفهي وأخلاقياته وحدوده المهنية',
    },
    summary: {
      en: 'Professional codes share core principles: render messages accurately and completely, keep assignments confidential, stay impartial, and stay within the interpreting role rather than advising or judging.',
      ar: 'تجمع قواعد المهنة مبادئ مشتركة: نقل الرسالات بدقة وكمال، الحفاظ على سرية المهام، الحياد التام، والالتزام بدور المترجم دون نصائح أو تحكيمات.',
    },
    bullets: {
      en: [
        'Accuracy: convey the content and spirit of the original message, taking cultural context into account (NCIHC National Code of Ethics, 2004).',
        'Confidentiality: treat everything learned during an assignment as confidential, subject to legal disclosure requirements.',
        'Impartiality: do not counsel, advise, or project personal opinions; disclose real or potential conflicts of interest (NAJIT Canon 2).',
        'Limitations of practice: limit participation to interpreting and translating — giving advice to parties can amount to unauthorized practice of law (NAJIT).',
      ],
      ar: [
        'الدقة: نقل مضمون الرسالة الأصلية وروحها مع مراعاة السياق الثقافي (مفكرية NCIHC الوطنية للأخلاقيات، 2004).',
        'السرية: معاملة كل ما يُتعلّم أثناء المهمة كمعلومات سرية إلا بمقتضي متطلبات الإفصاح القانونية.',
        'الحياد: عدم الوصية أو الإفتاء أو إبداء آراء شخصية، مع الإفصاح عن تضارب المصالح الفعلي أو المحتمل (NAJIT المبرز 2).',
        'حدود الممارسة: الاحتصار في الترجمة الشفهية والتحريرية — قد تعدد نصائح الأطراف ممارسة غير مشروعة للقانون (NAJIT).',
      ],
    },
    keywords: ['ethics', 'ethical', 'code', 'canon', 'accuracy', 'accurate', 'impartiality', 'impartial', 'neutral', 'neutrality', 'confidentiality', 'confidential', 'integrity', 'conflict', 'conflicts', 'advice', 'advise', 'professionalism', 'professional', 'court', 'legal', 'dilemma', 'dilemmas', 'أخلاقيات', 'السرية', 'الحياد', 'الدقة'],
    jurisdiction: 'General professional principles; the cited written codes are US-based (NCIHC 2004 healthcare, NAJIT legal). Not legal advice.',
    sources: [
      { title: 'National Code of Ethics for Interpreters in Health Care (2004)', publisher: 'NCIHC — National Council on Interpreting in Health Care', url: 'https://www.ncihc.org/ncihc-national-code-of-ethics', note: 'Public domain per the document itself.' },
      { title: 'Code of Ethics and Professional Responsibilities', publisher: 'NAJIT — National Association of Judiciary Interpreters & Translators', url: 'https://najit.org/about/NAJITCodeofEthicsFINAL.pdf' },
    ],
  },
  {
    id: 'KB-11',
    category: 'interpreting-practice',
    href: '/interpreters',
    title: {
      en: 'Session preparation & terminology readiness',
      ar: 'التحضير للجلسات وجاهزية المصطلحات',
    },
    summary: {
      en: 'Prepared interpreters review the subject, documents, and agenda in advance, build a session glossary of recurring names and technical terms, and confirm mode and logistics with the organizer.',
      ar: 'المترجم المحضّر يراجع الموضوع والمستندات وجدول الأعمال مسبقًا، ويبني مسرد مصطلحات للجلسة، ويؤكد النمط والترتيبات مع المنظم.',
    },
    bullets: {
      en: [
        'Study the subject matter, agenda, and any documents in advance; anticipate recurring names, figures, and technical terms.',
        'Build a session-specific glossary — VOXRELAY’s Terminology workspace can store yours.',
        'Confirm the mode (consecutive/simultaneous/remote), duration, and who supplies materials; for consecutive, expect roughly twice the speaking time (AIIC).',
        'Disclose qualification limits early; NAJIT’s code requires declining assignments that make compliance with the canons impossible.',
      ],
      ar: [
        'ادرس الموضوع وجدول الأعمال والمستندات مسبقًا، وتوقع الأسماء والأرقام والمصطلحات المتكررة.',
        'ابن مسردًا خاصًّا بالجلسة — وضع **المصطلحات** في VOXRELAY يمكنه حفظه لك.',
        'أكد النمط (تتابعي/فوري/عن بعد) والمدة ومن يوفر المواد؛ التتابعية تستغرق حوالي ضعف زمن الخطاب (AIIC).',
        'افصح مبكرًا عن حدود المؤهلات؛ مفكرية NAJIT تلزم بالاعتذار عن مهام تجعل الالتزام بالمبادئ مستحيلًا.',
      ],
    },
    keywords: ['preparation', 'prepare', 'preparing', 'briefing', 'documents', 'agenda', 'anticipation', 'healthcare', 'medical', 'التحضير', 'إعداد'],
    jurisdiction: 'General professional practice; product references are VOXRELAY documentation. Not legal or clinical advice.',
    sources: [
      { title: 'Code of Ethics and Professional Responsibilities (declining unsuitable assignments)', publisher: 'NAJIT — National Association of Judiciary Interpreters & Translators', url: 'https://najit.org/about/NAJITCodeofEthicsFINAL.pdf' },
      { title: 'FAQ about interpreting (mode timing and logistics)', publisher: 'AIIC — International Association of Conference Interpreters', url: 'https://aiic.asia/faq/' },
    ],
  },
  {
    id: 'KB-12',
    category: 'interpreting-practice',
    href: '/interpreters',
    title: {
      en: 'Clarification, errors & communication difficulties',
      ar: 'الاستيضاح والأخطاء وصعوبات التواصل',
    },
    summary: {
      en: 'When a message is unclear, professional practice is to ask for clarification or repetition; substantive errors should be corrected promptly, and hearing or terminology limits disclosed to the parties.',
      ar: 'عندما تكون الرسالة غامضة، فإن الممارسة المهنية تقضي بطلب الاستيضاح أو الإعادة؛ ويجب تصحيح الأخطاء الجوهرية فورًا، وإفصاح حدود السمع أو المصطلحات للأطراف.',
    },
    bullets: {
      en: [
        'Ask for clarification or repetition when a message is unclear — accuracy takes priority over guessing (NAJIT; NCIHC Standards of Practice, 2005).',
        'If a substantive error occurs, it is an ethical obligation to admit and correct it promptly for all parties (NCIHC National Code of Ethics, 2004).',
        'If you cannot hear well or lack specialized terminology knowledge, disclose the impediment to the court or care team (NAJIT).',
        'Short pauses to verify a term or manage turn-taking are acceptable practice, especially in remote sessions.',
      ],
      ar: [
        'اطلب الاستيضاح أو الإعادة عندما تكون الرسالة غامضة — الدقة أولى من التخمّن (NAJIT؛ معايير NCIHC المهنية، 2005).',
        'إذا وقع خطأ جوهري، فإن الاعتراف به وتصحيحه فورًا لدى جميع الأطراف ملزم أخلاقيًا (مفكرية NCIHC، 2004).',
        'إذا ضعُف السمع أو انقصت معرفة المصطلحات التخصصية، افصح عن ذلك للمحكمة أو الفريق الطبي (NAJIT).',
        'التوقفات القصيرة للتحقق من مصطلح أو إدارة الأدوار ممارسة مقبولة، خاصّة في الجلسات عن بعد.',
      ],
    },
    keywords: ['clarification', 'clarify', 'unclear', 'repetition', 'repeat', 'error', 'errors', 'omission', 'omissions', 'difficulties', 'interruption', 'pause', 'استيضاح'],
    jurisdiction: 'General professional practice; cited codes are US-based (NCIHC 2004/2005, NAJIT). Not legal or clinical advice.',
    sources: [
      { title: 'National Code of Ethics for Interpreters in Health Care (2004)', publisher: 'NCIHC — National Council on Interpreting in Health Care', url: 'https://www.ncihc.org/ncihc-national-code-of-ethics', note: 'Public domain per the document itself.' },
      { title: 'National Standards of Practice for Interpreters in Health Care (2005)', publisher: 'NCIHC — National Council on Interpreting in Health Care', url: 'https://www.ncihc.org/assets/z2021Images/NCIHC%20National%20Standards%20of%20Practice.pdf', note: 'Public domain per the document itself.' },
      { title: 'Code of Ethics and Professional Responsibilities', publisher: 'NAJIT — National Association of Judiciary Interpreters & Translators', url: 'https://najit.org/about/NAJITCodeofEthicsFINAL.pdf' },
    ],
  },
];

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'do', 'does', 'for', 'from',
  'how', 'in', 'into', 'is', 'it', 'me', 'my', 'of', 'on', 'or', 'that', 'the', 'this', 'to',
  'was', 'what', 'when', 'where', 'which', 'who', 'why', 'will', 'with', 'you', 'your',
  'في', 'من', 'على', 'إلى', 'عن', 'ما', 'هل', 'كيف', 'أو', 'مع', 'هذا', 'هذه',
]);

// Bengali topic words mapped to canonical English KB keywords, so Bengali-script
// questions reach the same grounded entries instead of returning zero matches.
const BILINGUAL_TOKEN_MAP = new Map([
  ['বিলিং', 'billing'],
  ['বিল', 'billing'],
  ['পেমেন্ট', 'pay'],
  ['ফি', 'rate'],
  ['প্রাইভেসি', 'privacy'],
  ['গোপনীয়তা', 'privacy'],
  ['রেকর্ড', 'record'],
  ['রেকর্ডিং', 'recording'],
  ['অনুবাদ', 'translate'],
  ['দোভাষী', 'interpret'],
  ['ইন্টারপ্রেটার', 'interpret'],
  ['অ্যাসাইনমেন্ট', 'assignment'],
  ['সময়সূচি', 'schedule'],
  ['টার্মিনোলজি', 'terminology'],
  ['গ্লসারি', 'glossary'],
  ['শব্দকোষ', 'glossary'],
  ['শব্দ', 'term'],
  ['ক্যালেন্ডার', 'calendar'],
  ['ইম্পোর্ট', 'import'],
  ['টাইমজোন', 'timezone'],
  ['ডিভাইস', 'device'],
  ['চেক', 'check'],
  ['মাইক্রোফোন', 'microphone'],
  ['হেডফোন', 'audio'],
  ['অডিও', 'audio'],
  ['সাপোর্ট', 'support'],
  ['সহায়তা', 'support'],
  ['টিকিট', 'ticket'],
  ['লগইন', 'login'],
  ['অ্যাকাউন্ট', 'account'],
  ['الفاتورة', 'billing'],
  ['الفواتير', 'billing'],
  ['فواتير', 'billing'],
  ['الفوترة', 'billing'],
  ['فوترة', 'billing'],
  ['الخصوصية', 'privacy'],
  ['تسجيل', 'recording'],
  ['التسجيل', 'recording'],
  ['الترجمة', 'translate'],
  ['المترجم', 'interpret'],
  ['المواعيد', 'schedule'],
  ['الموعد', 'schedule'],
  ['الجهاز', 'device'],
  ['الأجهزة', 'device'],
  ['الميكروفون', 'microphone'],
  ['الصوت', 'audio'],
  ['الدعم', 'support'],
  ['التقويم', 'calendar'],
  ['الاستيراد', 'import'],
  ['المصطلحات', 'terminology'],
  ['المسرد', 'glossary'],
  ['التذاكر', 'ticket'],
  ['أخلاقيات', 'ethics'],
  ['প্রস্তুতি', 'preparation'],
  ['ভুল', 'error'],
  ['নৈতিকতা', 'ethics'],
  ['جلسة', 'session'],
  ['للجلسة', 'session'],
  ['أستعد', 'preparation'],
  ['السرية', 'confidentiality'],
  ['الحياد', 'impartiality'],
  ['الدقة', 'accuracy'],
  ['تتابعي', 'consecutive'],
  ['التحضير', 'preparation'],
  ['إعداد', 'preparation'],
  ['استيضاح', 'clarification'],
]);

export const KB_STRONG_MATCH_THRESHOLD = 8;

function tokenizeForMatch(text) {
  return String(text || '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}\p{M}.-]+/u)
    .filter((t) => t.length >= 2);
}

function tokenVariants(token) {
  if (
    token.length >= 4 &&
    !/\d/.test(token) &&
    token.endsWith('s') &&
    !token.endsWith('ss')
  ) {
    return [token, token.slice(0, -1)];
  }
  return [token];
}

export function searchKnowledgeBaseWithScores(query, locale = 'en', limit = 4) {
  const q = String(query || '').toLowerCase().trim();
  if (!q) return KNOWLEDGE_BASE.slice(0, limit).map((entry) => ({ entry, score: 0 }));
  const tokens = tokenizeForMatch(q)
    .filter((t) => !STOP_WORDS.has(t))
    .map((t) => BILINGUAL_TOKEN_MAP.get(t) || t);
  if (tokens.length === 0) return [];
  const fullQueryEligible = tokens.length >= 2;
  const scored = KNOWLEDGE_BASE.map((entry) => {
    const title = (entry.title[locale] || entry.title.en).toLowerCase();
    const summary = (entry.summary[locale] || entry.summary.en).toLowerCase();
    const titleTokens = new Set(
      [...tokenizeForMatch(title), ...tokenizeForMatch(entry.title.en)].flatMap(tokenVariants)
    );
    const summaryTokens = new Set(
      [...tokenizeForMatch(summary), ...tokenizeForMatch(entry.summary.en)].flatMap(tokenVariants)
    );
    const kwTokens = new Set(
      tokenizeForMatch(entry.keywords.join(' ')).flatMap(tokenVariants)
    );
    let score = 0;
    if (fullQueryEligible && title.includes(q)) score += 10;
    if (fullQueryEligible && summary.includes(q)) score += 6;
    for (const token of tokens) {
      const variants = tokenVariants(token);
      if (variants.some((v) => titleTokens.has(v))) score += 4;
      if (variants.some((v) => kwTokens.has(v))) score += 3;
      if (variants.some((v) => summaryTokens.has(v))) score += 2;
    }
    return { entry, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit);
}

export function searchKnowledgeBase(query, locale = 'en', limit = 4) {
  return searchKnowledgeBaseWithScores(query, locale, limit).map((s) => s.entry);
}
