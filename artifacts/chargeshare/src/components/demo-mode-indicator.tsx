import { supabaseConfigProblem } from '@/lib/supabase';
import { isDemoMode } from '@/services/dataService';
import { cn } from '@/lib/utils';

const EXPLANATION = supabaseConfigProblem
  ? `Demo Mode: sample data saved in this browser only. Supabase is not connected: ${supabaseConfigProblem}`
  : 'Demo Mode: sample data saved in this browser only. Add your Supabase URL and key to use a real database.';

/** Small, quiet badge shown only while the app runs on local demo data. */
export function DemoModeIndicator({ className }: { className?: string }) {
  if (!isDemoMode) return null;
  return (
    <span
      role="status"
      title={EXPLANATION}
      aria-label={EXPLANATION}
      data-testid="status-demo-mode"
      className={cn(
        'inline-flex h-6 shrink-0 cursor-default select-none items-center gap-1.5 whitespace-nowrap rounded-full border border-border px-2.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-muted-foreground',
        className,
      )}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full border border-muted-foreground/70 max-[359px]:hidden" />
      <span>
        Demo<span className="max-[359px]:sr-only"> Mode</span>
      </span>
    </span>
  );
}
