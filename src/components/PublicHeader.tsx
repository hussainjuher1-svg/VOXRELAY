import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, useLocale } from '../context/hooks';

type MenuKey = 'how' | 'interpreters' | 'organizations';
type MenuLink = { to: string; title: string; description: string };

/** Shared public header, aligned with the landing navigation. */
export function PublicHeader() {
  const { locale, setLocale } = useLocale();
  const { user } = useAuth();
  const isAr = locale === 'ar';
  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const hoverOpened = useRef<MenuKey | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggerRefs = useRef<Partial<Record<MenuKey, HTMLButtonElement | null>>>({});
  const cancelClose = () => { if (closeTimer.current) clearTimeout(closeTimer.current); closeTimer.current = null; };

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) {
        setOpenMenu(null); setMobileOpen(false); hoverOpened.current = null;
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (openMenu) triggerRefs.current[openMenu]?.focus();
      else if (mobileOpen) headerRef.current?.querySelector<HTMLButtonElement>('.mobile-menu-btn')?.focus();
      setOpenMenu(null); setMobileOpen(false); hoverOpened.current = null;
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('pointerdown', onPointerDown); document.removeEventListener('keydown', onKeyDown); cancelClose(); };
  }, [openMenu, mobileOpen]);

  const groups: { key: MenuKey; label: string; links: MenuLink[] }[] = isAr ? [
    { key: 'how', label: 'آلية العمل', links: [
      { to: '/how-it-works', title: 'استكشف آلية العمل', description: 'تعرّف على خطوات التحضير والتنسيق.' },
      { to: '/for-interpreters', title: 'للمترجمين', description: 'مساحة للتحضير لعملك.' },
      { to: '/for-organizations', title: 'للمؤسسات', description: 'أدوات لتنسيق فرق اللغة.' },
      { to: '/privacy-charter', title: 'الخصوصية والثقة', description: 'تعرّف على حدود المنصة.' },
    ] },
    { key: 'interpreters', label: 'للمترجمين', links: [
      { to: '/login?returnTo=/app', title: 'فحص الجهاز', description: 'تحقق من الميكروفون ومكبر الصوت.' },
      { to: '/login?returnTo=/app', title: 'التحضير والمصطلحات', description: 'استكشف أدوات التحضير والمصطلحات.' },
      { to: '/for-interpreters', title: 'مساحة المترجم', description: 'اكتشف أدوات المترجمين المحترفين.' },
      { to: '/login?mode=signup&returnTo=/app', title: 'أنشئ مساحة عملك', description: 'أنشئ حساباً لمساحة التحضير.' },
    ] },
    { key: 'organizations', label: 'للمؤسسات', links: [
      { to: '/contact?audience=organization', title: 'طلب وصول للمؤسسة', description: 'تواصل معنا بشأن وصول فريقك.' },
      { to: '/privacy-charter', title: 'قواعد السرية', description: 'اطّلع على حدود المنصة والخصوصية.' },
      { to: '/for-organizations', title: 'دليل التنسيق', description: 'تعرّف على أدوات تنسيق الفريق.' },
      { to: '/contact', title: 'تحدث معنا', description: 'اطرح سؤالاً عن البدء.' },
    ] },
  ] : [
    { key: 'how', label: 'How it works', links: [
      { to: '/how-it-works', title: 'Explore how it works', description: 'See how preparation and coordination fit together.' },
      { to: '/for-interpreters', title: 'For interpreters', description: 'A space to prepare for your work.' },
      { to: '/for-organizations', title: 'For organizations', description: 'Tools for coordinating language teams.' },
      { to: '/privacy-charter', title: 'Privacy & trust', description: 'Understand the platform’s boundaries.' },
    ] },
    { key: 'interpreters', label: 'For interpreters', links: [
      { to: '/login?returnTo=/app', title: 'Try a device check', description: 'Check your microphone and speakers.' },
      { to: '/login?returnTo=/app', title: 'Prep & sample glossary', description: 'Read-only checklists and bilingual examples.' },
      { to: '/for-interpreters', title: 'Your interpreting workspace', description: 'Glossaries, briefings, and device checks in one calm desk.' },
      { to: '/login?mode=signup&returnTo=/app', title: 'Create your workspace', description: 'Create an account for your preparation workspace.' },
    ] },
    { key: 'organizations', label: 'For organizations', links: [
      { to: '/contact?audience=organization', title: 'Request organization access', description: 'Talk to us about access for your team.' },
      { to: '/privacy-charter', title: 'Confidentiality rules', description: 'Read about privacy and platform boundaries.' },
      { to: '/for-organizations', title: 'Coordination guide', description: 'Learn about tools for coordinating your team.' },
      { to: '/contact', title: 'Talk to us', description: 'Ask a question about getting started.' },
    ] },
  ];
  const menuFoot: Record<MenuKey, { note: string; to: string; cta: string }> = isAr ? {
    how: { note: 'بنية يقودها الإنسان · مجانية للمترجمين', to: '/how-it-works', cta: 'دليل آلية العمل ←' },
    interpreters: { note: 'مساحة شخصية مجانية · تحضير وفحص جهاز', to: '/privacy-charter', cta: 'الثقة والخصوصية ←' },
    organizations: { note: 'وصول فرق بعد المراجعة · دعوات أحادية الاستخدام', to: '/contact', cta: 'تواصل مع الفريق ←' },
  } : {
    how: { note: 'Human-led, never AI-replaced · Free for interpreters', to: '/how-it-works', cta: 'How it works guide →' },
    interpreters: { note: 'Free personal workspace · Prep & device check', to: '/privacy-charter', cta: 'Trust & privacy →' },
    organizations: { note: 'Reviewed team access · Single-use invites', to: '/contact', cta: 'Contact our team →' },
  };
  const closeAll = () => { cancelClose(); setOpenMenu(null); setMobileOpen(false); hoverOpened.current = null; };
  const onLeave = (event: React.PointerEvent) => {
    if (event.pointerType !== 'mouse' || !hoverOpened.current) return;
    cancelClose();
    closeTimer.current = setTimeout(() => { setOpenMenu(null); hoverOpened.current = null; }, 220);
  };

  return (
    <header className="pub-header" ref={headerRef} onBlur={event => {
      if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) {
        setOpenMenu(null); setMobileOpen(false); hoverOpened.current = null;
      }
    }}>
      <div className="pub-header-inner" onPointerEnter={cancelClose} onPointerLeave={onLeave}>
        <Link to="/" className="pub-landing-logo" aria-label={isAr ? 'الرئيسية VoxRelay' : 'VoxRelay home'} onClick={closeAll}>
          <span dir="ltr" aria-hidden="true">“ Vox<span>Relay</span></span>
        </Link>
        <nav className="pub-nav" aria-label={isAr ? 'التنقل الرئيسي' : 'Primary navigation'}>
          {groups.map((group) => (
            <div className="pub-nav-choice" key={group.key}>
              <button
                type="button" className="pub-nav-trigger" ref={el => { triggerRefs.current[group.key] = el; }}
                aria-expanded={openMenu === group.key} aria-controls={openMenu === group.key ? `public-menu-${group.key}` : undefined}
                onPointerEnter={event => { if (event.pointerType === 'mouse') { cancelClose(); hoverOpened.current = group.key; setOpenMenu(group.key); } }}
                onClick={event => {
                  if (event.detail !== 0 && hoverOpened.current === group.key) { hoverOpened.current = null; return; }
                  hoverOpened.current = null; setOpenMenu(current => current === group.key ? null : group.key);
                }}
              >{group.label}</button>
              {openMenu === group.key && <div id={`public-menu-${group.key}`} className="pub-nav-panel" data-menu={group.key}>
                <div className="pub-nav-panel-grid">
                  {group.links.map((link) => <Link key={link.title} to={link.to} onClick={closeAll}><b>{link.title}</b><span>{link.description}</span></Link>)}
                </div>
                <div className="pub-nav-panel-foot">
                  <span>{menuFoot[group.key].note}</span>
                  <Link to={menuFoot[group.key].to} onClick={closeAll}>{menuFoot[group.key].cta}</Link>
                </div>
              </div>}
            </div>
          ))}
        </nav>
        <div className="pub-actions">
          <button type="button" className="hdr-lang-btn" onClick={() => { closeAll(); setLocale(isAr ? 'en' : 'ar'); }} aria-label={isAr ? 'Switch to English' : 'التبديل إلى العربية'}>{isAr ? 'EN' : 'AR'}</button>
          {!user && <Link to="/login" className="hdr-signin-link">{isAr ? 'تسجيل الدخول' : 'Sign in'}</Link>}
          <Link to={user ? '/app' : '/login?mode=signup&returnTo=/app'} className="hdr-start-pill">{user ? (isAr ? 'مساحة العمل' : 'Workspace') : (isAr ? 'أنشئ مساحة عمل' : 'Create workspace')}</Link>
          <button type="button" className="mobile-menu-btn" aria-expanded={mobileOpen} aria-controls={mobileOpen ? 'mobile-nav-drawer' : undefined} onClick={() => { setOpenMenu(null); setMobileOpen(current => !current); }}>
            {mobileOpen ? (isAr ? 'إغلاق' : 'Close') : (isAr ? 'القائمة' : 'Menu')}
          </button>
        </div>
      </div>
      {mobileOpen && <div id="mobile-nav-drawer" className="mobile-nav-sheet">
        <nav aria-label={isAr ? 'قائمة الجوال' : 'Mobile navigation'}>
          {groups.map(group => <details className="pub-mobile-group" key={group.key}>
            <summary>{group.label}</summary>
            <div>{group.links.map(link => <Link key={link.title} to={link.to} onClick={closeAll}>{link.title}</Link>)}</div>
          </details>)}
          <Link to="/privacy-charter" className="mobile-nav-item" onClick={closeAll}>{isAr ? 'الثقة' : 'Trust'}</Link>
          <Link to="/faq" className="mobile-nav-item" onClick={closeAll}>{isAr ? 'الأسئلة الشائعة' : 'FAQ'}</Link>
          <Link to="/status" className="mobile-nav-item" onClick={closeAll}>{isAr ? 'حالة النظام' : 'System status'}</Link>
          <Link to="/ai-boundaries" className="mobile-nav-item" onClick={closeAll}>{isAr ? 'حدود الذكاء الاصطناعي' : 'AI boundaries'}</Link>
          <Link to="/security" className="mobile-nav-item" onClick={closeAll}>{isAr ? 'الأمن' : 'Security'}</Link>
          <Link to="/field-notes" className="mobile-nav-item" onClick={closeAll}>{isAr ? 'ملاحظات الممارسة' : 'Field notes'}</Link>
          <Link to="/contact" className="mobile-nav-item" onClick={closeAll}>{isAr ? 'تواصل معنا' : 'Contact'}</Link>
          {!user && <Link to="/login" className="mobile-nav-item" onClick={closeAll}>{isAr ? 'تسجيل الدخول' : 'Sign in'}</Link>}
          <Link to={user ? '/app' : '/login?mode=signup&returnTo=/app'} className="mobile-nav-cta" onClick={closeAll}>{user ? (isAr ? 'مساحة العمل' : 'Workspace') : (isAr ? 'أنشئ مساحة عمل' : 'Create workspace')}</Link>
        </nav>
      </div>}
    </header>
  );
}
