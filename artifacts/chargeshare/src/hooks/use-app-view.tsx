import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import type { AppView } from '@/types';
import { viewFromPath } from '@/lib/navigation';

const KEY = 'chargeshare:view';
const Ctx = createContext<{ view: AppView; setView: (v: AppView) => void } | null>(null);

/** Driver/Owner presentation mode. Follows the route; remembered for neutral routes like /profile. */
export function AppViewProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [view, setView] = useState<AppView>(() => {
    const fromPath = viewFromPath(pathname);
    if (fromPath) return fromPath;
    try { return localStorage.getItem(KEY) === 'owner' ? 'owner' : 'driver'; } catch { return 'driver'; }
  });
  useEffect(() => {
    const fromPath = viewFromPath(pathname);
    if (fromPath) setView(fromPath);
  }, [pathname]);
  useEffect(() => {
    try { localStorage.setItem(KEY, view); } catch { /* storage unavailable */ }
  }, [view]);
  return <Ctx.Provider value={{ view, setView }}>{children}</Ctx.Provider>;
}

export function useAppView() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAppView must be used inside AppViewProvider');
  return c;
}
