/**
 * World language registry for the Request Access language-pair builder.
 * Ported verbatim from the finalized request-access reference
 * (105+ languages: ISO-ish code, English name, native-script name).
 * Search matches name (substring), code (prefix), or native name
 * (substring), case-insensitively.
 */
export interface RaLanguage {
  code: string;
  name: string;
  native: string;
}

export const RA_LANGUAGES: RaLanguage[] = [
  { code: 'EN', name: 'English', native: 'English' },
  { code: 'AR', name: 'Arabic', native: 'العربية' },
  { code: 'ES', name: 'Spanish', native: 'Español' },
  { code: 'FR', name: 'French', native: 'Français' },
  { code: 'BN', name: 'Bengali', native: 'বাংলা' },
  { code: 'ZH', name: 'Mandarin Chinese', native: '中文' },
  { code: 'YUE', name: 'Cantonese', native: '粵語' },
  { code: 'HI', name: 'Hindi', native: 'हिन्दी' },
  { code: 'UR', name: 'Urdu', native: 'اردو' },
  { code: 'PT', name: 'Portuguese', native: 'Português' },
  { code: 'RU', name: 'Russian', native: 'Русский' },
  { code: 'DE', name: 'German', native: 'Deutsch' },
  { code: 'JA', name: 'Japanese', native: '日本語' },
  { code: 'KO', name: 'Korean', native: '한국어' },
  { code: 'TR', name: 'Turkish', native: 'Türkçe' },
  { code: 'FA', name: 'Persian (Farsi)', native: 'فارسی' },
  { code: 'PRS', name: 'Dari', native: 'دری' },
  { code: 'PS', name: 'Pashto', native: 'پښتو' },
  { code: 'VI', name: 'Vietnamese', native: 'Tiếng Việt' },
  { code: 'TL', name: 'Tagalog / Filipino', native: 'Tagalog' },
  { code: 'SO', name: 'Somali', native: 'Soomaali' },
  { code: 'SW', name: 'Swahili', native: 'Kiswahili' },
  { code: 'AM', name: 'Amharic', native: 'አማርኛ' },
  { code: 'TI', name: 'Tigrinya', native: 'ትግርኛ' },
  { code: 'UK', name: 'Ukrainian', native: 'Українська' },
  { code: 'PL', name: 'Polish', native: 'Polski' },
  { code: 'IT', name: 'Italian', native: 'Italiano' },
  { code: 'NL', name: 'Dutch', native: 'Nederlands' },
  { code: 'EL', name: 'Greek', native: 'Ελληνικά' },
  { code: 'HE', name: 'Hebrew', native: 'עברית' },
  { code: 'PA', name: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
  { code: 'GU', name: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'TA', name: 'Tamil', native: 'தமிழ்' },
  { code: 'TE', name: 'Telugu', native: 'తెలుగు' },
  { code: 'ML', name: 'Malayalam', native: 'മലയാളം' },
  { code: 'MR', name: 'Marathi', native: 'मराठी' },
  { code: 'KN', name: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'NE', name: 'Nepali', native: 'नेपाली' },
  { code: 'MY', name: 'Burmese', native: 'မြန်မာ' },
  { code: 'KM', name: 'Khmer', native: 'ភាសាខ្មែរ' },
  { code: 'LO', name: 'Lao', native: 'ລາວ' },
  { code: 'TH', name: 'Thai', native: 'ไทย' },
  { code: 'ID', name: 'Indonesian', native: 'Bahasa Indonesia' },
  { code: 'MS', name: 'Malay', native: 'Bahasa Melayu' },
  { code: 'HT', name: 'Haitian Creole', native: 'Kreyòl Ayisyen' },
  { code: 'KU', name: 'Kurdish (Kurmanji/Sorani)', native: 'Kurdî' },
  { code: 'SQ', name: 'Albanian', native: 'Shqip' },
  { code: 'BS', name: 'Bosnian', native: 'Bosanski' },
  { code: 'HR', name: 'Croatian', native: 'Hrvatski' },
  { code: 'SR', name: 'Serbian', native: 'Српски' },
  { code: 'RO', name: 'Romanian', native: 'Română' },
  { code: 'BG', name: 'Bulgarian', native: 'Български' },
  { code: 'CS', name: 'Czech', native: 'Čeština' },
  { code: 'SK', name: 'Slovak', native: 'Slovenčina' },
  { code: 'HU', name: 'Hungarian', native: 'Magyar' },
  { code: 'FI', name: 'Finnish', native: 'Suomi' },
  { code: 'SV', name: 'Swedish', native: 'Svenska' },
  { code: 'NO', name: 'Norwegian', native: 'Norsk' },
  { code: 'DA', name: 'Danish', native: 'Dansk' },
  { code: 'IS', name: 'Icelandic', native: 'Íslenska' },
  { code: 'LT', name: 'Lithuanian', native: 'Lietuvių' },
  { code: 'LV', name: 'Latvian', native: 'Latviešu' },
  { code: 'ET', name: 'Estonian', native: 'Eesti' },
  { code: 'KA', name: 'Georgian', native: 'ქართული' },
  { code: 'HY', name: 'Armenian', native: 'Հայերեն' },
  { code: 'AZ', name: 'Azerbaijani', native: 'Azərbaycan' },
  { code: 'KK', name: 'Kazakh', native: 'Қазақша' },
  { code: 'UZ', name: 'Uzbek', native: 'Oʻzbekcha' },
  { code: 'TK', name: 'Turkmen', native: 'Türkmençe' },
  { code: 'TG', name: 'Tajik', native: 'Тоҷикӣ' },
  { code: 'MN', name: 'Mongolian', native: 'Монгол' },
  { code: 'BO', name: 'Tibetan', native: 'བོད་ཡིག' },
  { code: 'SI', name: 'Sinhala', native: 'සිංහල' },
  { code: 'HA', name: 'Hausa', native: 'Hausa' },
  { code: 'YO', name: 'Yoruba', native: 'Yorùbá' },
  { code: 'IG', name: 'Igbo', native: 'Igbo' },
  { code: 'ZU', name: 'Zulu', native: 'isiZulu' },
  { code: 'XH', name: 'Xhosa', native: 'isiXhosa' },
  { code: 'AF', name: 'Afrikaans', native: 'Afrikaans' },
  { code: 'OM', name: 'Oromo', native: 'Afaan Oromoo' },
  { code: 'RW', name: 'Kinyarwanda', native: 'Ikinyarwanda' },
  { code: 'RN', name: 'Kirundi', native: 'Ikirundi' },
  { code: 'LN', name: 'Lingala', native: 'Lingála' },
  { code: 'WO', name: 'Wolof', native: 'Wolof' },
  { code: 'BM', name: 'Bambara', native: 'Bamanankan' },
  { code: 'FF', name: 'Fulani', native: 'Fulfulde' },
  { code: 'AK', name: 'Akan / Twi', native: 'Twi' },
  { code: 'QU', name: 'Quechua', native: 'Runasimi' },
  { code: 'GN', name: 'Guarani', native: 'Avañe’ẽ' },
  { code: 'NV', name: 'Navajo', native: 'Diné bizaad' },
  { code: 'HMN', name: 'Hmong', native: 'Hmoob' },
  { code: 'KAR', name: 'Karen (Sgaw/Pwo)', native: 'ကညီကျိာ်' },
  { code: 'CNH', name: 'Hakha Chin', native: 'Laiholh' },
  { code: 'RHG', name: 'Rohingya', native: 'Ruáingga' },
  { code: 'SYL', name: 'Sylheti', native: 'সিলেটি' },
  { code: 'KS', name: 'Kashmiri', native: 'کٲشُر' },
  { code: 'SD', name: 'Sindhi', native: 'سنڌي' },
  { code: 'BAL', name: 'Balochi', native: 'بلوچی' },
  { code: 'MT', name: 'Maltese', native: 'Malti' },
  { code: 'CA', name: 'Catalan', native: 'Català' },
  { code: 'EU', name: 'Basque', native: 'Euskara' },
  { code: 'GL', name: 'Galician', native: 'Galego' },
  { code: 'CY', name: 'Welsh', native: 'Cymraeg' },
  { code: 'GA', name: 'Irish', native: 'Gaeilge' },
  { code: 'ASL', name: 'American Sign Language', native: 'ASL' },
  { code: 'BSL', name: 'British Sign Language', native: 'BSL' },
  { code: 'ISG', name: 'International Sign', native: 'IS' },
];

export function matchRaLanguages(query: string): RaLanguage[] {
  const term = query.trim().toLowerCase();
  if (!term) return RA_LANGUAGES.slice(0, 14);
  return RA_LANGUAGES.filter(
    (l) =>
      l.name.toLowerCase().includes(term) ||
      l.code.toLowerCase().startsWith(term) ||
      l.native.toLowerCase().includes(term),
  ).slice(0, 18);
}

/** Parses a two-token shortcut like `EN BN`, `EN-BN`, or `English Bengali`. */
export function detectDirectRaPair(query: string): { a: RaLanguage; b: RaLanguage } | null {
  const parts = query.trim().split(/[\s,\-↔>/]+/).filter(Boolean);
  if (parts.length !== 2) return null;
  const findExact = (tok: string): RaLanguage | undefined => {
    const t = tok.toLowerCase();
    return RA_LANGUAGES.find((l) => l.code.toLowerCase() === t || l.name.toLowerCase().startsWith(t));
  };
  const a = findExact(parts[0]);
  const b = findExact(parts[1]);
  return a && b && a.code !== b.code ? { a, b } : null;
}
