'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BookOpen, Braces, ListFilter, Menu, X, BriefcaseBusiness, ChevronLeft, ChevronRight, Home, Key, Layers, LogOut, MessageCircle, MessageSquareCode, Music, Rocket, Sparkles, Webhook } from 'lucide-react';
import { apiClient } from '../lib/api-client';
import styles from './navbar.module.css';

const groups = [
  { label: 'Workspace', links: [
    { href: '/', label: 'Overview', Icon: Home },
    { href: '/instances', label: 'Instances', Icon: Layers },
    { href: '/operations', label: 'Operations', Icon: ListFilter },
  ] },
  { label: 'Developers', links: [
    { href: '/playground', label: 'API playground', Icon: Braces },
    { href: '/developer', label: 'Developer tools', Icon: MessageSquareCode },
    { href: '/api-keys', label: 'API keys', Icon: Key },
    { href: '/webhooks', label: 'Webhooks', Icon: Webhook },
    { href: '/logs', label: 'Message logs', Icon: ListFilter },
    { href: '/docs', label: 'API reference', Icon: BookOpen },
  ] },
  { label: 'Messaging', links: [
    { href: '/chat', label: 'Live chat', Icon: MessageCircle },
    { href: '/interactive', label: 'Interactive messages', Icon: Sparkles },
    { href: '/media', label: 'Media & voice', Icon: Music },
  ] },
  { label: 'Business', links: [
    { href: '/crm', label: 'CRM', Icon: BriefcaseBusiness },
    { href: '/platform', label: 'Growth platform', Icon: Rocket },
  ] },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [brand, setBrand] = useState<{ companyName?: string; name?: string; logoUrl?: string; primaryColor?: string; faviconUrl?: string; hidePlatformBranding?: boolean } | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { setMobileOpen(false); }, [pathname]);
  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusFrame = requestAnimationFrame(() => sidebarRef.current?.focus());
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setMobileOpen(false); triggerRef.current?.focus(); }
      if (event.key !== 'Tab') return;
      const controls = Array.from(sidebarRef.current?.querySelectorAll<HTMLElement>('a,button') || []).filter(el => el.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (document.activeElement === sidebarRef.current || !sidebarRef.current?.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? last : first)?.focus(); return; }
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    const handleResize = () => { if (window.innerWidth > 640) setMobileOpen(false); };
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleResize);
    return () => { cancelAnimationFrame(focusFrame); document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', handleKey); window.removeEventListener('resize', handleResize); };
  }, [mobileOpen]);

  useEffect(() => { setCollapsed(localStorage.getItem('gareen_sidebar_collapsed') === 'true'); }, []);
  const toggleCollapsed = () => setCollapsed(value => {
    localStorage.setItem('gareen_sidebar_collapsed', String(!value));
    return !value;
  });

  useEffect(() => {
    apiClient.get(`/agencies/public/branding?host=${encodeURIComponent(window.location.hostname)}`).then(response => {
      const value = response.data?.data;
      if (!value) return;
      setBrand(value);
      document.documentElement.style.setProperty('--agency-primary', value.primaryColor || '#8b5cf6');
      if (value.faviconUrl) {
        let icon = document.querySelector("link[rel='icon']") as HTMLLinkElement | null;
        if (!icon) { icon = document.createElement('link'); icon.rel = 'icon'; document.head.appendChild(icon); }
        icon.href = value.faviconUrl;
      }
      window.dispatchEvent(new CustomEvent('gareen:branding', { detail: value }));
    }).catch(() => undefined);
  }, []);

  const logout = () => {
    localStorage.removeItem('gareen_token');
    window.dispatchEvent(new Event('gareen:auth-changed'));
    router.replace('/login');
  };

  return <>
    <div className={styles.mobileBar}><button ref={triggerRef} type="button" aria-label="Open navigation" aria-expanded={mobileOpen} aria-controls="workspace-navigation" onClick={() => setMobileOpen(true)}><Menu size={20} /></button><span>{brand?.companyName || brand?.name || 'Gareen Engine'}</span></div>
    {mobileOpen && <button type="button" aria-label="Close navigation" className={styles.backdrop} onClick={() => { setMobileOpen(false); triggerRef.current?.focus(); }} />}
    <aside ref={sidebarRef} tabIndex={-1} role={mobileOpen ? 'dialog' : undefined} aria-modal={mobileOpen || undefined} id="workspace-navigation" aria-label="Main navigation" className={styles.sidebar} data-collapsed={collapsed} data-mobile-open={mobileOpen}>
    <button type="button" className={styles.mobileClose} aria-label="Close menu" onClick={() => { setMobileOpen(false); triggerRef.current?.focus(); }}><X size={18} /></button>
    <Link href="/" title="Overview" className={styles.brand}>
      <span className={styles.logo}>{brand?.logoUrl ? <img src={brand.logoUrl} alt="Brand logo" /> : <MessageSquareCode size={19} />}</span>
      <span className={styles.brandText}><strong>{brand?.companyName || brand?.name || 'Gareen Engine'}</strong><small>API workspace</small></span>
    </Link>
    <nav className={styles.links}>{groups.map(group => <div key={group.label} className={styles.group} role="group" aria-label={group.label}>
      <div className={styles.sectionLabel}>{group.label}</div>
      {group.links.map(({ href, label, Icon }) => <Link key={href} href={href} title={label} aria-label={label} onClick={() => setMobileOpen(false)} aria-current={(href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(href + '/')) ? 'page' : undefined} className={styles.navLink}><Icon size={17} /><span>{label}</span></Link>)}
    </div>)}</nav>
    <div className={styles.bottom}>
      <button type="button" onClick={toggleCollapsed} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} className={styles.collapseButton}>{collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}<span>Collapse sidebar</span></button>
      <button type="button" onClick={logout} title="Log out" className={styles.navLink}><LogOut size={17} /><span>Log out</span></button>
    </div>
  </aside></>;
}
