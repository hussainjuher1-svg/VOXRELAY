// Pure helpers, context, and hooks for the cotton loading overlay, kept in
// their own module so CottonLoading.tsx only exports React components
// (react-refresh rule) and importers never trigger a Fast Refresh full reload.
import { createContext, useContext, useEffect } from 'react';
import { PLATES } from './cotton-loader-plates';

export type LoadingPurpose = keyof typeof PLATES | 'navigation';
export type LoadingBeat = { kicker: string; beats: [string, string][] };

export const PURPOSES: Record<LoadingPurpose, LoadingBeat> = {
  navigation: { kicker: 'VOXRELAY', beats: [['Opening', 'your page'], ['Preparing', 'your view']] },
  signin: { kicker: 'SIGN IN', beats: [['Verifying', 'your key'], ['Opening', 'your booth']] },
  signout: { kicker: 'SIGN OUT', beats: [['Closing', 'your booth'], ['Returning', 'your key']] },
  signup: { kicker: 'SIGN UP', beats: [['Setting', 'your profile'], ['Preparing', 'your desk']] },
  create: { kicker: 'NEW WORKSPACE', beats: [['Weaving', 'a quiet room'], ['Binding', 'language pairs']] },
  session: { kicker: 'LIVE SESSION', beats: [['Tuning', 'local audio'], ['Bringing', 'voices together']] },
  glossary: { kicker: 'TERMINOLOGY', beats: [['Gathering', 'private glossaries'], ['Laying out', 'your brief']] },
  org: { kicker: 'ORGANIZATION', beats: [['Aligning', 'the roster'], ['Syncing', 'room rules']] },
  debrief: { kicker: 'DEBRIEF', beats: [['Folding', 'session notes'], ['Sealing', 'your handoff']] },
};

export function purposeForPath(path: string): LoadingPurpose {
  const value = path.toLowerCase();
  if (value.includes('mode=signup') || value.includes('signup')) return 'signup';
  if (value.includes('/login') || value.includes('signin')) return 'signin';
  if (value.includes('close') || value.includes('debrief') || value.includes('notes')) return 'debrief';
  if (value.includes('session')) return 'session';
  if (value.includes('terminology') || value.includes('glossary')) return 'glossary';
  if (value.includes('organization') || value.includes('/org')) return 'org';
  if (value.includes('onboarding') || value.includes('workspace')) return 'create';
  if (value.includes('/app')) return 'create';
  return 'navigation';
}

export type CottonLoadingController = {
  begin: (purpose?: LoadingPurpose) => () => void;
  pulse: (purpose?: LoadingPurpose) => void;
};

export const LoadingContext = createContext<CottonLoadingController | null>(null);

export function useCottonLoading() {
  return useContext(LoadingContext);
}

/** Register real pending work; overlapping operations keep the overlay visible until all finish. */
export function useCottonPending(active: boolean, purpose?: LoadingPurpose) {
  const loading = useCottonLoading();
  useEffect(() => (active && loading ? loading.begin(purpose) : undefined), [active, loading, purpose]);
}
