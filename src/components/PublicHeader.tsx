import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, useLocale } from '../context/hooks';
import { WalkthroughModal } from './WalkthroughModal';

type MenuKey = 'how' | 'interpreters' | 'organizations';
type NavIcon = 'compass' | 'mic' | 'building' | 'shield' | 'book' | 'desk' | 'plusBox' | 'chat' | 'play';
type MenuLink = { title: string; description: string; icon: NavIcon; tag?: string; featured?: boolean; tone?: 'org' } & ({ to: string; action?: never } | { action: 'walkthrough'; to?: never });
type MenuFeature = { to: string; image: string; alt: string; title: string; description: string; cta: string };
type MenuPillGroup = { label: string; pills: { label: string; to: string }[] };
type MenuGroup = { key: MenuKey; label: string; kicker: string; links: MenuLink[]; feature: MenuFeature; pillGroups: MenuPillGroup[]; footLeft: string; footRight: string };

const NAV_ICONS: Record<NavIcon, React.ReactNode> = {
  compass: (<><circle cx="12" cy="12" r="9" /><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" /></>),
  mic: (<><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 10a7 7 0 0 0 14 0" /><line x1="12" y1="17" x2="12" y2="21" /></>),
  building: (<><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M9 21v-4h6v4" /><path d="M8 7h.01M12 7h.01M16 7h.01M8 11h.01M12 11h.01M16 11h.01" /></>),
  shield: (<><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z" /><path d="M9.5 12.2l1.8 1.8 3.6-3.8" /></>),
  book: (<><path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H10a2 2 0 0 1 2 2v16a2 2 0 0 0-2-2H4.5A2.5 2.5 0 0 1 2 16.5v-11z" /><path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H14a2 2 0 0 1 2 2v16a2 2 0 0 1 2-2h5.5A2.5 2.5 0 0 0 22 16.5v-11z" /></>),
  desk: (<><rect x="3" y="4" width="18" height="16" rx="2" /><line x1="9" y1="4" x2="9" y2="20" /><line x1="13" y1="9" x2="17" y2="9" /><line x1="13" y1="13" x2="17" y2="13" /></>),
  plusBox: (<><rect x="4" y="4" width="16" height="16" rx="3" /><line x1="12" y1="8.5" x2="12" y2="15.5" /><line x1="8.5" y1="12" x2="15.5" y2="12" /></>),
  chat: (<path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z" />),
  play: (<><circle cx="12" cy="12" r="9" /><polygon points="10 8.5 16 12 10 15.5 10 8.5" /></>),
};

/** Shared public header, aligned with the landing navigation. */
export function PublicHeader() {
  const { locale, setLocale } = useLocale();
  const { user } = useAuth();
  const isAr = locale === 'ar';
  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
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

  const groups: MenuGroup[] = isAr ? [
    { key: 'how', label: 'آلية العمل', kicker: 'نظرة عامة على المنصة', links: [
      { to: '/how-it-works', title: 'استكشف آلية العمل', description: 'تعرّف على خطوات التحضير والتنسيق.', icon: 'compass', featured: true },
      { to: '/for-interpreters', title: 'للمترجمين', description: 'مساحة للتحضير لعملك.', icon: 'mic' },
      { to: '/for-organizations', title: 'للمؤسسات', description: 'أدوات لتنسيق فرق اللغة.', icon: 'building', tone: 'org' },
      { to: '/privacy-charter', title: 'الخصوصية والثقة', description: 'تعرّف على حدود المنصة.', icon: 'shield', tone: 'org' },
      { action: 'walkthrough', title: 'شاهد جولة الفيديو', description: 'تعرّف على آلية عمل VOXRELAY في دقيقتين و54 ثانية.', icon: 'play', tag: '2:54' },
    ], feature: { to: '/how-it-works', image: '/images/before/prepare.webp', alt: 'دفتر كتان مفتوح مع قلم حبر نحاسي في ضوء كهرماني دافئ', title: 'التحضير ممارسةٌ هادئة.', description: 'مصمم ليجلس بهدوء بجانب أي مكالمة فيديو أو هاتف — دون أي تسجيل أو استبدال للمترجم.', cta: 'دليل آلية العمل' }, footLeft: 'يقوده الإنسان، ولا يستبدله الذكاء الاصطناعي', footRight: 'مجانية للمترجمين المنفردين', pillGroups: [{ label: 'استكشف', pills: [{ label: 'نظرة عامة', to: '/how-it-works' }, { label: 'الخصوصية', to: '/privacy-charter' }, { label: 'ملاحظات الممارسة', to: '/field-notes' }] }, { label: 'لمن', pills: [{ label: 'المترجمون', to: '/for-interpreters' }, { label: 'المؤسسات', to: '/for-organizations' }, { label: 'تواصل معنا', to: '/contact' }] }] },
    { key: 'interpreters', label: 'للمترجمين', kicker: 'مكتب المترجم الشخصي', links: [
      { to: '/login?returnTo=/app', title: 'فحص الجهاز', description: 'تحقق من الميكروفون ومكبر الصوت.', icon: 'mic' },
      { to: '/login?returnTo=/app', title: 'التحضير والمصطلحات', description: 'استكشف أدوات التحضير والمصطلحات.', icon: 'book' },
      { to: '/for-interpreters', title: 'مساحة المترجم', description: 'اكتشف أدوات المترجمين المحترفين.', icon: 'desk' },
      { to: '/login?mode=signup&returnTo=/app', title: 'أنشئ مساحة عملك', description: 'أنشئ حساباً لمساحة التحضير.', icon: 'plusBox', tag: 'مجاني', featured: true },
    ], feature: { to: '/privacy-charter', image: '/images/before/check.webp', alt: 'ميكروفون استوديو وسماعات في ضوء كهرماني', title: 'تحقق قبل فتح الميكروفون.', description: 'أجرِ فحصاً صوتياً محلياً بدقة 48 كيلوهرتز ورتّب زوج لغتك قبل الاتصال — لا يغادر أي صوت متصفحك.', cta: 'الثقة والخصوصية' }, footLeft: 'مساحة شخصية مجانية · التحضير وفحص الجهاز', footRight: 'لا تُسجَّل أي بيانات', pillGroups: [{ label: 'تحضّر', pills: [{ label: 'فحص الجهاز', to: '/login?returnTo=/app' }, { label: 'المصطلحات', to: '/for-interpreters' }, { label: 'التوفر', to: '/for-interpreters' }] }, { label: 'ابدأ', pills: [{ label: 'مساحة مجانية', to: '/login?mode=signup&returnTo=/app' }, { label: 'تسجيل الدخول', to: '/login' }] }] },
    { key: 'organizations', label: 'للمؤسسات', kicker: 'فرق اللغة والمؤسسات', links: [
      { to: '/contact?audience=organization', title: 'طلب وصول للمؤسسة', description: 'تواصل معنا بشأن وصول فريقك.', icon: 'building', tag: 'مراجعة', featured: true, tone: 'org' },
      { to: '/privacy-charter', title: 'قواعد السرية', description: 'اطّلع على حدود المنصة والخصوصية.', icon: 'shield', tone: 'org' },
      { to: '/for-organizations', title: 'دليل التنسيق', description: 'تعرّف على أدوات تنسيق الفريق.', icon: 'compass', tone: 'org' },
      { to: '/contact', title: 'تحدث معنا', description: 'اطرح سؤالاً عن البدء.', icon: 'chat', tone: 'org' },
    ], feature: { to: '/contact', image: '/images/before/coordinate.webp', alt: 'بطاقات شفافة متطبقة وبوصلة نحاسية في ضوء دافئ', title: 'تنسيق هادئ على نطاق واسع.', description: 'شارك حزم المصطلحات ونوافذ التوفر وحدوداً آمنة للبيانات عبر دعوات أحادية الاستخدام بعد المراجعة.', cta: 'تواصل مع فريقنا' }, footLeft: 'وصول الفرق بعد المراجعة · دعوات أحادية الاستخدام', footRight: 'حدود واعية بقواعد HIPAA', pillGroups: [{ label: 'حسب الإعداد', pills: [{ label: 'العيادات', to: '/for-organizations' }, { label: 'المحاكم', to: '/for-organizations' }, { label: 'المدارس', to: '/for-organizations' }, { label: 'عن بُعد', to: '/contact' }] }, { label: 'حسب حجم الفريق', pills: [{ label: 'منفرد', to: '/contact?audience=organization' }, { label: 'فرق صغيرة', to: '/contact?audience=organization' }, { label: 'مؤسسات', to: '/contact?audience=organization' }] }] },
  ] : [
    { key: 'how', label: 'How it works', kicker: 'Platform overview', links: [
      { to: '/how-it-works', title: 'Explore how it works', description: 'See how preparation and coordination fit together.', icon: 'compass', featured: true },
      { to: '/for-interpreters', title: 'For interpreters', description: 'A calm space to prepare for your work.', icon: 'mic' },
      { to: '/for-organizations', title: 'For organizations', description: 'Tools for coordinating language teams.', icon: 'building', tone: 'org' },
      { to: '/privacy-charter', title: 'Privacy & trust', description: 'Understand the platform’s boundaries.', icon: 'shield', tone: 'org' },
      { action: 'walkthrough', title: 'Watch walkthrough', description: 'See how VOXRELAY works in 2 minutes 54 seconds.', icon: 'play', tag: '2:54' },
    ], feature: { to: '/how-it-works', image: '/images/before/prepare.webp', alt: 'Open linen notebook with brass fountain pen in warm amber light', title: 'Preparation is a practice.', description: 'Built to sit quietly beside any video or phone call—never recording, never replacing the interpreter.', cta: 'How it works guide' }, footLeft: 'Human-led, never AI-replaced', footRight: 'Free for solo interpreters', pillGroups: [{ label: 'Explore', pills: [{ label: 'Overview', to: '/how-it-works' }, { label: 'Privacy charter', to: '/privacy-charter' }, { label: 'Field notes', to: '/field-notes' }, { label: 'FAQ', to: '/faq' }] }, { label: 'For', pills: [{ label: 'Interpreters', to: '/for-interpreters' }, { label: 'Organizations', to: '/for-organizations' }, { label: 'Contact', to: '/contact' }] }] },
    { key: 'interpreters', label: 'For interpreters', kicker: 'Personal interpreter desk', links: [
      { to: '/login?returnTo=/app', title: 'Try a device check', description: 'Check your microphone and speakers locally.', icon: 'mic' },
      { to: '/login?returnTo=/app', title: 'Prep & sample glossary', description: 'Read-only checklists and bilingual examples.', icon: 'book' },
      { to: '/for-interpreters', title: 'Your interpreting workspace', description: 'Glossaries, briefings, and device checks in one calm desk.', icon: 'desk' },
      { to: '/login?mode=signup&returnTo=/app', title: 'Create your workspace', description: 'Create an account for your preparation workspace.', icon: 'plusBox', tag: 'Free', featured: true },
    ], feature: { to: '/privacy-charter', image: '/images/before/check.webp', alt: 'Studio condenser microphone and headphones in warm amber-teal light', title: 'Verify before you unmute.', description: 'Run a 48 kHz local acoustic check and stage your language pair before dial-in—zero audio leaves your browser.', cta: 'Trust & privacy' }, footLeft: 'Free personal workspace · Prep & device check', footRight: '0 bytes recorded', pillGroups: [{ label: 'Prepare', pills: [{ label: 'Device check', to: '/login?returnTo=/app' }, { label: 'Glossaries', to: '/for-interpreters' }, { label: 'Availability', to: '/for-interpreters' }] }, { label: 'Start', pills: [{ label: 'Free workspace', to: '/login?mode=signup&returnTo=/app' }, { label: 'Sign in', to: '/login' }] }] },
    { key: 'organizations', label: 'For organizations', kicker: 'Language teams & clinics', links: [
      { to: '/contact?audience=organization', title: 'Request organization access', description: 'Talk to us about access for your team.', icon: 'building', tag: 'Reviewed', featured: true, tone: 'org' },
      { to: '/privacy-charter', title: 'Confidentiality rules', description: 'Read about privacy and platform boundaries.', icon: 'shield', tone: 'org' },
      { to: '/for-organizations', title: 'Coordination guide', description: 'Learn about tools for coordinating your team.', icon: 'compass', tone: 'org' },
      { to: '/contact', title: 'Talk to us', description: 'Ask a question about getting started.', icon: 'chat', tone: 'org' },
    ], feature: { to: '/contact', image: '/images/before/coordinate.webp', alt: 'Layered translucent vellum cards and brass compass in amber-teal light', title: 'Quiet coordination at scale.', description: 'Share terminology packs, availability windows, and PHI-safe boundaries with reviewed single-use invites.', cta: 'Contact our team' }, footLeft: 'Reviewed team access · Single-use invites', footRight: 'HIPAA-conscious boundaries', pillGroups: [{ label: 'By setting', pills: [{ label: 'Clinics', to: '/for-organizations' }, { label: 'Courts', to: '/for-organizations' }, { label: 'Schools', to: '/for-organizations' }, { label: 'Remote', to: '/contact' }] }, { label: 'By team size', pills: [{ label: 'Solo', to: '/contact?audience=organization' }, { label: 'Small teams', to: '/contact?audience=organization' }, { label: 'Enterprise', to: '/contact?audience=organization' }] }] },
  ];
  const closeAll = () => { cancelClose(); setOpenMenu(null); setMobileOpen(false); hoverOpened.current = null; };
  const onLeave = (event: React.PointerEvent) => {
    if (event.pointerType !== 'mouse' || !hoverOpened.current) return;
    cancelClose();
    closeTimer.current = setTimeout(() => { setOpenMenu(null); hoverOpened.current = null; }, 220);
  };

  const openWalkthrough = () => { closeAll(); setWalkthroughOpen(true); };

  return (
    <>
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
              ><span>{group.label}</span><svg className="pub-nav-chevron" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M4.5 6.5L8 10L11.5 6.5" /></svg></button>
              {openMenu === group.key && (
                <div id={`public-menu-${group.key}`} className="pub-nav-panel" data-menu={group.key}>
                  <div className="mega-body">
                    <div className="mega-dir">
                      <div className="dir-kicker">{group.kicker}</div>
                      <div className="dir-list">
                        {group.links.map((link) => {
                          const content = (
                            <>
                              <span className={`dir-icon${link.tone === 'org' ? ' org' : ''}`} aria-hidden="true">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{NAV_ICONS[link.icon]}</svg>
                              </span>
                              <span className="dir-text">
                                <span className="dir-title-row">
                                  <span className="dir-title">{link.title}</span>
                                  {link.tag && <span className={`dir-tag${link.tone === 'org' ? ' org' : ''}`}>{link.tag}</span>}
                                </span>
                                <span className="dir-desc">{link.description}</span>
                              </span>
                              <span className={`dir-arrow${link.tone === 'org' ? ' org' : ''}`} aria-hidden="true">→</span>
                            </>
                          );
                          return link.action === 'walkthrough' ? (
                            <button key={link.title} type="button" onClick={openWalkthrough} className={`dir-item${link.featured ? ' featured' : ''}`}>
                              {content}
                            </button>
                          ) : (
                            <Link key={link.title} to={link.to} onClick={closeAll} className={`dir-item${link.featured ? ' featured' : ''}`}>
                              {content}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                    <div className="mega-feature">
                      <div className="feature-photo-frame">
                        <img className="feature-photo" src={group.feature.image} alt={group.feature.alt} />
                      </div>
                      <div className="feature-copy">
                        <h3>{group.feature.title}</h3>
                        <p>{group.feature.description}</p>
                        <Link className={`feature-link${group.key === 'organizations' ? ' org' : ''}`} to={group.feature.to} onClick={closeAll}><span>{group.feature.cta}</span><span aria-hidden="true">→</span></Link>
                      </div>
                    </div>
                  </div>
                  <div className="mega-pills">
                    {group.pillGroups.map((pillGroup) => (
                      <div className="mega-pill-group" key={pillGroup.label}>
                        <div className="mega-pill-label">{pillGroup.label}</div>
                        <div className="mega-pill-row">
                          {pillGroup.pills.map((pill) => <Link key={pill.label} to={pill.to} onClick={closeAll} className="mega-pill">{pill.label}</Link>)}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mega-foot">
                    <span className="foot-left"><span className="foot-dot" aria-hidden="true" />{group.footLeft}</span>
                    <span className="foot-right">{group.footRight}</span>
                  </div>
                </div>
              )}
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
            <div>{group.links.map(link => link.action === 'walkthrough'
              ? <button key={link.title} type="button" onClick={openWalkthrough}>{link.title}</button>
              : <Link key={link.title} to={link.to} onClick={closeAll}>{link.title}</Link>)}</div>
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
    <WalkthroughModal open={walkthroughOpen} onClose={() => setWalkthroughOpen(false)} />
    </>
  );
}
