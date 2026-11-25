import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, Check, Clock3, MapPin, PlugZap, RefreshCw, ShieldCheck, Zap } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { BookingRequestForm } from '@/components/booking-request-form';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/AuthContext';
import { dataService } from '@/services/dataService';
import { isDataServiceError } from '@/services/errors';
import type { Charger, Profile } from '@/types/database';

export default function ChargerDetailPage() {
  const { id } = useParams();
  const { profile } = useAuth();
  const [charger, setCharger] = useState<Charger | null>(null);
  const [owner, setOwner] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    if (!id) {
      setCharger(null);
      setLoading(false);
      return;
    }
    dataService.chargers.getById(id).then(async (result) => {
      if (!active) return;
      setCharger(result);
      if (result) {
        const profile = await dataService.profiles.getById(result.owner_id);
        if (active) setOwner(profile);
      } else {
        setOwner(null);
      }
    })
      .catch((reason: unknown) => { if (active) setError(isDataServiceError(reason) ? reason.message : 'This charger could not be loaded. Check your connection and try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, reload]);

  if (loading) return <div className="grid gap-6" aria-label="Loading charger details" data-testid="loading-charger">
    <div className="h-4 w-24 animate-pulse rounded bg-muted" /><div className="h-10 w-2/3 animate-pulse rounded bg-muted" /><div className="h-64 animate-pulse rounded-xl border border-border bg-card" />
  </div>;

  if (error) return <div className="grid gap-5" data-testid="error-charger">
    <PageHeader eyebrow="Charger details" title="We couldn’t open this listing" description={error} docTitle="Charger unavailable" />
    <div className="flex gap-2"><Button asChild variant="outline"><Link to="/explore" data-testid="link-charger-back-error"><ArrowLeft />Back to explore</Link></Button><Button variant="outline" onClick={() => setReload((value) => value + 1)} data-testid="button-retry-charger"><RefreshCw />Retry</Button></div>
  </div>;

  if (!charger) return <div className="grid gap-5" data-testid="not-found-charger">
    <PageHeader eyebrow="Charger details" title="This charger isn’t available" description="The listing may have been removed or is not accessible from this account." docTitle="Charger not found" />
    <Button asChild variant="outline" className="w-fit"><Link to="/explore" data-testid="link-charger-back-not-found"><ArrowLeft />Back to explore</Link></Button>
  </div>;

  const specs = [
    { label: 'Charging power', value: `${charger.power_kw} kW`, icon: Zap, test: 'power' },
    { label: 'Connector type', value: charger.connector_type, icon: PlugZap, test: 'connector' },
    { label: 'Pricing', value: charger.pricing_mode === 'negotiable' ? 'Negotiable' : 'Fixed price', icon: CalendarClock, test: 'pricing-mode' },
    { label: 'Availability', value: charger.availability ? 'Available now' : 'Currently unavailable', icon: Clock3, test: 'availability' },
  ];

  return <div className="grid gap-7">
    <Button asChild variant="ghost" className="-ml-3 w-fit" size="sm"><Link to="/explore" data-testid="link-charger-back"><ArrowLeft />Back to explore</Link></Button>
    <PageHeader eyebrow="Neighborhood charger" title={charger.name} description={charger.location} docTitle={charger.name} />
    <div className="grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
      <section className="overflow-hidden rounded-xl border border-[#303535] bg-[#1B1E1E]" data-testid={`charger-detail-${charger.id}`}>
        <div className="relative flex min-h-40 items-end overflow-hidden border-b border-white/10 bg-[radial-gradient(ellipse_at_70%_0%,rgba(46,219,166,0.14),transparent_55%)] p-5 sm:min-h-48 sm:p-7">
          <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:linear-gradient(rgba(255,255,255,.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.035)_1px,transparent_1px)] [background-size:28px_28px]" />
          <div className="relative flex w-full items-end justify-between gap-4">
            <div><p className="font-mono text-[10px] uppercase tracking-[0.15em] text-primary">Shared from a home</p><h2 className="mt-3 max-w-lg font-display text-2xl font-semibold leading-tight sm:text-3xl">{charger.name}</h2></div>
            <div className="hidden h-14 w-14 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary sm:flex"><PlugZap className="h-7 w-7" /></div>
          </div>
        </div>
        <div className="grid grid-cols-1 divide-y divide-white/10 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          {specs.map(({ label, value, icon: Icon, test }) => <div key={test} className="flex items-center gap-3 p-4 sm:p-5" data-testid={`spec-${test}`}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.05] text-primary"><Icon className="h-4 w-4" /></span>
            <span><span className="block text-xs text-muted-foreground">{label}</span><span className="mt-1 block text-sm font-medium" data-testid={`text-${test}`}>{value}</span></span>
          </div>)}
        </div>
        <div className="border-t border-white/10 p-5 sm:p-6">
          <h3 className="font-display text-base font-semibold">Listing information</h3>
          <dl className="mt-4 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-muted-foreground">Address / area</dt><dd className="mt-1 flex items-start gap-2" data-testid="text-charger-location"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{charger.location}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Listed</dt><dd className="mt-1" data-testid="text-charger-created">{new Date(charger.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Coordinates</dt><dd className="mt-1 font-mono text-xs" data-testid="text-charger-coordinates">{charger.latitude.toFixed(5)}, {charger.longitude.toFixed(5)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Minimum offer</dt><dd className="mt-1" data-testid="text-charger-min-price">{charger.min_price == null ? 'Not specified' : `Rs. ${charger.min_price} / kWh`}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Listing reference</dt><dd className="mt-1 break-all font-mono text-xs" data-testid="text-charger-id">{charger.id}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Shared by</dt><dd className="mt-1" data-testid="text-charger-owner-name">{owner?.full_name?.trim() || 'Local charger owner'}</dd></div>
          </dl>
        </div>
      </section>
      <aside className="h-fit rounded-xl border border-border bg-card p-5 sm:p-6">
        <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">Rate per energy</p>
        <p className="mt-3 font-display text-3xl font-semibold" data-testid="text-charger-price"><span className="text-base font-medium text-muted-foreground">Rs.</span> {charger.price_per_kwh}<span className="ml-1 text-sm font-normal text-muted-foreground">/ kWh</span></p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge variant="secondary" className={charger.pricing_mode === 'negotiable' ? 'border border-primary/20 bg-primary/10 text-primary' : ''}>{charger.pricing_mode === 'negotiable' ? 'Negotiable' : 'Fixed price'}</Badge>
          <Badge variant="secondary" className={charger.availability ? 'border border-emerald-400/20 bg-emerald-400/10 text-emerald-300' : ''}>{charger.availability ? <><Check />Available</> : 'Unavailable'}</Badge>
        </div>
        <div className="my-5 border-t border-border" />
        <div className="flex gap-3 text-sm leading-relaxed text-muted-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><p>Shared by a local owner. Coordinate arrival details before you travel.</p></div>
        {charger.owner_id === profile?.id ? (
          <div className="mt-6 rounded-lg border border-border bg-background/60 p-3 text-center text-sm text-muted-foreground" data-testid="text-own-charger">
            This is your charger. You can’t book your own listing.
          </div>
        ) : !charger.availability ? (
          <Button disabled className="mt-6 w-full" size="lg" data-testid="button-book-offer">Currently unavailable</Button>
        ) : profile ? (
          <BookingRequestForm charger={charger} currentUserId={profile.id} />
        ) : null}
      </aside>
    </div>
  </div>;
}
