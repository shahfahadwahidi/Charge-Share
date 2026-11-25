import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

/** Route-specific empty state: framed glyph, honest copy, and what will live here. */
export function EmptyState({ icon: Icon, title, body, upcoming, action, testId }: { icon: LucideIcon; title: string; body: string; upcoming: string[]; action?: ReactNode; testId: string }) {
  return (
    <Card className="cs-rise overflow-hidden [animation-delay:80ms]" data-testid={testId}>
      <div className="grid md:grid-cols-[1.1fr_1fr]">
        <div className="flex flex-col items-start gap-5 p-6 sm:p-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-primary/25 bg-primary/[0.08]">
            <Icon className="h-5 w-5 text-primary" strokeWidth={1.75} />
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold tracking-tight">{title}</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{body}</p>
          </div>
          {action}
        </div>
        <div className="cs-grid border-t border-border bg-background/40 p-6 sm:p-8 md:border-l md:border-t-0">
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Planned here</p>
            <Badge variant="outline">Not built</Badge>
          </div>
          <ol className="mt-4 grid gap-2">
            {upcoming.map((u, i) => (
              <li key={u} className="flex items-center gap-3 rounded-lg border border-border bg-card/80 px-3 py-2.5 text-sm">
                <span className="font-mono text-[11px] text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
                <span className="min-w-0">{u}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Card>
  );
}
