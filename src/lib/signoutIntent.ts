// A successful sign-out is followed by the workspace session gate redirecting
// to /login. That redirect cannot see the caller's navigation state, so the
// sign-out marks a short-lived intent that /login reads to label its loading
// overlay as a sign-out rather than replaying the sign-in wording.
const MAX_AGE_MS = 15_000;
let markedAt = 0;

export function markSignOutIntent() {
  markedAt = Date.now();
}

export function isSignOutIntentFresh(): boolean {
  return markedAt > 0 && Date.now() - markedAt <= MAX_AGE_MS;
}

export function clearSignOutIntent() {
  markedAt = 0;
}
