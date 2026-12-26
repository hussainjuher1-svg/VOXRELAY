import { type ReactNode, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth, useLocale } from '../context/hooks';
import { FloatingAssistant } from './FloatingAssistant';
import { PublicHeader } from './PublicHeader';
import { PublicScrollChrome } from './PublicScrollChrome';
import { CommandPalette } from './ui/CommandPalette';
import footerStyles from './PublicFooter.module.css';

export function PublicShell({
  children,
  onOpenCommandPalette,
  assistantOpen: controlledAssistantOpen,
  onAssistantOpenChange,
  assistantPrompt,
  onClearAssistantPrompt,
}: {
  children: ReactNode;
  onOpenCommandPalette?: () => void;
  assistantOpen?: boolean;
  onAssistantOpenChange?: (next: boolean) => void;
  assistantPrompt?: string | null;
  onClearAssistantPrompt?: () => void;
}) {
  const { locale } = useLocale();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [internalPaletteOpen, setInternalPaletteOpen] = useState(false);
  const [internalAssistantOpen, setInternalAssistantOpen] = useState(false);
  const isAr = locale === 'ar';

  const assistantOpen = controlledAssistantOpen ?? internalAssistantOpen;
  const setAssistantOpen = onAssistantOpenChange ?? setInternalAssistantOpen;

  const assistant = <FloatingAssistant open={assistantOpen} onOpenChange={setAssistantOpen} externalPrompt={assistantPrompt} onClearExternalPrompt={onClearAssistantPrompt} />;

  // Landing redesign is full-page (has its own nav/footer) — render it unwrapped.
  if (pathname === '/') {
    return <><PublicScrollChrome />{children}{assistant}</>;
  }

  return (
    <div className={`public-shell${['/privacy-charter', '/privacy', '/faq'].includes(pathname) ? ' public-shell--trust' : ''}${pathname === '/status' ? ' public-shell--status' : ''}`}>
      <PublicScrollChrome />
      <a href="#main-content" className="skip-link">
        {isAr ? 'تخطي إلى المحتوى الرئيسي' : 'Skip to main content'}
      </a>

      <PublicHeader key={pathname} />

      <main id="main-content" className="pub-main">
        {children}
      </main>

      <footer className={`pub-footer editorial-footer ${footerStyles.footer}`}>
        <div className={`pub-footer-inner ${footerStyles.inner}`}>
          <div className={`pub-footer-brand ${footerStyles.brandCol}`}>
            <Link to="/" className="brand-wordmark-link" aria-label="VoxRelay home">
              <span className="pub-footer-wordmark" aria-hidden="true">“ Vox<span>Relay</span></span>
            </Link>
            <p className={`pub-footer-tagline ${footerStyles.tagline}`}>
              {isAr
                ? 'مكان للتحضير. ومساحة للمحادثة الإنسانية.'
                : 'A place to prepare. Room for the human conversation.'}
            </p>
            <Link to={user ? '/app' : '/login?mode=signup&returnTo=/app'} className={`pub-footer-workspace ${footerStyles.workspaceLink}`}>
              {isAr ? 'استكشف مساحة\u00a0التحضير\u00a0↗' : 'Explore the preparation\u00a0workspace\u00a0↗'}
            </Link>
          </div>

          <nav className={`pub-footer-col ${footerStyles.col}`} aria-label={isAr ? 'استكشف' : 'Explore'}>
            <h3 className={`pub-footer-heading ${footerStyles.colTitle}`}>{isAr ? 'استكشف' : 'Explore'}</h3>
            <Link to="/how-it-works">{isAr ? 'كيف يعمل' : 'How it works'}</Link>
            <Link to="/for-interpreters">{isAr ? 'للمترجمين' : 'For interpreters'}</Link>
            <Link to="/field-notes">{isAr ? 'ملاحظات الممارسة' : 'Field notes'}</Link>
            <Link to="/faq">{isAr ? 'الأسئلة الشائعة' : 'FAQ'}</Link>
            <Link to="/contact">{isAr ? 'تواصل معنا' : 'Contact'}</Link>
          </nav>

          <nav className={`pub-footer-col ${footerStyles.col}`} aria-label={isAr ? 'الحدود والثقة' : 'Boundaries & trust'}>
            <h3 className={`pub-footer-heading ${footerStyles.colTitle}`}>{isAr ? 'الحدود والثقة' : 'Boundaries & trust'}</h3>
            <Link to="/privacy-charter">{isAr ? 'نظرة على الخصوصية' : 'Privacy overview'}</Link>
            <Link to="/privacy-charter">{isAr ? 'حدود المنصة' : 'Platform boundaries'}</Link>
            <Link to="/ai-boundaries">{isAr ? 'حدود الذكاء الاصطناعي' : 'AI boundaries'}</Link>
            <Link to="/status">{isAr ? 'الحالة والقيود' : 'Status & limitations'}</Link>
            <Link to="/security">{isAr ? 'الأمن' : 'Security'}</Link>
          </nav>

          <nav className={`pub-footer-col ${footerStyles.col}`} aria-label={isAr ? 'ابدأ هنا' : 'Start here'}>
            <h3 className={`pub-footer-heading ${footerStyles.colTitle}`}>{isAr ? 'ابدأ هنا' : 'Start here'}</h3>
            <Link to={user ? '/app' : '/login?returnTo=/app'}>{isAr ? 'استكشف مساحة العمل' : 'Explore the workspace'}</Link>
            <Link to={user ? '/app' : '/login'}>{isAr ? 'تسجيل الدخول' : 'Sign in'}</Link>
            <Link to="/login?mode=signup&returnTo=/app">{isAr ? 'أنشئ مساحة عمل' : 'Create your workspace'}</Link>
            <Link to="/contact">{isAr ? 'طلب وصول' : 'Request access'}</Link>
          </nav>
        </div>

        <div className={footerStyles.horizonMark} aria-hidden="true">
          <svg className={footerStyles.horizonEmblem} viewBox="0 0 80 80" fill="none">
            <circle cx="40" cy="40" r="34" stroke="#f3e6c8" strokeWidth="4.2" />
            <path d="M22 40c5-12 11-12 18 0s13 12 18 0" stroke="#f3e6c8" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="57" cy="23" r="4.8" fill="#f3e6c8" />
          </svg>
          <span className={footerStyles.horizonWord}>VoxRelay</span>
        </div>

        <div className={`pub-footer-meta ${footerStyles.meta}`}>
          <span>© {new Date().getUTCFullYear()} VoxRelay</span>
          <nav aria-label={isAr ? 'الخصوصية والدعم' : 'Privacy and support'}>
            <Link to="/privacy-charter">{isAr ? 'ميثاق الخصوصية' : 'Privacy charter'}</Link>
            <a href="/privacy-charter#article-5">{isAr ? 'ملفات تعريف الارتباط والجلسات' : 'Cookies & sessions'}</a>
            <Link to="/contact">{isAr ? 'تواصل الدعم' : 'Contact support'}</Link>
          </nav>
        </div>
      </footer>

      {!onOpenCommandPalette && (
        <CommandPalette
          open={internalPaletteOpen}
          onOpenChange={setInternalPaletteOpen}
          onOpenAssistant={() => setAssistantOpen(true)}
        />
      )}

      {assistant}
    </div>
  );
}
