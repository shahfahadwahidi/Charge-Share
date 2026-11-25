import { useEffect, useState } from 'react';
import { ArrowUpRight, CalendarClock, Clock3, MapPin, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DriverBookingActions } from '@/components/driver-booking-actions';
import { PageHeader } from '@/components/page-header';
import { useAuth } from '@/context/AuthContext';
import { dataService } from '@/services/dataService';
import { isDataServiceError } from '@/services/errors';
import type { Booking, Charger } from '@/types/database';

type BookingListItem = { booking: Booking; charger: Charger | null };

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Time unavailable' : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function statusClass(status: Booking['status']) {
  if (status === 'confirmed') return 'border border-emerald-400/20 bg-emerald-400/10 text-emerald-300';
  if (status === 'cancelled') return 'border border-destructive/25 bg-destructive/10 text-destructive';
  return '';
}

export default function BookingsPage() {
  const { profile } = useAuth();
  const [items, setItems] = useState<BookingListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setItems([]);
    setLoading(true);
    setError('');
    dataService.bookings.listAsDriver()
      .then(async (bookings) => {
        const rows = await Promise.all(bookings.map(async (booking) => ({
          booking,
          charger: await dataService.chargers.getById(booking.charger_id),
        })));
        if (active) setItems(rows);
      })
      .catch((reason: unknown) => {
        if (active) setError(isDataServiceError(reason) ? reason.message : 'Could not load your bookings. Check your connection and try again.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [profile?.id, reload]);

  return (
    <div className="grid gap-7">
      <PageHeader
        eyebrow="Driver · Bookings"
        title="Your bookings"
        description="Review pending requests, confirmed charging times, and past booking threads."
        docTitle="Bookings"
        actions={<Button variant="outline" onClick={() => setReload((value) => value + 1)} disabled={loading} data-testid="button-refresh-bookings"><RefreshCw className={loading ? 'animate-spin' : ''} />Refresh</Button>}
      />
      {error && <div role="alert" className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 sm:flex-row sm:items-center sm:justify-between" data-testid="error-bookings">
        <p className="text-sm text-destructive">{error}</p><Button variant="outline" size="sm" onClick={() => setReload((value) => value + 1)} data-testid="button-retry-bookings"><RefreshCw />Try again</Button>
      </div>}

      {loading ? (
        <section className="grid gap-4 md:grid-cols-2" aria-label="Loading bookings">
          {[0, 1, 2].map((index) => <div key={index} className="h-52 animate-pulse rounded-xl border border-border bg-card" data-testid={`skeleton-booking-${index}`} />)}
        </section>
      ) : !error && items.length > 0 ? (
        <section className="grid gap-4 md:grid-cols-2" aria-label="Your booking requests" data-testid="list-driver-bookings">
          {items.map(({ booking, charger }) => (
            <article
              key={booking.id}
              className="grid gap-4 rounded-xl border border-[#303535] bg-[#1B1E1E] p-5"
              data-testid={`card-driver-booking-${booking.id}`}
            >
              <Link
                to={`/bookings/${booking.id}`}
                className="group block rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-testid={`link-booking-${booking.id}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-primary">Booking request</span>
                  <Badge variant="secondary" className={statusClass(booking.status)}>{booking.status}</Badge>
                </div>
                <h2 className="mt-4 font-display text-lg font-semibold group-hover:text-primary">{charger?.name ?? 'Charger listing unavailable'}</h2>
                <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{charger?.location ?? 'This charger may have been removed.'}</p>
                <div className="mt-4 grid gap-2 border-t border-border pt-3 text-xs text-muted-foreground sm:grid-cols-2">
                  <p className="flex items-start gap-2"><CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>Starts {dateLabel(booking.start_time)}</span></p>
                  <p className="flex items-start gap-2"><Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>Ends {dateLabel(booking.end_time)}</span></p>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <span className="font-mono text-sm font-semibold text-foreground">{booking.agreed_price == null ? 'Price not agreed' : `Rs. ${booking.agreed_price} / kWh`}</span>
                  <span className="flex items-center gap-1 text-xs font-medium text-primary">Open thread <ArrowUpRight className="h-3.5 w-3.5" /></span>
                </div>
              </Link>
              <DriverBookingActions booking={booking} onUpdated={() => setReload((value) => value + 1)} />
            </article>
          ))}
        </section>
      ) : !error && (
        <section className="rounded-xl border border-dashed border-border bg-card/60 px-5 py-12 text-center" data-testid="empty-bookings">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary"><CalendarClock className="h-5 w-5" /></div>
          <h2 className="mt-4 font-display text-lg font-semibold">No bookings yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">Choose a charger and time from Explore. Pending requests and confirmed bookings will appear here.</p>
          <Button asChild variant="outline" size="sm" className="mt-5"><Link to="/explore" data-testid="link-empty-explore">Go to Explore</Link></Button>
        </section>
      )}
    </div>
  );
}
