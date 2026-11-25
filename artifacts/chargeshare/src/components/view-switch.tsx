import { useNavigate } from 'react-router-dom';
import { Car, Home } from 'lucide-react';
import { useAppView } from '@/hooks/use-app-view';
import { VIEW_HOME } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import type { AppView } from '@/types';

const OPTIONS: { value: AppView; label: string; icon: typeof Car }[] = [
  { value: 'driver', label: 'Driver', icon: Car },
  { value: 'owner', label: 'Owner', icon: Home },
];

/** Segmented Driver/Owner switch (radio group, arrow keys). Navigates to that view's home. Presentation only. */
export function ViewSwitch({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { view, setView } = useAppView();
  const navigate = useNavigate();
  const select = (v: AppView) => {
    setView(v);
    navigate(VIEW_HOME[v]);
  };
  return (
    <div
      role="radiogroup"
      aria-label="Switch view"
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
            onClick={() => select(value)}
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
    </div>
  );
}
