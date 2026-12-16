import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth, useLocale } from '../context/hooks';
import { useCottonLoading, useCottonPending } from './cottonLoadingModel';
import { sanitizeReturnTo } from '../lib/returnTo';
import { isSignOutIntentFresh } from '../lib/signoutIntent';

/** UX boundary only. Every API must independently authenticate and authorize. */
export function RequireWorkspaceSession() {
  const { user, loading } = useAuth();
  const { locale } = useLocale();
  const cotton = useCottonLoading();
  const location = useLocation();
  useCottonPending(loading, 'signin');
  if (loading) return cotton ? null : <p role="status">{locale === 'ar' ? 'جارٍ التحقق من الجلسة…' : 'Checking your session…'}</p>;
  if (!user) {
    const returnTo = sanitizeReturnTo(location.pathname + location.search + location.hash);
    const state = isSignOutIntentFresh() ? { cottonPurpose: 'signout' } : undefined;
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace state={state} />;
  }
  return <Outlet />;
}
