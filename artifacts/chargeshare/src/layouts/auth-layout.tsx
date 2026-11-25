import { Link, Outlet } from 'react-router-dom';
import { Wordmark } from '@/components/brand';
import { AboutPreview } from '@/components/about-preview';
import { DemoModeIndicator } from '@/components/demo-mode-indicator';

export function AuthLayout() {
  return (
    <div className="grid min-h-[100dvh] bg-background lg:grid-cols-[1fr_1.05fr]">
      <aside className="cs-grid relative hidden overflow-hidden border-r border-border lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Link to="/explore" aria-label="ChargeShare home" className="w-fit rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Wordmark /></Link>
        <div className="max-w-md">
          <div className="mb-8 h-px w-16 cs-gradient" />
          <p className="font-display text-[40px] font-semibold leading-[1.05] tracking-tight">The charger down the street is closer than the station.</p>
          <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">Drivers book time on a neighbor's home charger. Owners earn from the hours it would sit idle.</p>
        </div>
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Driver / Owner / Neighborhood</p>
      </aside>
      <div className="flex flex-col">
        <div className="flex h-16 items-center justify-between gap-3 px-5 sm:px-8">
          <Link to="/explore" aria-label="ChargeShare home" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:invisible"><Wordmark /></Link>
          <div className="flex items-center gap-2">
            <DemoModeIndicator className="hidden sm:inline-flex" />
            <AboutPreview />
          </div>
        </div>
        <div className="flex justify-end px-5 sm:hidden"><DemoModeIndicator /></div>
        <div className="flex flex-1 items-center justify-center px-5 pb-16 sm:px-8">
          <div className="w-full max-w-sm"><Outlet /></div>
        </div>
      </div>
    </div>
  );
}
