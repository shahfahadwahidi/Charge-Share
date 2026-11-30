import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, CalendarClock, Handshake, MapPin, MessageSquareText, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/page-header';
import { useAuth } from '@/context/AuthContext';
import { useNegotiationsSubscription } from '@/hooks/use-booking-subscription';
import { dataService } from '@/services/dataService';
import { isDataServiceError } from '@/services/errors';
import type { Booking, Charger, Offer, Profile } from '@/types/database';

type NegotiationRow = {
  booking: Booking;
  charger: Charger | null;
  driver: Profile | null;
  latestOffer: Offer | null;
};

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Time unavailable' : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export default function OwnerNegotiationsPage() {
  const { profile } = useAuth();
  const [requests, setRequests] = useState<NegotiationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setRequests([]);
    setLoading(true);
    setError('');
    dataService.bookings.listAsOwner()
      .then(async (bookings) => {
        const pending = bookings.filter((booking) => booking.status === 'pending');
        const [chargers, offersByBooking, drivers] = await Promise.all([
          Promise.all(pending.map((booking) => dataService.chargers.getById(booking.charger_id))),
          Promise.all(pending.map((booking) => dataService.offers.listForBooking(booking.id))),
          dataService.profiles.listByIds([...new Set(pending.map((booking) => booking.driver_id))]),
        ]);
        const driverById = new Map(drivers.map((driver) => [driver.id, driver]));
        const rows = pending.map((booking, index) => {
          const offers = offersByBooking[index].slice().sort((a, b) => a.created_at.localeCompare(b.created_at) || a.counter_number - b.counter_number);
          return {
            booking,
            charger: chargers[index],
            driver: driverById.get(booking.driver_id) ?? null,
            latestOffer: offers.at(-1) ?? null,
          };
        });
        if (active) setRequests(rows);
      })
      .catch((reason: unknown) => {
        if (active) setError(isDataServiceError(reason) ? reason.message : 'Could not load booking requests. Check your connection and try again.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [profile?.id, reload]);

  const handleRefresh = useCallback(() => setReload((v) => v + 1), []);
  const { isLive } = useNegotiationsSubscription(handleRefresh);

  return (
    <div className="grid gap-7">
      <PageHeader
        eyebrow="Owner · Negotiations"
        title="Booking requests"
        description="Review driver times and respond to each current offer in its booking thread."
        docTitle="Negotiations"
        actions={
          <div className="flex items-center gap-3">
            {isLive && (
              <span className="flex items-center gap-1.5 text-xs text-emerald-400" title="Live updates active" data-testid="indicator-live-negotiations">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                Live
              </span>
            )}
            <Button variant="outline" onClick={handleRefresh} disabled={loading} data-testid="button-refresh-negotiations"><RefreshCw className={loading ? 'animate-spin' : ''} />Refresh</Button>
          </div>
        }
      />
      <div className="flex gap-3 rounded-lg border border-primary/20 bg-primary/[0.06] p-3 text-xs leading-relaxed text-muted-foreground" data-testid="notice-negotiation-guardrails">
        <Handshake className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>Turn order, the three-counteroffer limit, and your minimum-price acceptance check are browser UI guardrails only. Current database rules do not enforce them.</p>
      </div>
      {error && <div role="alert" className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 sm:flex-row sm:items-center sm:justify-between" data-testid="error-owner-negotiations">
        <p className="text-sm text-destructive">{error}</p><Button variant="outline" size="sm" onClick={() => setReload((value) => value + 1)} data-testid="button-retry-negotiations"><RefreshCw />Try again</Button>
      </div>}

      {loading ? (
        <section className="grid gap-4 md:grid-cols-2" aria-label="Loading booking requests">
          {[0, 1].map((index) => <div key={index} className="h-52 animate-pulse rounded-xl border border-border bg-card" data-testid={`skeleton-owner-request-${index}`} />)}
        </section>
      ) : !error && requests.length > 0 ? (
        <section className="grid gap-4 md:grid-cols-2" aria-label="Pending booking requests" data-testid="list-owner-negotiations">
          {requests.map(({ booking, charger, driver, latestOffer }) => (
            <article key={booking.id} className="flex min-h-56 flex-col rounded-xl border border-[#303535] bg-[#1B1E1E] p-5" data-testid={`card-owner-request-${booking.id}`}>
              <div className="flex items-start justify-between gap-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-primary">{charger?.pricing_mode === 'negotiable' ? 'Negotiable request' : 'Pending booking'}</span>
                <Badge variant="secondary" className="border border-amber-300/20 bg-amber-300/10 text-amber-200">Pending</Badge>
              </div>
              <h2 className="mt-4 font-display text-lg font-semibold">{charger?.name ?? 'Charger listing unavailable'}</h2>
              <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{charger?.location ?? 'This charger may have been removed.'}</p>
              <div className="mt-4 grid gap-2 border-t border-border pt-3 text-xs text-muted-foreground sm:grid-cols-2">
                <p><span className="text-foreground/80">Driver:</span> {driver?.full_name?.trim() || 'Driver'}</p>
                <p className="flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5 shrink-0" />{dateLabel(booking.start_time)}</p>
              </div>
              <div className="mt-3 flex items-center gap-2 text-sm">
                <MessageSquareText className="h-4 w-4 text-primary" />
                {latestOffer ? <span>Latest offer: <strong className="font-mono">Rs. {latestOffer.amount} / kWh</strong></span> : <span className="text-muted-foreground">No opening offer yet</span>}
                {charger?.min_price != null && <span className="ml-auto text-xs text-muted-foreground">Minimum Rs. {charger.min_price}</span>}
              </div>
              <Button asChild className="mt-auto w-full" variant="outline">
                <Link to={`/bookings/${booking.id}`} data-testid={`link-owner-request-${booking.id}`}>Open booking thread <ArrowUpRight /></Link>
              </Button>
            </article>
          ))}
        </section>
      ) : !error && (
        <section className="rounded-xl border border-dashed border-border bg-card/60 px-5 py-12 text-center" data-testid="empty-owner-negotiations">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary"><Handshake className="h-5 w-5" /></div>
          <h2 className="mt-4 font-display text-lg font-semibold">No booking requests to review</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">New driver requests on your chargers will appear here. Open one to review the schedule and respond to offers.</p>
        </section>
      )}
    </div>
  );
}
