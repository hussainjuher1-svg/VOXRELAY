import { z } from 'zod';

export function countCodePoints(value) {
  return [...String(value ?? '')].length;
}

export function maxCodePoints(limit, label = 'Text') {
  return z.string().refine((v) => countCodePoints(v) <= limit, {
    message: `${label} exceeds maximum of ${limit} characters.`,
  });
}

// Strips anything other than primitive numbers, booleans, or short enum codes
// before writing to audit_events.metadata so free text never leaks into logs.
export function safeMeta(raw = {}) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) {
      out[key] = value;
    } else if (typeof value === 'string' && /^[a-z0-9_.:-]{1,48}$/i.test(value)) {
      out[key] = value;
    }
  }
  return out;
}

// Deliberately supported ISO-8601 profile: a complete Gregorian calendar date,
// T, seconds, optional decimal fractions, and Z or a numeric ±HH:MM offset.
// Reject rollover dates, leap seconds, 24:00, timezone-less and locale formats.
export const isoDateTimeSchema = z.string().max(80).refine((value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(Z|[+-](\d{2}):(\d{2}))$/.exec(value);
  if (!match) return false;
  const [, y, m, d, h, min, sec, , zone, offsetHours, offsetMinutes] = match;
  const year = Number(y), month = Number(m), day = Number(d);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > days[month - 1]) return false;
  if (Number(h) > 23 || Number(min) > 59 || Number(sec) > 59) return false;
  if (zone !== 'Z' && (Number(offsetHours) > 23 || Number(offsetMinutes) > 59)) return false;
  return Number.isFinite(Date.parse(value));
}, 'A valid ISO-8601 date-time with a timezone is required');

export const assignmentCreateSchema = z.object({
  start_at: isoDateTimeSchema,
  duration_minutes: z.number().int().positive().max(24 * 60),
  time_zone: z.string().min(1).max(64).default('UTC'),
  language_pair: z.string().min(1, 'Language pair is required').max(64),
  modality: z.enum(['video_remote', 'over_the_phone', 'onsite', 'scheduled', 'relay']),
  category: z.string().max(64).default(''),
  checklist: z
    .array(z.object({ label: z.string().min(1).max(160), done: z.boolean().default(false) }))
    .max(30)
    .default([]),
  personal_note: maxCodePoints(500, 'Personal note').default(''),
  org_id: z.string().uuid().optional(),
  assignee_user_id: z.string().uuid().optional(),
});

export const assignmentPatchSchema = z.object({
  expected_updated_at: z.string().min(1).max(80),
  action: z.enum([
    'accept',
    'decline',
    'acknowledge_briefing',
    'start_preparation',
    'update_preparation',
    'mark_ready',
    'reschedule',
    'start_session',
    'close_out',
    'cancel',
  ]),
  start_override_reason: z.string().trim().min(10, 'Start override reason must be at least 10 characters').max(500).optional(),
  start_at: isoDateTimeSchema.optional(),
  duration_minutes: z.number().int().positive().max(24 * 60).optional(),
  exception_category: z
    .enum(['none', 'late_start', 'patient_no_show', 'technical_issue', 'cancelled_late', 'other'])
    .optional(),
  checklist: z.array(z.object({ label: z.string().min(1).max(160), done: z.boolean() })).max(30).optional(),
  personal_note: maxCodePoints(500, 'Personal note').optional(),
});

// Deliberately permissive on the local part and TLD: hosted Supabase Auth
// accepts internationalized addresses and newer TLDs that strict regexes
// reject. We only enforce the basic shape (one @, no whitespace).
export const emailAddressSchema = z
  .string()
  .trim()
  .min(3, 'Valid email address is required')
  .max(254, 'Valid email address is required')
  .refine((value) => /^[^\s@]+@[^\s@]+$/.test(value), 'Valid email address is required');

export const contactRequestSchema = z.object({
  name: maxCodePoints(120, 'Name').optional().default(''),
  fullName: maxCodePoints(120, 'Full name').optional(),
  email: emailAddressSchema.transform((v) => v.toLowerCase()),
  audience: z.enum(['interpreter', 'organization', 'support', 'other']).default('interpreter'),
  organization: maxCodePoints(140, 'Organization').optional().default(''),
  country: maxCodePoints(80, 'Country').optional().default(''),
  languages: maxCodePoints(160, 'Languages').optional().default(''),
  message: maxCodePoints(1000, 'Message').trim().min(1, 'Message is required'),
  consent: z.literal(true, { message: 'Consent is required to submit an access request.' }),
  locale: z.enum(['en', 'ar']).optional().default('en'),
  website: z.string().max(120).optional().default(''),
});

export const sessionDocSchema = z.object({
  assignment_id: z.string().uuid(),
  encounter_type: z.string().min(1).max(80),
  mode: z.enum(['consecutive', 'simultaneous', 'sight_translation', 'mixed']),
  intervention_counts: z
    .record(z.string().min(1).max(64), z.number().int().min(0).max(999))
    .refine((obj) => Object.keys(obj).length <= 30, {
      message: 'Intervention counts cannot exceed 30 entries.',
    })
    .default({}),
  flags: z.array(z.string().max(64)).max(10).default([]),
  process_note: maxCodePoints(400, 'Process note').default(''),
  action: z.enum(['save_draft', 'submit', 'approve', 'reopen']).default('save_draft'),
});

export const assistantRequestSchema = z.object({
  question: maxCodePoints(400, 'Question').min(1, 'Question is required'),
  mode: z.enum(['ask', 'research']).default('ask'),
  locale: z.enum(['en', 'bn', 'ar']).default('en'),
  route: z.string().max(120).optional(),
  tier: z.string().max(16).optional(),
  category: z.string().max(64).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: maxCodePoints(1200, 'History message').min(1),
      }),
    )
    .max(14)
    .optional(),
});

// Preserve short user-facing names; resolve longer CLDR language names to their
// standard code rather than truncating and conflating distinct languages.
let longLanguageNames;
export function normalizeTermLanguage(value) {
  if (typeof value !== 'string') return value;
  const normalized = value.normalize('NFC').trim();
  if (countCodePoints(normalized) <= 24) return normalized;
  if (!longLanguageNames) {
    longLanguageNames = new Map();
    const names = new Intl.DisplayNames(['en'], { type: 'language' });
    for (let a = 97; a <= 122; a++) for (let b = 97; b <= 122; b++) {
      const prefix = String.fromCharCode(a, b);
      for (let c = 96; c <= 122; c++) {
        const code = prefix + (c === 96 ? '' : String.fromCharCode(c));
        const name = names.of(code);
        if (name && name !== code && countCodePoints(name) > 24 && !longLanguageNames.has(name.toLocaleLowerCase('en'))) longLanguageNames.set(name.toLocaleLowerCase('en'), code);
      }
    }
  }
  return longLanguageNames.get(normalized.toLocaleLowerCase('en')) || normalized;
}
const termLanguage = (label) => z.preprocess(normalizeTermLanguage, maxCodePoints(24, label));

export const termCreateSchema = z.object({
  label: maxCodePoints(160, 'Term').trim().min(1, 'Term is required'),
  source_lang: termLanguage('Source language').optional().default('en'),
  target_lang: termLanguage('Target language').optional().default('ar'),
  target_term: maxCodePoints(200, 'Target equivalent').optional().default(''),
  notes: maxCodePoints(400, 'Notes').optional().default(''),
});

export const supportTicketSchema = z.object({
  category: z.enum(['general', 'access', 'technical', 'billing', 'boundary_escalation']).default('general'),
  subject: maxCodePoints(160, 'Subject').trim().min(3, 'Subject is required'),
  body: maxCodePoints(1200, 'Message').trim().min(3, 'Message is required'),
});

export const billingRecordCreateSchema = z.object({
  assignment_ref: z.string().trim().max(48).nullable().optional(),
  minutes: z.coerce.number().int().min(1, 'Minutes must be at least 1').max(24 * 60),
  rate_cents: z.coerce.number().int().min(0).max(500_000).optional(),
  minimum_minutes: z.coerce.number().int().min(0).max(24 * 60).optional().default(0),
  round_to_minutes: z.coerce.number().int().min(1).max(120).optional().default(1),
  currency: z.string().trim().min(3).max(8).optional().default('USD'),
});

export const billingMarkPaidSchema = z.object({
  id: z.string().trim().min(1, 'Billing record ID required.'),
});

export const availabilityCreateSchema = z.object({
  // Regex-only dates such as 2026-13-45 or 2026-02-30 passed validation and
  // were written verbatim, so the calendar could show a date that never exists.
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid YYYY-MM-DD date is required.')
    .refine((value) => {
      const [y, m, d] = value.split('-').map(Number);
      const parsed = new Date(Date.UTC(y, m - 1, d));
      return parsed.getUTCFullYear() === y && parsed.getUTCMonth() === m - 1 && parsed.getUTCDate() === d;
    }, 'Valid calendar date is required.'),
  kind: z.enum(['unavailable', 'custom']).default('unavailable'),
  window_label: maxCodePoints(80, 'Hours window').optional().default(''),
});

export const profileUpdateSchema = z.object({
  full_name: maxCodePoints(120, 'Display name').optional(),
  locale: z.enum(['en', 'bn', 'ar']).optional(),
  time_zone: z.string().trim().min(1).max(64).optional(),
  language_pairs: maxCodePoints(160, 'Language pairs').optional(),
  weekly_hours: z.coerce.number().int().min(1).max(100).optional(),
});

export const deviceCheckCreateSchema = z.object({
  result: z.enum(['pass', 'fail']).default('pass'),
  latency_ms: z.coerce.number().finite().min(0).max(60_000).nullable().optional(),
  peak_level: z.coerce.number().min(0).max(100).optional().default(0),
  assignment_id: z
    .union([z.string().uuid(), z.string().trim().min(1).max(80), z.literal(''), z.null()])
    .optional()
    .transform((value) => (value ? value : null)),
});

export const diagnosticsRunSchema = z.object({
  profile: z.enum(['voice', 'video', 'full']).default('video'),
  score: z.coerce.number().int().min(0).max(100).default(0),
  verdict: z.enum(['pass', 'warn', 'fail']).default('warn'),
  payload: z
    .record(z.string(), z.unknown())
    .optional()
    .default({})
    .refine((value) => {
      try {
        return JSON.stringify(value).length <= 16_384;
      } catch {
        return false;
      }
    }, 'Diagnostics payload is too large.'),
  assignment_id: z
    .union([z.string().uuid(), z.string().trim().min(1).max(80), z.literal(''), z.null()])
    .optional()
    .transform((value) => (value ? value : null)),
});

export const sessionEventCreateSchema = z.object({
  assignment_id: z.string().trim().min(1).max(80).optional(),
  type: z.enum(['clarification', 'pace_pause', 'technical_issue']).default('clarification'),
});

export const notesAiRequestSchema = z.object({
  action: z.enum(['tidy', 'details', 'summary', 'actions', 'debrief', 'label']).default('tidy'),
  notes: maxCodePoints(6000, 'Notes').optional().default(''),
  turns: z
    .array(
      z.object({
        speaker: z.string().max(40).default('Interpreter'),
        lang: z.string().max(40).default('English'),
        text: maxCodePoints(1000, 'Turn text'),
        ts: z.string().max(16).optional().default('00:00'),
      })
    )
    .max(80)
    .optional()
    .default([]),
  glossary: z
    .array(
      z.object({
        term: z.string().max(160),
        translation: z.string().max(200).optional().default(''),
      })
    )
    .max(50)
    .optional()
    .default([]),
  locale: z.enum(['en', 'bn', 'ar']).optional().default('en'),
});

// Strictly linear-time PHI/PII detector (zero nested quantifiers, no ReDoS).
const POTENTIAL_IDENTIFIER_PATTERNS = [
  /\b\d{3}-\d{2}-\d{4}\b/,
  /\b(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/,
  /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/,
  /\b[A-Z]{0,3}\d{5,}\b/i,
  /[\u0660-\u0669\u09E6-\u09EF]{5,}/,
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
  /\b(?:Mr|Mrs|Ms|Mx|Dr|Prof)\.?\s+\p{Lu}\p{L}+/u,
];

export function hasPotentialIdentifier(text) {
  const s = String(text ?? '').slice(0, 2000);
  return POTENTIAL_IDENTIFIER_PATTERNS.some((re) => re.test(s));
}

export const notesAudioRequestSchema = z.object({
  audio_base64: z
    .string()
    .trim()
    .min(64, 'Audio clip is empty')
    .max(2_200_000, 'Audio clip too large')
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, 'Invalid base64 audio payload'),
  mime_type: z
    .string()
    .trim()
    .max(80)
    .regex(
      /^audio\/(?:webm|ogg|wav|wave|x-wav|mp4|mpeg|aac|flac)(?:\s*;\s*[a-z0-9._-]+=[^;\s]+)*$/i,
      'Unsupported audio MIME type'
    )
    .optional()
    .default('audio/webm'),
  glossary: z.array(z.string().max(120)).max(30).optional().default([]),
});
