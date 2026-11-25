import { useState } from 'react';
import { Info, Check, Circle } from 'lucide-react';
import { Modal, ModalClose } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { isDemoMode } from '@/services/dataService';
import { cn } from '@/lib/utils';

const READY = ['Responsive shell: sidebar, compact rail, mobile tabs', 'Driver and Owner navigation views', 'Design system primitives', 'Route structure and page titles', 'Data layer: Supabase, with a Demo Mode fallback'];
const NEXT = ['Accounts and sign-in', 'Charger listings and map search', 'Bookings, offers and payouts'];

export function AboutPreview({ variant = 'badge', className }: { variant?: 'badge' | 'icon' | 'row'; className?: string }) {
  const [open, setOpen] = useState(false);
  const trigger =
    variant === 'icon' ? (
      <Button variant="ghost" size="icon" aria-label="About this preview" className={className} data-testid="button-about-preview-icon">
        <Info />
      </Button>
    ) : variant === 'row' ? (
      <button type="button" className={cn('flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-sm text-muted-foreground transition-colors hover:bg-foreground/[0.04] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', className)} data-testid="button-about-preview-row">
        <Info className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
        <span>About this preview</span>
      </button>
    ) : (
      <button type="button" className={cn('rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', className)} data-testid="button-about-preview">
        <Badge variant="outline" className="cursor-pointer gap-2 hover:border-primary/40 hover:text-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-primary cs-pulse" />
          Foundation preview
        </Badge>
      </button>
    );

  return (
    <Modal
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
      title="About this preview"
      description="You're looking at ChargeShare's foundation — the structure every feature will be built on."
      footer={
        <ModalClose asChild>
          <Button data-testid="button-about-done">Got it</Button>
        </ModalClose>
      }
    >
      <div className="grid gap-5">
        <section>
          <h3 className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">In place</h3>
          <ul className="grid gap-2">
            {READY.map((r) => (
              <li key={r} className="flex items-start gap-2.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{r}</li>
            ))}
          </ul>
        </section>
        <section>
          <h3 className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Not built yet</h3>
          <ul className="grid gap-2 text-muted-foreground">
            {NEXT.map((r) => (
              <li key={r} className="flex items-start gap-2.5"><Circle className="mt-1 h-3 w-3 shrink-0" />{r}</li>
            ))}
          </ul>
        </section>
        <p className="rounded-lg border border-border bg-background p-3 text-[13px] leading-relaxed text-muted-foreground">
          {isDemoMode
            ? 'Running in Demo Mode: sample data is kept in this browser only and nothing is sent to a server.'
            : 'Connected to Supabase: data is stored in your Supabase project.'}{' '}
          The Driver / Owner switch only changes what you see — it doesn't grant access to anything.
        </p>
      </div>
    </Modal>
  );
}
