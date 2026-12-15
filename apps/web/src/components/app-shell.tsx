'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { apiClient } from '../lib/api-client';
import { Navbar } from './navbar';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [brand, setBrand] = useState<any>(null);

  useEffect(() => {
    if (pathname === '/login') return;

    let active = true;
    const checkSession = async () => {
      setAuthorized(false);
      if (!localStorage.getItem('gareen_token')) {
        router.replace('/login');
        return;
      }
      try {
        await apiClient.get('/auth/me');
        if (active) setAuthorized(true);
      } catch {
        if (active) router.replace('/login');
      }
    };

    const onAuthChanged = () => void checkSession();
    window.addEventListener('gareen:auth-changed', onAuthChanged);
    window.addEventListener('storage', onAuthChanged);
    void checkSession();
    return () => {
      active = false;
      window.removeEventListener('gareen:auth-changed', onAuthChanged);
      window.removeEventListener('storage', onAuthChanged);
    };
  }, [pathname, router]);

  useEffect(() => {
    const updateBrand = (event: Event) => setBrand((event as CustomEvent).detail);
    window.addEventListener('gareen:branding', updateBrand);
    return () => window.removeEventListener('gareen:branding', updateBrand);
  }, []);

  if (pathname === '/login') return <>{children}</>;
  if (!authorized) {
    return <main className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Checking your session…</main>;
  }

  return (
    <div className="relative min-h-screen flex">
      <Navbar />
      <div className="flex min-w-0 flex-1 flex-col">
      <main data-chat={pathname === '/chat'} className={pathname === '/chat' ? 'flex-1 min-w-0 w-full px-3 py-3' : 'console-page flex-1 min-w-0 w-full max-w-7xl mx-auto px-4 sm:px-8 py-7'}>{children}</main>
      </div>
    </div>
  );
}
