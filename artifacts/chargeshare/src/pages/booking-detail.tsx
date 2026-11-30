import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { BookingThread } from '@/components/booking-thread';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/page-header';
import { useAuth } from '@/context/AuthContext';
import { useBookingSubscription } from '@/hooks/use-booking-subscription';
import { dataService } from '@/services/dataService';
import { isDataServiceError } from '@/services/errors';
import type { Booking, Charger, Offer, Profile } from '@/types/database';

export default function BookingDetailPage() {
  const { id } = useParams();
  const { profile } = useAuth();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [charger, setCharger] = useState<Charger | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [driverProfile, setDriverProfile] = useState<Profile | null>(null);
  const [ownerProfile, setOwnerProfile] = useState<Profile | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const isInitialLoading = loading && loadedId !== id;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    if (!id) {
      setError('This booking link is incomplete.');
      setLoading(false);
      return;
    }
    (async () => {
      const result = await dataService.bookings.getById(id);
      if (!result) {
        throw new Error('This booking is not available to the signed-in account.');
      }
      const chargerResult = await dataService.chargers.getById(result.charger_id);
      if (!chargerResult) throw new Error('The charger for this booking is no longer available.');
      if (profile && profile.id !== result.driver_id && profile.id !== chargerResult.owner_id) {
        throw new Error('This booking is not available to the signed-in account.');
      }
      const [offerRows, driver, owner] = await Promise.all([
        dataService.offers.listForBooking(id),
        dataService.profiles.getById(result.driver_id),
        dataService.profiles.getById(chargerResult.owner_id),
      ]);
      if (!active) return;
      setBooking(result);
      setCharger(chargerResult);
      setOffers(offerRows);
      setDriverProfile(driver);
      setOwnerProfile(owner);
      setLoadedId(id);
    })()
      .catch((reason: unknown) => {
        if (active) {
          setError(isDataServiceError(reason) ? reason.message : reason instanceof Error ? reason.message : 'Could not load this booking. Check your connection and try again.');
          setBooking(null);
          setCharger(null);
          setOffers([]);
          setDriverProfile(null);
          setOwnerProfile(null);
          setLoadedId(null);
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, profile?.id, reload]);

  const handleRefresh = useCallback(() => setReload((v) => v + 1), []);
  const { isLive } = useBookingSubscription(id, handleRefresh);

  if (isInitialLoading) return (
    <div className="grid gap-6" aria-label="Loading booking" data-testid="loading-booking">
      <div className="h-4 w-24 animate-pulse rounded bg-muted" />
      <div className="h-10 w-2/3 animate-pulse rounded bg-muted" />
      <div className="h-48 animate-pulse rounded-xl border border-border bg-card" />
      <div className="h-64 animate-pulse rounded-xl border border-border bg-card" />
    </div>
  );

  if (!booking || !charger) return (
    <div className="grid gap-5" data-testid="error-booking-detail">
      <PageHeader eyebrow="Booking details" title="We couldn’t open this booking" description={error || 'The booking may have been removed or is not visible to this account.'} docTitle="Booking unavailable" />
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline"><Link to="/bookings" data-testid="link-bookings-back-error"><ArrowLeft />Back to bookings</Link></Button>
        <Button variant="outline" onClick={() => setReload((value) => value + 1)} data-testid="button-retry-booking"><RefreshCw />Retry</Button>
      </div>
    </div>
  );

  const backPath = profile?.id === charger.owner_id && profile.id !== booking.driver_id ? '/owner/negotiations' : '/bookings';

  return (
    <div className="grid gap-6">
      <Button asChild variant="ghost" className="-ml-3 w-fit" size="sm">
        <Link to={backPath} data-testid="link-booking-back"><ArrowLeft />{backPath === '/bookings' ? 'Back to bookings' : 'Back to negotiations'}</Link>
      </Button>
      <PageHeader
        eyebrow="Booking · Details"
        title="Booking conversation"
        description="Review the time request and respond to offers in this thread."
        docTitle={`Booking · ${charger.name}`}
        actions={
          <div className="flex items-center gap-3">
            {isLive && (
              <span className="flex items-center gap-1.5 text-xs text-emerald-400" title="Live updates active" data-testid="indicator-live">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                Live
              </span>
            )}
            {loading && <span role="status" className="text-xs text-muted-foreground" data-testid="status-booking-refresh">Refreshing…</span>}
          </div>
        }
      />
      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" data-testid="error-booking-refresh">{error}</p>}
      <BookingThread
        booking={booking}
        charger={charger}
        offers={offers}
        viewer={profile!}
        driverProfile={driverProfile}
        ownerProfile={ownerProfile}
        onRefresh={handleRefresh}
      />
    </div>
  );
}
