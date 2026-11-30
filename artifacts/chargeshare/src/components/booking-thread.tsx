import { useState, type FormEvent } from 'react';
import { AlertTriangle, Check, Clock3, LoaderCircle, MessageSquareText, ShieldAlert, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DriverBookingActions } from '@/components/driver-booking-actions';
import { Input } from '@/components/ui/input';
import { AiNegotiationCoach } from '@/components/ai-negotiation-coach';
import { findVisibleBookingConflict } from '@/lib/booking-utils';
import { dataService } from '@/services/dataService';
import { isDataServiceError } from '@/services/errors';
import type { Booking, Charger, Offer, Profile } from '@/types/database';

type BusyAction = 'accept' | 'reject' | 'counter' | 'confirm-fixed' | null;

function statusLabel(status: Offer['status']) {
  if (status === 'accepted') return 'Accepted';
  if (status === 'rejected') return 'Declined';
  if (status === 'countered') return 'Countered';
  return 'Awaiting reply';
}

function bookingStatusLabel(status: Booking['status']) {
  if (status === 'confirmed') return 'Confirmed';
  if (status === 'cancelled') return 'Cancelled';
  if (status === 'completed') return 'Completed';
  return 'Pending';
}

function prettyDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Time unavailable'
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function getErrorMessage(reason: unknown) {
  return isDataServiceError(reason)
    ? reason.message
    : 'The action could not be completed. Refresh the booking and try again.';
}

export function BookingThread({
  booking,
  charger,
  offers,
  viewer,
  driverProfile,
  ownerProfile,
  onRefresh,
}: {
  booking: Booking;
  charger: Charger;
  offers: Offer[];
  viewer: Profile;
  driverProfile: Profile | null;
  ownerProfile: Profile | null;
  onRefresh: () => void;
}) {
  const [counterAmount, setCounterAmount] = useState(String(charger.price_per_kwh));
  const [openingAmount, setOpeningAmount] = useState(String(charger.price_per_kwh));
  const [busy, setBusy] = useState<BusyAction>(null);
  const [actionError, setActionError] = useState('');
  const sortedOffers = [...offers].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.counter_number - b.counter_number || a.id.localeCompare(b.id));
  const latestOffer = sortedOffers.at(-1) ?? null;
  const counterCount = sortedOffers.filter((offer) => offer.counter_number > 0).length;
  const isDriver = viewer.id === booking.driver_id;
  const isOwner = viewer.id === charger.owner_id;
  const hasTurn = booking.status === 'pending'
    && latestOffer?.status === 'pending'
    && latestOffer.sender_id !== viewer.id;
  const canStartNegotiation = isDriver && charger.pricing_mode === 'negotiable' && booking.status === 'pending' && sortedOffers.length === 0;
  const canConfirmFixed = isDriver && charger.pricing_mode === 'fixed' && booking.status === 'pending';
  const minimumBlocked = Boolean(
    isOwner
    && latestOffer
    && latestOffer.sender_id !== viewer.id
    && latestOffer.status === 'pending'
    && charger.min_price != null
    && latestOffer.amount < charger.min_price,
  );
  const canAccept = Boolean(hasTurn && latestOffer && !minimumBlocked);
  const canReject = Boolean(hasTurn && latestOffer);
  const canCounter = Boolean(hasTurn && latestOffer && counterCount < 3);
  const driverName = driverProfile?.full_name?.trim() || 'Driver';
  const ownerName = ownerProfile?.full_name?.trim() || 'Owner';

  async function findConflict() {
    const [driverBookings, ownerBookings] = await Promise.all([
      dataService.bookings.listAsDriver(),
      dataService.bookings.listAsOwner(),
    ]);
    const visibleBookings = [...new Map([...driverBookings, ...ownerBookings].map((item) => [item.id, item])).values()];
    return findVisibleBookingConflict(
      visibleBookings,
      charger.id,
      booking.start_time,
      booking.end_time,
      booking.id,
    );
  }

  async function retryFixedConfirmation() {
    setActionError('');
    setBusy('confirm-fixed');
    try {
      if (await findConflict()) {
        setActionError('Another booking visible to your account overlaps this time for this charger.');
        return;
      }
      await dataService.bookings.update(booking.id, {
        status: 'confirmed',
        agreed_price: charger.price_per_kwh,
      });
      onRefresh();
    } catch (reason) {
      setActionError(getErrorMessage(reason));
      onRefresh();
    } finally {
      setBusy(null);
    }
  }

  async function acceptOffer() {
    if (!latestOffer || !canAccept) return;
    setActionError('');
    setBusy('accept');
    try {
      if (await findConflict()) {
        setActionError('Another booking visible to your account overlaps this time for this charger.');
        return;
      }
      await dataService.bookings.update(booking.id, {
        status: 'confirmed',
        agreed_price: latestOffer.amount,
      });
      try {
        await dataService.offers.update(latestOffer.id, { status: 'accepted' });
      } catch (reason) {
        setActionError(`The booking was confirmed, but its offer status could not be updated: ${getErrorMessage(reason)}`);
      }
      onRefresh();
    } catch (reason) {
      setActionError(getErrorMessage(reason));
      onRefresh();
    } finally {
      setBusy(null);
    }
  }

  async function rejectOffer() {
    if (!latestOffer || !canReject) return;
    setActionError('');
    setBusy('reject');
    try {
      await dataService.bookings.update(booking.id, { status: 'cancelled' });
      try {
        await dataService.offers.update(latestOffer.id, { status: 'rejected' });
      } catch (reason) {
        setActionError(`The booking was cancelled, but its offer status could not be updated: ${getErrorMessage(reason)}`);
      }
      onRefresh();
    } catch (reason) {
      setActionError(getErrorMessage(reason));
      onRefresh();
    } finally {
      setBusy(null);
    }
  }

  async function createCounter(event: FormEvent<HTMLFormElement>, opening = false) {
    event.preventDefault();
    const amount = Number(opening ? openingAmount : counterAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setActionError('Enter an offer greater than zero.');
      return;
    }
    if (opening ? !canStartNegotiation : !canCounter) return;

    setActionError('');
    setBusy('counter');
    try {
      const nextNumber = opening ? 0 : counterCount + 1;
      const created = await dataService.offers.create({
        booking_id: booking.id,
        amount,
        counter_number: nextNumber,
      });
      if (!opening && latestOffer) {
        try {
          await dataService.offers.update(latestOffer.id, { status: 'countered' });
        } catch (reason) {
          setActionError(`Your counteroffer was sent, but the previous offer status could not be updated: ${getErrorMessage(reason)}`);
        }
      }
      if (!created) return;
      onRefresh();
    } catch (reason) {
      setActionError(getErrorMessage(reason));
      onRefresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-6" data-testid="booking-thread">
      <section className="rounded-xl border border-[#303535] bg-[#1B1E1E] p-5 sm:p-6" data-testid="booking-summary">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-primary">{isDriver ? 'Your booking' : 'Booking request'}</p>
            <h2 className="mt-2 break-words font-display text-xl font-semibold">{charger.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{charger.location}</p>
          </div>
          <Badge variant="secondary" className={booking.status === 'confirmed' ? 'border border-emerald-400/20 bg-emerald-400/10 text-emerald-300' : booking.status === 'cancelled' ? 'border border-destructive/25 bg-destructive/10 text-destructive' : ''} data-testid="badge-booking-status">
            {bookingStatusLabel(booking.status)}
          </Badge>
        </div>
        <dl className="mt-5 grid gap-4 border-t border-border pt-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-muted-foreground">Driver</dt><dd className="mt-1 font-medium">{driverName}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Owner</dt><dd className="mt-1 font-medium">{ownerName}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Starts</dt><dd className="mt-1">{prettyDate(booking.start_time)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Ends</dt><dd className="mt-1">{prettyDate(booking.end_time)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Charger rate</dt><dd className="mt-1">{charger.pricing_mode === 'negotiable' ? 'Negotiable' : `Fixed · Rs. ${charger.price_per_kwh} / kWh`}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Agreed price</dt><dd className="mt-1 font-mono font-semibold">{booking.agreed_price == null ? 'Not agreed yet' : `Rs. ${booking.agreed_price} / kWh`}</dd></div>
        </dl>
      </section>

      {isDriver && <DriverBookingActions booking={booking} onUpdated={onRefresh} />}

      {charger.pricing_mode === 'negotiable' && (
        <section className="rounded-xl border border-border bg-card p-5 sm:p-6" aria-labelledby="negotiation-title" data-testid="negotiation-section">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><MessageSquareText className="h-4 w-4" /></span>
            <div>
              <h2 id="negotiation-title" className="font-display text-lg font-semibold">Price negotiation</h2>
              <p className="mt-1 text-sm text-muted-foreground">Offers are shown in the order they were sent.</p>
            </div>
          </div>

          <ol className="mt-5 grid gap-3" aria-label="Chronological offers" data-testid="list-offer-timeline">
            {sortedOffers.map((offer) => {
              const sentByDriver = offer.sender_id === booking.driver_id;
              const senderName = sentByDriver ? driverName : ownerName;
              return (
                <li key={offer.id} className="rounded-lg border border-border bg-background/55 p-4" data-testid={`offer-${offer.id}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{sentByDriver ? 'Driver' : 'Owner'} · {senderName}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock3 className="h-3 w-3" />
                        {offer.counter_number === 0 ? 'Opening offer' : `Counteroffer ${offer.counter_number} of 3`}
                        <span aria-hidden="true">·</span>
                        {prettyDate(offer.created_at)}
                      </p>
                    </div>
                    <Badge variant="secondary" className={offer.status === 'accepted' ? 'border border-emerald-400/20 bg-emerald-400/10 text-emerald-300' : offer.status === 'rejected' ? 'border border-destructive/25 bg-destructive/10 text-destructive' : ''}>
                      {statusLabel(offer.status)}
                    </Badge>
                  </div>
                  <p className="mt-3 font-mono text-lg font-semibold">Rs. {offer.amount}<span className="ml-1 text-xs font-normal text-muted-foreground">/ kWh</span></p>
                  {isOwner && latestOffer?.id === offer.id && minimumBlocked && charger.min_price != null && (
                    <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-amber-200" role="status" data-testid="text-below-minimum-offer">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      You can’t accept below your listed minimum of Rs. {charger.min_price} / kWh. Counter or decline this offer.
                    </p>
                  )}
                </li>
              );
            })}
            {sortedOffers.length === 0 && (
              <li className="rounded-lg border border-dashed border-border bg-background/40 p-4 text-sm text-muted-foreground" data-testid="empty-offer-timeline">
                {canStartNegotiation ? 'No opening offer was saved. You can send one now.' : 'No offers have been sent yet.'}
              </li>
            )}
          </ol>

          {actionError && <div role="alert" className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" data-testid="error-booking-action">{actionError}</div>}

          <AiNegotiationCoach
            charger={charger}
            booking={booking}
            offers={sortedOffers}
            viewer={viewer}
            driverProfile={driverProfile}
            ownerProfile={ownerProfile}
          />

          {canStartNegotiation && (
            <form onSubmit={(event) => void createCounter(event, true)} className="mt-4 grid gap-3 rounded-lg border border-border bg-background/50 p-4 sm:grid-cols-[1fr_auto] sm:items-end" data-testid="form-opening-offer-recovery">
              <div className="grid gap-1.5">
                <label htmlFor="recovery-opening-offer" className="text-sm font-medium">Opening offer (Rs. / kWh)</label>
                <Input id="recovery-opening-offer" type="number" min="0.01" step="0.01" value={openingAmount} onChange={(event) => setOpeningAmount(event.target.value)} data-testid="input-recovery-opening-offer" />
              </div>
              <Button type="submit" disabled={busy !== null} data-testid="button-send-opening-offer">
                {busy === 'counter' ? <><LoaderCircle className="animate-spin" />Sending…</> : 'Send opening offer'}
              </Button>
            </form>
          )}

          {hasTurn && latestOffer && (
            <div className="mt-4 grid gap-4 rounded-lg border border-border bg-background/45 p-4" data-testid="booking-response-actions">
              {minimumBlocked && charger.min_price != null && (
                <p className="text-sm text-amber-200" data-testid="text-minimum-price-block">
                  Acceptance is blocked in this UI because Rs. {latestOffer.amount} is below the owner’s Rs. {charger.min_price} / kWh minimum.
                </p>
              )}
              {canCounter && (
                <form onSubmit={(event) => void createCounter(event)} className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end" data-testid="form-counter-offer">
                  <div className="grid gap-1.5">
                    <label htmlFor="counter-offer-amount" className="text-sm font-medium">Counteroffer (Rs. / kWh)</label>
                    <Input id="counter-offer-amount" type="number" min="0.01" step="0.01" value={counterAmount} onChange={(event) => setCounterAmount(event.target.value)} data-testid="input-counter-offer-amount" />
                    <p className="text-xs text-muted-foreground">{3 - counterCount} counteroffer{3 - counterCount === 1 ? '' : 's'} remaining in this thread.</p>
                  </div>
                  <Button type="submit" variant="outline" disabled={busy !== null} data-testid="button-send-counteroffer">
                    {busy === 'counter' ? <><LoaderCircle className="animate-spin" />Sending…</> : 'Send counteroffer'}
                  </Button>
                </form>
              )}
              {!canCounter && counterCount >= 3 && <p className="text-xs text-muted-foreground" data-testid="text-counter-limit">The three-counteroffer limit has been reached. You can accept or decline this offer.</p>}
              <div className="flex flex-col-reverse gap-2 border-t border-border pt-3 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={() => void rejectOffer()} disabled={busy !== null} data-testid="button-reject-offer">
                  {busy === 'reject' ? <><LoaderCircle className="animate-spin" />Declining…</> : <><X />Decline and cancel</>}
                </Button>
                <Button onClick={() => void acceptOffer()} disabled={!canAccept || busy !== null} title={minimumBlocked ? 'Below the owner’s minimum price' : undefined} data-testid="button-accept-offer">
                  {busy === 'accept' ? <><LoaderCircle className="animate-spin" />Accepting…</> : <><Check />Accept offer</>}
                </Button>
              </div>
            </div>
          )}

          {!hasTurn && booking.status === 'pending' && latestOffer && (
            <p className="mt-4 flex items-center gap-2 rounded-lg bg-background/50 p-3 text-sm text-muted-foreground" role="status" data-testid="text-waiting-turn">
              <Clock3 className="h-4 w-4 shrink-0" />
              {latestOffer.sender_id === viewer.id
                ? 'Your offer was sent. The other participant has the next turn.'
                : 'This offer is no longer waiting for a response.'}
            </p>
          )}

          <div className="mt-4 grid gap-2">
            <div className="flex gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] p-3 text-xs leading-relaxed text-amber-100/80" data-testid="notice-ui-guardrails">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <p>Turn order, the three-counteroffer limit, and the owner’s minimum-price check are browser UI guardrails only. Current database rules do not enforce them; direct booking or offer updates can bypass these checks.</p>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground" data-testid="notice-visible-overlaps">
              Time-conflict checks use only bookings this account can see. Other drivers’ bookings are hidden by current access rules, so cross-driver conflicts cannot be guaranteed.
            </p>
          </div>
        </section>
      )}

      {charger.pricing_mode === 'fixed' && booking.status === 'confirmed' && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-4 text-sm text-emerald-200" data-testid="fixed-booking-confirmed">
          <Check className="mt-0.5 h-4 w-4 shrink-0" />
          <p>This booking is confirmed at the fixed listed price of Rs. {booking.agreed_price ?? charger.price_per_kwh} / kWh.</p>
        </div>
      )}

      {canConfirmFixed && (
        <div className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:flex sm:items-center sm:justify-between" data-testid="fixed-booking-retry">
          <p className="text-sm text-muted-foreground">This request is still pending. Confirm it at the fixed listed price of Rs. {charger.price_per_kwh} / kWh.</p>
          <Button onClick={() => void retryFixedConfirmation()} disabled={busy !== null} data-testid="button-retry-fixed-confirmation">
            {busy === 'confirm-fixed' ? <><LoaderCircle className="animate-spin" />Confirming…</> : 'Confirm at listed rate'}
          </Button>
        </div>
      )}

      {booking.status === 'cancelled' && <p className="rounded-lg border border-destructive/20 bg-destructive/[0.05] p-4 text-sm text-muted-foreground" data-testid="text-booking-cancelled">This booking was cancelled. No further offers can be sent in this thread.</p>}
      {booking.status === 'completed' && <p className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground" data-testid="text-booking-completed">This booking is complete. The negotiation thread is read-only.</p>}
    </div>
  );
}
