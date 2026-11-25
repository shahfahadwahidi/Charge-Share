import { Link } from 'react-router-dom';
import { Search, MapPin, Clock, Zap, Handshake, ArrowRight } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AboutPreview } from '@/components/about-preview';

const STEPS = [
  { icon: MapPin, title: 'Find nearby', body: 'Home chargers shared by people on your streets, not just highway stations.' },
  { icon: Handshake, title: 'Agree on terms', body: 'Propose a time window and price. The owner accepts, counters or declines.' },
  { icon: Zap, title: 'Plug in', body: 'Arrive, charge, and leave. Session details land in your history.' },
];

export default function ExplorePage() {
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow="Driver · Explore" title="Charge close to home" description="Explore will surface neighbors' chargers around you. Search and the map aren't built yet — here's the frame they'll live in." docTitle="Explore" actions={<AboutPreview />} />

      <Card className="cs-rise relative overflow-hidden [animation-delay:60ms]">
        <div className="cs-grid absolute inset-0 opacity-70" aria-hidden />
        <div className="relative grid gap-6 p-5 sm:p-8 lg:grid-cols-[1.3fr_1fr] lg:items-center">
          <div>
            <label htmlFor="explore-search" className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Where are you charging?</label>
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input id="explore-search" disabled placeholder="Address or neighborhood" className="h-12 pl-10 text-[15px]" aria-describedby="explore-search-note" data-testid="input-explore-search" />
            </div>
            <p id="explore-search-note" className="mt-2.5 text-[13px] text-muted-foreground">Search isn't available in this preview.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Badge variant="secondary"><Clock />Time window</Badge>
              <Badge variant="secondary"><Zap />Connector</Badge>
              <Badge variant="secondary"><MapPin />Distance</Badge>
            </div>
          </div>
          <div className="relative hidden aspect-[4/3] rounded-lg border border-border bg-background/60 sm:block" aria-hidden>
            <svg viewBox="0 0 200 150" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
              <path d="M0 95 C50 80 70 110 120 90 S180 60 200 70" stroke="hsl(180 4% 20%)" strokeWidth="6" fill="none" />
              <path d="M70 0 L85 150" stroke="hsl(180 4% 18%)" strokeWidth="4" />
              <path d="M150 0 L140 150" stroke="hsl(180 4% 16%)" strokeWidth="3" />
            </svg>
            <span className="absolute left-[38%] top-[56%] flex h-4 w-4 items-center justify-center"><span className="absolute h-4 w-4 rounded-full bg-primary/30 cs-pulse" /><span className="h-2 w-2 rounded-full bg-primary" /></span>
            <span className="absolute bottom-3 left-3 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Map placeholder</span>
          </div>
        </div>
      </Card>

      <section className="cs-rise [animation-delay:120ms]">
        <h2 className="mb-4 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">How sharing works</h2>
        <ol className="grid gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="bg-card p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <Icon className="h-5 w-5 text-primary" strokeWidth={1.75} />
                <span className="font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
              </div>
              <h3 className="mt-6 font-display text-base font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="cs-rise grid gap-4 md:grid-cols-[1fr_1.4fr] [animation-delay:180ms]">
        <Card interactive>
          <CardHeader>
            <CardTitle>Your sessions</CardTitle>
            <CardDescription>Upcoming bookings and past charges live in their own spaces.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm"><Link to="/bookings" data-testid="link-explore-bookings">Bookings</Link></Button>
            <Button asChild variant="outline" size="sm"><Link to="/history" data-testid="link-explore-history">History</Link></Button>
          </CardContent>
        </Card>
        <Card interactive className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-px cs-gradient" aria-hidden />
          <CardHeader>
            <CardTitle>Have a charger at home?</CardTitle>
            <CardDescription>Switch to the Owner view to see where listings, offers and earnings will be managed.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild size="sm"><Link to="/owner/dashboard" data-testid="link-explore-owner">Open owner view <ArrowRight /></Link></Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
