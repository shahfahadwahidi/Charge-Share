import { Compass, CalendarClock, History, LayoutGrid, PlugZap, Handshake, Wallet } from 'lucide-react';
import type { AppView, NavItem } from '@/types';

export const NAV: Record<AppView, NavItem[]> = {
  driver: [
    { label: 'Explore', to: '/explore', icon: Compass },
    { label: 'Bookings', to: '/bookings', icon: CalendarClock },
    { label: 'History', to: '/history', icon: History },
  ],
  owner: [
    { label: 'Dashboard', shortLabel: 'Overview', to: '/owner/dashboard', icon: LayoutGrid },
    { label: 'Chargers', to: '/owner/chargers', icon: PlugZap },
    { label: 'Negotiations', shortLabel: 'Offers', to: '/owner/negotiations', icon: Handshake },
    { label: 'Earnings', to: '/owner/earnings', icon: Wallet },
  ],
};

export const viewFromPath = (path: string): AppView | null =>
  path.startsWith('/owner') ? 'owner' : ['/explore', '/bookings', '/history'].some((p) => path.startsWith(p)) ? 'driver' : null;

export const VIEW_HOME: Record<AppView, string> = { driver: '/explore', owner: '/owner/dashboard' };
