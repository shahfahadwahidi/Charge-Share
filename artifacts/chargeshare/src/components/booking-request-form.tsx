import { useState, type FormEvent, type ReactNode } from 'react';
import { CalendarClock, LoaderCircle, ShieldAlert } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { defaultBookingWindow } from '@/lib/booking-utils';
import { dataService } from '@/services/dataService';
import { isDataServiceError } from '@/services/errors';
import { findVisibleBookingConflict } from '@/lib/booking-utils';
import type { Charger } from '@/types/database';

type RateChoice = 'listed' | 'opening-offer';

function Warning({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-2.5 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] p-3 text-xs leading-relaxed text-amber-100/80">
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
      <p>{children}</p>
    </div>
  );
}

export function BookingRequestForm({
  charger,
  currentUserId,
}: {
  charger: Charger;
  currentUserId: string;
}) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [windowFields, setWindowFields] = useState(defaultBookingWindow);
  const [rateChoice, setRateChoice] = useState<RateChoice>('listed');
  const [openingOffer, setOpeningOffer] = useState(String(charger.price_per_kwh));
  const [error, setError] = useState('');
  const [savedBookingId, setSavedBookingId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const negotiable = charger.pricing_mode === 'negotiable';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSavedBookingId('');

    if (currentUserId === charger.owner_id) {
      setError('You cannot book your own charger.');
      return;
    }
    const start = new Date(windowFields.start);
    const end = new Date(windowFields.end);
    if (!windowFields.start || !windowFields.end || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
      setError('Choose a valid start and end date and time.');
      return;
    }
    if (end <= start) {
      setError('The end date and time must be later than the start.');
      return;
    }
    const amount = rateChoice === 'listed' ? charger.price_per_kwh : Number(openingOffer);
    if (negotiable && (!Number.isFinite(amount) || amount <= 0)) {
      setError('Enter an opening offer greater than zero.');
      return;
    }

    const startIso = start.toISOString();
    const endIso = end.toISOString();
    setSubmitting(true);
    try {
      const [driverBookings, ownerBookings] = await Promise.all([
        dataService.bookings.listAsDriver(),
        dataService.bookings.listAsOwner(),
      ]);
      const visibleBookings = [...new Map([...driverBookings, ...ownerBookings].map((booking) => [booking.id, booking])).values()];
      if (findVisibleBookingConflict(visibleBookings, charger.id, startIso, endIso)) {
        setError('One of the bookings visible to your account already overlaps this time for this charger.');
        return;
      }

      const booking = await dataService.bookings.create({
        charger_id: charger.id,
        start_time: startIso,
        end_time: endIso,
        agreed_price: negotiable ? null : charger.price_per_kwh,
      });
      setSavedBookingId(booking.id);

      if (negotiable) {
        try {
          await dataService.offers.create({
            booking_id: booking.id,
            amount,
            counter_number: 0,
          });
        } catch (offerError) {
          try {
            await dataService.bookings.update(booking.id, { status: 'cancelled' });
            setError(isDataServiceError(offerError)
              ? `The offer could not be saved, so the booking request was cancelled: ${offerError.message}`
              : 'The offer could not be saved, so the booking request was cancelled. Please try again.');
          } catch {
            setError('The booking was saved, but its opening offer failed and the request could not be cancelled. Open the saved request to review it.');
          }
          return;
        }
      } else {
        try {
          const confirmed = await dataService.bookings.update(booking.id, {
            status: 'confirmed',
            agreed_price: charger.price_per_kwh,
          });
          navigate(`/bookings/${confirmed.id}`);
          return;
        } catch (confirmError) {
          setError(isDataServiceError(confirmError)
            ? `Your booking is saved as pending, but could not be confirmed at the listed rate: ${confirmError.message}`
            : 'Your booking is saved as pending, but could not be confirmed at the listed rate.');
          return;
        }
      }

      navigate(`/bookings/${booking.id}`);
    } catch (reason) {
      setError(isDataServiceError(reason) ? reason.message : 'Could not create the booking. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button className="mt-6 w-full" size="lg" onClick={() => { setError(''); setSavedBookingId(''); setOpen(true); }} data-testid="button-book-offer">
        <CalendarClock />{negotiable ? 'Book / make an offer' : 'Book at listed rate'}
      </Button>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        {negotiable ? 'Your request stays pending until the owner responds.' : 'This creates a confirmed booking at the listed rate.'}
      </p>

      <Dialog open={open} onOpenChange={(nextOpen) => { if (!submitting) setOpen(nextOpen); }}>
        <DialogContent className="max-h-[92dvh] max-w-xl gap-5 overflow-y-auto border-border bg-card p-5 sm:p-6" data-testid="dialog-booking-request">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">Choose a charging time</DialogTitle>
            <DialogDescription>{charger.name} · {charger.location}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="grid gap-4" noValidate data-testid="form-booking-request">
            {error && (
              <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" data-testid="error-booking-request">
                <p>{error}</p>
                {savedBookingId && <Button asChild variant="link" size="sm" className="mt-1 h-auto p-0 text-destructive" data-testid="link-saved-booking"><Link to={`/bookings/${savedBookingId}`}>Open saved request</Link></Button>}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <label htmlFor="booking-start" className="text-sm font-medium">Start date and time</label>
                <Input id="booking-start" type="datetime-local" value={windowFields.start} onChange={(event) => setWindowFields((current) => ({ ...current, start: event.target.value }))} aria-label="Start date and time" data-testid="input-booking-start" />
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="booking-end" className="text-sm font-medium">End date and time</label>
                <Input id="booking-end" type="datetime-local" value={windowFields.end} onChange={(event) => setWindowFields((current) => ({ ...current, end: event.target.value }))} aria-label="End date and time" data-testid="input-booking-end" />
              </div>
            </div>

            {negotiable ? (
              <fieldset className="grid gap-2">
                <legend className="text-sm font-medium">Opening price</legend>
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-background/50 p-3 text-sm">
                  <input type="radio" name="booking-rate-choice" value="listed" checked={rateChoice === 'listed'} onChange={() => setRateChoice('listed')} className="mt-1 accent-primary" data-testid="radio-offer-listed-price" />
                  <span><span className="font-medium">Offer the listed rate</span><span className="mt-0.5 block text-xs text-muted-foreground">Rs. {charger.price_per_kwh} / kWh</span></span>
                </label>
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-background/50 p-3 text-sm">
                  <input type="radio" name="booking-rate-choice" value="opening-offer" checked={rateChoice === 'opening-offer'} onChange={() => setRateChoice('opening-offer')} className="mt-1 accent-primary" data-testid="radio-offer-custom-price" />
                  <span className="flex-1"><span className="font-medium">Make an opening offer</span></span>
                </label>
                {rateChoice === 'opening-offer' && (
                  <div className="ml-7 grid gap-1.5">
                    <label htmlFor="booking-offer-amount" className="text-xs text-muted-foreground">Your offer (Rs. / kWh)</label>
                    <Input id="booking-offer-amount" type="number" inputMode="decimal" min="0.01" step="0.01" value={openingOffer} onChange={(event) => setOpeningOffer(event.target.value)} data-testid="input-opening-offer-amount" />
                  </div>
                )}
              </fieldset>
            ) : (
              <div className="rounded-lg border border-border bg-background/50 p-3 text-sm">
                <span className="text-muted-foreground">Fixed listed rate:</span>
                <span className="ml-2 font-mono font-semibold">Rs. {charger.price_per_kwh} / kWh</span>
              </div>
            )}

            <Warning>
              Overlap checks only use bookings visible to your account. Other drivers’ bookings may be hidden, so this cannot guarantee the charger is conflict-free.
            </Warning>
            <DialogFooter className="gap-2 sm:gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={submitting} data-testid="button-cancel-booking">Cancel</Button>
              <Button type="submit" disabled={submitting || !charger.availability} data-testid="button-submit-booking">
                {submitting ? <><LoaderCircle className="animate-spin" />Sending…</> : negotiable ? 'Send booking request' : 'Confirm booking'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
