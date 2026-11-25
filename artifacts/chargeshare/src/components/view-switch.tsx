import { useNavigate } from 'react-router-dom';
import { Car, Home } from 'lucide-react';
import { useAppView } from '@/hooks/use-app-view';
import { useAuth } from '@/context/AuthContext';
import { VIEW_HOME } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import type { AppView } from '@/types';
import { dataService } from '@/services/dataService';
import { useState } from 'react';

const OPTIONS: { value: AppView; label: string; icon: typeof Car }[] = [
  { value: 'driver', label: 'Driver', icon: Car },
  { value: 'owner', label: 'Owner', icon: Home },
];

/** Segmented Driver/Owner switch (radio group, arrow keys). Navigates to that view's home. Presentation only. */
export function ViewSwitch({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { view, setView } = useAppView();
  const { profile, setProfile } = useAuth();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const select = async (v: AppView) => {
    if (saving || !profile) return;
    setError('');
    setSaving(true);
    try {
      const updated = profile.role === v ? profile : await dataService.profiles.updateMine({ role: v });
      setProfile(updated);
      setView(v);
      navigate(VIEW_HOME[v]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update your view. Try again.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <div
      role="radiogroup"
      aria-label="Switch view"
      aria-busy={saving}
      className={cn('grid grid-cols-2 rounded-lg border border-border bg-background p-0.5', compact && 'grid-cols-1 gap-0.5', className)}
      onKeyDown={(e) => {
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
          e.preventDefault();
          const next: AppView = view === 'driver' ? 'owner' : 'driver';
          const group = e.currentTarget;
          select(next);
          requestAnimationFrame(() => (group.querySelector(`[data-value="${next}"]`) as HTMLElement | null)?.focus());
        }
      }}
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const active = view === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={compact ? `${label} view` : undefined}
            title={compact ? `${label} view` : undefined}
            tabIndex={active ? 0 : -1}
            data-value={value}
            data-testid={`switch-view-${value}${compact ? '-compact' : ''}`}
            onClick={() => void select(value)}
            disabled={saving}
            className={cn(
              'flex h-8 items-center justify-center gap-1.5 rounded-md text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              active ? 'bg-card text-foreground ring-1 ring-inset ring-border' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className={cn('h-3.5 w-3.5', active && 'text-primary')} />
            {!compact && label}
          </button>
        );
      })}
      {error && <p role="alert" className="col-span-2 px-2 pt-1 text-xs text-destructive" data-testid="text-switch-error">{error}</p>}
    </div>
  );
}
