import { type ReactNode, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth, useLocale } from '../context/hooks';
import { AssistantDock } from './AssistantSheet';
import { BrandWordmark } from './BrandLogo';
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
  const { locale, setLocale } = useLocale();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname;
  const [internalPaletteOpen, setInternalPaletteOpen] = useState(false);
  const [internalAssistantOpen, setInternalAssistantOpen] = useState(false);
  const isAr = locale === 'ar';

  const assistantOpen = controlledAssistantOpen ?? internalAssistantOpen;
  const setAssistantOpen = onAssistantOpenChange ?? setInternalAssistantOpen;

  const navItems = isAr
    ? [
        { to: '/how-it-works', label: 'آلية العمل' },
        { to: '/interpreters', label: 'للمترجمين' },
        { to: '/organizations', label: 'للمؤسسات' },
        { to: '/privacy', label: 'الثقة' },
      ]
    : [
        { to: '/how-it-works', label: 'How it works' },
        { to: '/interpreters', label: 'For interpreters' },
        { to: '/organizations', label: 'For organizations' },
        { to: '/privacy', label: 'Trust' },
      ];

  // Landing redesign is full-page (has its own nav/footer) — render it unwrapped.
  if (pathname === '/') {
    return <>{children}</>;
  }

  return (
    <div className={`public-shell${['/privacy', '/faq'].includes(pathname) ? ' public-shell--trust' : ''}${pathname === '/status' ? ' public-shell--status' : ''}`}>
      <a href="#main-content" className="skip-link">
        {isAr ? 'تخطي إلى المحتوى الرئيسي' : 'Skip to main content'}
      </a>

      <header className="pub-header">
        <div className="pub-header-inner">
          <Link to="/" className="brand-wordmark-link" aria-label="VoxRelay home">
            <BrandWordmark size={28} />
          </Link>

          <nav className="pub-nav" aria-label={isAr ? 'التنقل الرئيسي' : 'Primary'}>
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `pub-nav-link${isActive ? ' is-active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="pub-actions">
            <button
              type="button"
              className="hdr-lang-btn"
              onClick={() => setLocale(isAr ? 'en' : 'ar')}
              aria-label={isAr ? 'Switch to English' : 'التبديل إلى العربية'}
            >
              {isAr ? 'EN' : 'العربية'}
            </button>

            <Link to={user ? '/app' : '/login'} className="hdr-signin-link">
              {user ? (isAr ? 'مساحة العمل' : 'Workspace') : isAr ? 'تسجيل الدخول' : 'Sign in'}
            </Link>

            <button
              type="button"
              className="mobile-menu-btn"
              aria-expanded={menuOpen}
              aria-controls={menuOpen ? 'mobile-nav-drawer' : undefined}
              onClick={() => setMenuPath((prev) => (prev === pathname ? null : pathname))}
            >
              {menuOpen ? (isAr ? 'إغلاق' : 'Close') : isAr ? 'القائمة' : 'Menu'}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div id="mobile-nav-drawer" className="mobile-nav-sheet">
            <nav aria-label={isAr ? 'قائمة الجوال' : 'Mobile navigation'}>
              {navItems.map((item) => (
                <Link key={item.to} to={item.to} className="mobile-nav-item">
                  {item.label}
                </Link>
              ))}
              <Link to="/faq" className="mobile-nav-item">
                {isAr ? 'الأسئلة الشائعة' : 'FAQ'}
              </Link>
              <Link to="/status" className="mobile-nav-item">
                {isAr ? 'حالة النظام' : 'System status'}
              </Link>
              <Link to="/contact" className="mobile-nav-item">
                {isAr ? 'تواصل معنا' : 'Contact'}
              </Link>
              <Link to={user ? '/app' : '/login'} className="mobile-nav-cta">
                {user ? (isAr ? 'مساحة العمل' : 'Workspace') : isAr ? 'تسجيل الدخول' : 'Sign in'}
              </Link>
            </nav>
          </div>
        )}
      </header>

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
              {isAr ? 'استكشف مساحة التحضير ↗' : 'Explore the preparation workspace ↗'}
            </Link>
          </div>

          <nav className={`pub-footer-col ${footerStyles.col}`} aria-label={isAr ? 'استكشف' : 'Explore'}>
            <h3 className={`pub-footer-heading ${footerStyles.colTitle}`}>{isAr ? 'استكشف' : 'Explore'}</h3>
            <Link to="/how-it-works">{isAr ? 'كيف يعمل' : 'How it works'}</Link>
            <Link to="/interpreters">{isAr ? 'للمترجمين' : 'For interpreters'}</Link>
            <Link to="/organizations">{isAr ? 'للمؤسسات' : 'For organizations'}</Link>
            <Link to="/faq">{isAr ? 'الأسئلة الشائعة' : 'FAQ'}</Link>
            <Link to="/contact">{isAr ? 'تواصل معنا' : 'Contact'}</Link>
          </nav>

          <nav className={`pub-footer-col ${footerStyles.col}`} aria-label={isAr ? 'الحدود والثقة' : 'Boundaries & trust'}>
            <h3 className={`pub-footer-heading ${footerStyles.colTitle}`}>{isAr ? 'الحدود والثقة' : 'Boundaries & trust'}</h3>
            <Link to="/privacy">{isAr ? 'نظرة على الخصوصية' : 'Privacy overview'}</Link>
            <Link to="/privacy">{isAr ? 'حدود المنصة' : 'Platform boundaries'}</Link>
            <Link to="/privacy">{isAr ? 'حدود الذكاء الاصطناعي' : 'AI boundaries'}</Link>
            <Link to="/status">{isAr ? 'الحالة والقيود' : 'Status & limitations'}</Link>
          </nav>

          <nav className={`pub-footer-col ${footerStyles.col}`} aria-label={isAr ? 'ابدأ هنا' : 'Start here'}>
            <h3 className={`pub-footer-heading ${footerStyles.colTitle}`}>{isAr ? 'ابدأ هنا' : 'Start here'}</h3>
            <Link to={user ? '/app' : '/login?returnTo=/app'}>{isAr ? 'استكشف مساحة العمل' : 'Explore the workspace'}</Link>
            <Link to={user ? '/app' : '/login'}>{isAr ? 'تسجيل الدخول' : 'Sign in'}</Link>
            <Link to="/faq">{isAr ? 'الأسئلة الشائعة' : 'FAQ'}</Link>
            <Link to="/contact">{isAr ? 'تواصل معنا' : 'Contact'}</Link>
            <Link to="/login?mode=signup&returnTo=/app">{isAr ? 'أنشئ مساحة عمل' : 'Create your workspace'}</Link>
            <Link to="/contact">{isAr ? 'طلب وصول' : 'Request access'}</Link>
          </nav>
        </div>

        <div className={`pub-footer-meta ${footerStyles.meta}`}>
          <span>© {new Date().getUTCFullYear()} VoxRelay</span>
          <nav aria-label={isAr ? 'الخصوصية والدعم' : 'Privacy and support'}>
            <Link to="/privacy">{isAr ? 'ميثاق الخصوصية' : 'Privacy charter'}</Link>
            <a href="/privacy#cookies-sessions">{isAr ? 'ملفات تعريف الارتباط والجلسات' : 'Cookies & sessions'}</a>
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

      {assistantOpen && (
        <AssistantDock
          open={assistantOpen}
          onOpenChange={setAssistantOpen}
          externalPrompt={assistantPrompt}
          onClearExternalPrompt={onClearAssistantPrompt}
        />
      )}
    </div>
  );
}
