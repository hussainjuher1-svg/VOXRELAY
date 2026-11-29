export interface KbEntry {
  id: string;
  category: string;
  href: string;
  title: {
    en: string;
    ar: string;
  };
  summary: {
    en: string;
    ar: string;
  };
  bullets: {
    en: string[];
    ar: string[];
  };
  keywords: string[];
  jurisdiction?: string;
  sources?: {
    title: string;
    publisher: string;
    url: string;
    note?: string;
  }[];
}

export const KB_STRONG_MATCH_THRESHOLD: number;
export const KNOWLEDGE_BASE: KbEntry[];
export function searchKnowledgeBase(query: string, limit?: number): KbEntry[];
export function searchKnowledgeBaseWithScores(
  query: string,
  locale?: string,
  limit?: number
): { entry: KbEntry; score: number }[];
