import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, List, Map as MapIcon, MapPin, Search, SlidersHorizontal, Zap, PlugZap, RefreshCw, Handshake } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ExploreMap } from '@/components/explore-map';
import { dataService } from '@/services/dataService';
import { isDataServiceError } from '@/services/errors';
import type { Charger, PricingMode } from '@/types/database';
import { cn } from '@/lib/utils';

type PricingFilter = 'all' | PricingMode;
type ConnectorFilter = 'all' | 'Type 2' | 'CCS2' | 'CHAdeMO';
type MobileExploreView = 'list' | 'map';

function ChargerSkeleton({ index }: { index: number }) {
  return <div className="min-h-52 animate-pulse rounded-xl border border-[#303535] bg-[#1B1E1E] p-5" aria-hidden="true" data-testid={`skeleton-charger-${index}`}>
    <div className="h-3 w-24 rounded bg-white/10" /><div className="mt-5 h-5 w-3/5 rounded bg-white/10" />
    <div className="mt-3 h-3 w-4/5 rounded bg-white/10" /><div className="mt-8 h-px bg-white/10" />
    <div className="mt-4 flex gap-2"><div className="h-6 w-20 rounded-full bg-white/10" /><div className="h-6 w-24 rounded-full bg-white/10" /></div>
  </div>;
}

function ChargerCard({ charger }: { charger: Charger }) {
  return <Link to={`/chargers/${charger.id}`} className="group relative flex min-h-56 flex-col rounded-xl border border-[#303535] bg-[#1B1E1E] p-5 transition-[border-color,transform,background-color] duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-[#202424] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid={`card-charger-${charger.id}`}>
    <div className="flex items-start justify-between gap-3">
      <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-primary">Home charger</span>
      <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
    </div>
    <h2 className="mt-4 font-display text-[19px] font-semibold leading-tight" data-testid={`text-charger-name-${charger.id}`}>{charger.name}</h2>
    <p className="mt-2 flex items-start gap-2 text-sm leading-relaxed text-muted-foreground" data-testid={`text-charger-location-${charger.id}`}><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary/80" />{charger.location}</p>
    <div className="mt-auto pt-5">
      <div className="mb-4 flex items-center gap-4 border-t border-white/10 pt-4 text-sm">
        <span className="flex items-center gap-1.5 text-foreground"><Zap className="h-4 w-4 text-primary" />{charger.power_kw} kW</span>
        <span className="flex items-center gap-1.5 text-muted-foreground"><PlugZap className="h-4 w-4" />{charger.connector_type}</span>
        <span className="ml-auto font-mono text-[15px] font-semibold text-foreground">Rs. {charger.price_per_kwh}<span className="text-xs font-normal text-muted-foreground">/kWh</span></span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary" className={charger.pricing_mode === 'negotiable' ? 'border border-primary/20 bg-primary/10 text-primary' : 'border border-white/10 bg-white/[0.04] text-foreground/80'}>{charger.pricing_mode === 'negotiable' ? <Handshake /> : null}{charger.pricing_mode === 'negotiable' ? 'Negotiable' : 'Fixed price'}</Badge>
        <Badge variant="secondary" className={charger.availability ? 'border border-emerald-400/20 bg-emerald-400/10 text-emerald-300' : 'border border-white/10 bg-white/[0.04] text-muted-foreground'}>{charger.availability ? 'Available now' : 'Unavailable'}</Badge>
      </div>
    </div>
  </Link>;
}

export default function ExplorePage() {
  const [chargers, setChargers] = useState<Charger[]>([]);
  const [search, setSearch] = useState('');
  const [pricing, setPricing] = useState<PricingFilter>('all');
  const [connector, setConnector] = useState<ConnectorFilter>('all');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [mobileView, setMobileView] = useState<MobileExploreView>('list');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    dataService.chargers.list({
      ...(connector !== 'all' ? { connectorType: connector } : {}),
      ...(pricing !== 'all' ? { pricingMode: pricing } : {}),
      ...(availableOnly ? { availableOnly: true } : {}),
    }).then((result) => { if (active) setChargers(result); })
      .catch((reason: unknown) => { if (active) setError(isDataServiceError(reason) ? reason.message : 'Chargers could not be loaded. Check your connection and retry.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [connector, pricing, availableOnly, reload]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    if (!needle) return chargers;
    return chargers.filter((charger) => `${charger.name} ${charger.location}`.toLocaleLowerCase().includes(needle));
  }, [chargers, search]);

  function switchMobileView(view: MobileExploreView) {
    setMobileView(view);
    requestAnimationFrame(() => {
      document.getElementById(view === 'map' ? 'explore-map-section' : 'explore-list-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  return <div className="grid gap-7">
    <PageHeader eyebrow="Driver · Explore" title="A charge around the corner." description="Home chargers shared by people nearby. Compare the details, then choose the one that fits your route." docTitle="Explore chargers" />
    <section aria-label="Search and filter chargers" className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <label htmlFor="explore-search" className="mb-2 block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Search neighborhood or charger</label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input id="explore-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Try Hayatabad, Gulberg, or a charger name" className="h-11 pl-10" data-testid="input-explore-search" />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
        <label className="grid gap-1.5 text-xs text-muted-foreground">Pricing mode
          <select value={pricing} onChange={(event) => setPricing(event.target.value as PricingFilter)} className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring" data-testid="select-pricing-mode">
            <option value="all">All pricing</option><option value="negotiable">Negotiable</option><option value="fixed">Fixed</option>
          </select>
        </label>
        <label className="grid gap-1.5 text-xs text-muted-foreground">Connector type
          <select value={connector} onChange={(event) => setConnector(event.target.value as ConnectorFilter)} className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring" data-testid="select-connector-type">
            <option value="all">All connectors</option><option value="Type 2">Type 2</option><option value="CCS2">CCS2</option><option value="CHAdeMO">CHAdeMO</option>
          </select>
        </label>
        <label className="flex h-10 cursor-pointer items-center gap-2.5 rounded-md border border-border px-3 text-sm text-foreground hover:bg-foreground/[0.03]">
          <input type="checkbox" checked={availableOnly} onChange={(event) => setAvailableOnly(event.target.checked)} className="h-4 w-4 accent-[hsl(var(--primary))]" data-testid="checkbox-available-only" />
          Available only
        </label>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><SlidersHorizontal className="h-3.5 w-3.5" />Filters update live</span>
        <span data-testid="text-charger-count">{loading ? 'Finding chargers…' : `${filtered.length} ${filtered.length === 1 ? 'charger' : 'chargers'}`}</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 md:hidden" role="group" aria-label="Explore display">
        <Button
          type="button"
          size="sm"
          variant={mobileView === 'list' ? 'secondary' : 'ghost'}
          aria-pressed={mobileView === 'list'}
          onClick={() => switchMobileView('list')}
          data-testid="button-explore-list-view"
        >
          <List /> List View
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mobileView === 'map' ? 'secondary' : 'ghost'}
          aria-pressed={mobileView === 'map'}
          onClick={() => switchMobileView('map')}
          data-testid="button-explore-map-view"
        >
          <MapIcon /> Map View
        </Button>
      </div>
    </section>

    {error && <div role="alert" className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 sm:flex-row sm:items-center sm:justify-between" data-testid="text-explore-error">
      <p className="text-sm text-destructive">{error}</p><Button variant="outline" size="sm" onClick={() => setReload((value) => value + 1)} data-testid="button-retry-chargers"><RefreshCw />Try again</Button>
    </div>}
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section
        id="explore-list-section"
        className={cn('grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-1', mobileView === 'map' ? 'hidden md:grid' : 'grid')}
        aria-label="Available neighborhood chargers"
        data-testid="grid-chargers"
      >
        {loading
          ? [0, 1, 2, 3, 4, 5].map((index) => <ChargerSkeleton key={index} index={index} />)
          : !error && filtered.length > 0
            ? filtered.map((charger) => <ChargerCard key={charger.id} charger={charger} />)
            : !error && <div className="col-span-full rounded-xl border border-dashed border-border bg-card/60 px-5 py-12 text-center" data-testid="empty-chargers">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary"><Search className="h-5 w-5" /></div>
              <h2 className="mt-4 font-display text-lg font-semibold">{search ? 'No chargers match that search' : 'No chargers match these filters'}</h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">{search ? 'Try a nearby neighborhood or clear your search to see the full local network.' : 'Adjust the connector or pricing filters to see more neighborhood options.'}</p>
              {search && <Button variant="outline" size="sm" className="mt-5" onClick={() => setSearch('')} data-testid="button-clear-search">Clear search</Button>}
            </div>}
      </section>
      <div
        id="explore-map-section"
        className={cn('scroll-mt-20', mobileView === 'list' ? 'hidden md:block' : 'block')}
        data-testid="explore-map-section"
      >
        <ExploreMap
          chargers={error ? [] : filtered}
          loading={loading}
          error={Boolean(error)}
          className="h-[min(68vh,760px)] min-h-[460px] lg:sticky lg:top-5 lg:h-[calc(100vh-8rem)]"
        />
      </div>
    </div>
    <p className="text-xs text-muted-foreground">Listings are shared by local charger owners. Confirm access details with the owner before setting out.</p>
  </div>;
}
