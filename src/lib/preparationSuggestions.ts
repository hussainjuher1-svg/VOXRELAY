export interface PreparationContext {
  languagePair: string;
  modality: string;
  durationMinutes: number;
  checklist: Array<{ label: string; done: boolean }>;
}

export interface PreparationSuggestion {
  id: string;
  label: string;
  reason: string;
}

const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');

/** Local, reproducible suggestions based only on assignment metadata. */
export function getPreparationSuggestions(context: PreparationContext): PreparationSuggestion[] {
  const suggestions: PreparationSuggestion[] = [
    {
      id: 'terminology',
      label: `Review ${context.languagePair || 'assignment'} terminology`,
      reason: 'Prepare relevant terms for the language pair.',
    },
    {
      id: 'brief',
      label: 'Review assignment logistics',
      reason: 'Confirm timing and preparation requirements before the session.',
    },
  ];
  if (context.modality.includes('video')) {
    suggestions.push({
      id: 'video',
      label: 'Check camera and video setup',
      reason: 'This assignment uses video.',
    });
  } else if (context.modality.includes('audio') || context.modality.includes('phone')) {
    suggestions.push({
      id: 'audio',
      label: 'Check microphone and headphones',
      reason: 'This assignment uses audio.',
    });
  }
  if (context.durationMinutes >= 60) {
    suggestions.push({
      id: 'breaks',
      label: 'Confirm break arrangements',
      reason: 'The scheduled session is at least one hour.',
    });
  }
  const existing = new Set(context.checklist.map(item => normalize(item.label)));
  return suggestions.filter(item => !existing.has(normalize(item.label))).slice(0, Math.max(0, 30 - context.checklist.length));
}
