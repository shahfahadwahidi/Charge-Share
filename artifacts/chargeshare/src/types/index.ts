import type { LucideIcon } from 'lucide-react';

/** Which side of the marketplace the UI is presenting. UI-only — not an authorization role. */
export type AppView = 'driver' | 'owner';

export interface NavItem {
  label: string;
  shortLabel?: string;
  to: string;
  icon: LucideIcon;
}
