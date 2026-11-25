import { useEffect, useState } from 'react';

const KEY = 'chargeshare:sidebar-collapsed';

/** Collapse preference for the tablet (768–1023px) sidebar. Defaults to collapsed. */
export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem(KEY) !== 'false'; } catch { return true; }
  });
  useEffect(() => {
    try { localStorage.setItem(KEY, String(collapsed)); } catch { /* ignore */ }
  }, [collapsed]);
  return { collapsed, toggle: () => setCollapsed((c) => !c) };
}
