import { useEffect, useState } from 'react';
import { ArrowLeft, BatteryCharging, Check, CircleDollarSign, Clock3, LoaderCircle, PlugZap, RotateCcw, ShieldCheck, Zap } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/page-header';
import { useAuth } from '@/context/AuthContext';
import {
  elapsedSecondsSince,
  finishSimulatedSession,
  formatDuration,
  durationMinutesFromSeconds,
  roundMoney,
  PLATFORM_COMMISSION_RATE,
} from '@/lib/charging-session';
import { dataService } from '@/services/dataService';
import { isDataServiceError } from '@/services/errors';
import type { Booking, Charger, ChargingSession, Transaction } from '@/types/database';

type BusyAction = 'start' | 'energy' | 'finish' | null;

function currency(value: number) {
  return `Rs. ${value.toFixed(2)}`;
}

function getActionError(reason: unknown) {
  return isDataServiceError(reason)
    ? reason.message
    : reason instanceof Error
      ? reason.message
      : 'The charging session could not be saved. Refresh this page and try again.';
}

function SessionSkeleton() {
  return (
    <div className="grid gap-6" aria-label="Loading charging session" data-testid="loading-charging-session">
      <div className="h-4 w-24 animate-pulse rounded bg-muted" />
      <div className="h-10 w-3/4 animate-pulse rounded bg-muted" />
      <div className="h-80 animate-pulse rounded-xl border border-border bg-card" />
    </div>
  );
}

export default function ChargingSessionPage() {
  const { id } = useParams();
  const { profile } = useAuth();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [charger, setCharger] = useState<Charger | null>(null);
  const [session, setSession] = useState<ChargingSession | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [loadedViewerId, setLoadedViewerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState<BusyAction>(null);
  const [reload, setReload] = useState(0);
  const [clockNow, setClockNow] = useState(Date.now());
  const isInitialLoading = loading && (loadedId !== id || loadedViewerId !== profile?.id);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    if (!id || !profile) {
      setLoadError('This session link is incomplete or your account has signed out.');
      setLoading(false);
      return;
    }

    (async () => {
      const bookingResult = await dataService.bookings.getById(id);
      if (!bookingResult) throw new Error('This booking is not available to the signed-in account.');
      if (bookingResult.driver_id !== profile.id) {
        throw new Error('Only the driver of this booking can open its simulated charging session.');
      }
      const chargerResult = await dataService.chargers.getById(bookingResult.charger_id);
      if (!chargerResult) throw new Error('The charger for this booking is no longer available.');
      const [sessionRows, transactionRows] = await Promise.all([
        dataService.chargingSessions.listForBooking(id),
        dataService.transactions.listForBooking(id),
      ]);
      if (!active) return;
      if (sessionRows.length > 1) {
        throw new Error('More than one charging session exists for this booking. No session was selected.');
      }
      setBooking(bookingResult);
      setCharger(chargerResult);
      setSession(sessionRows[0] ?? null);
      setTransactions(transactionRows);
      setLoadedId(id);
      setLoadedViewerId(profile.id);
    })()
      .catch((reason: unknown) => {
        if (active) {
          setLoadError(getActionError(reason));
          setBooking(null);
          setCharger(null);
          setSession(null);
          setTransactions([]);
          setLoadedId(null);
          setLoadedViewerId(null);
        }
      })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [id, profile?.id, reload]);

  useEffect(() => {
    if (!session || session.status !== 'active') return;
    const tick = () => setClockNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [session?.id, session?.status, session?.created_at]);

  useEffect(() => {
    if (
      booking?.status === 'completed'
      && session?.status === 'completed'
      && transactions.some((transaction) => transaction.payment_status === 'completed')
    ) {
      setActionError('');
    }
  }, [booking?.status, session?.status, transactions]);

  if (isInitialLoading) return <SessionSkeleton />;

  if (!booking || !charger) {
    return (
      <div className="grid gap-5" data-testid="error-charging-session">
        <PageHeader eyebrow="Charging · Session" title="We couldn’t open this session" description={loadError || 'This booking is not available to your account.'} docTitle="Session unavailable" />
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link to="/bookings" data-testid="link-session-back-error"><ArrowLeft />Back to bookings</Link></Button>
          {loadError && <Button variant="outline" onClick={() => setReload((value) => value + 1)} disabled={loading} data-testid="button-retry-session-load"><RotateCcw />Try again</Button>}
        </div>
      </div>
    );
  }

  const backToBooking = `/bookings/${booking.id}`;
  const rate = booking.agreed_price;
  const elapsedSeconds = session
    ? session.status === 'active'
      ? elapsedSecondsSince(session.created_at, clockNow)
      : session.duration_minutes * 60
    : 0;
  const receiptTransaction = transactions.find((transaction) => transaction.payment_status === 'completed') ?? null;
  const receiptReady = booking.status === 'completed'
    && session?.status === 'completed'
    && receiptTransaction != null;
  const progressPercent = session
    ? Math.min(100, Math.max(0, (session.energy_kwh / 50) * 100))
    : 0;

  async function startSession() {
    if (!booking || booking.status !== 'confirmed' || profile?.id !== booking.driver_id) return;
    setActionError('');
    setBusy('start');
    try {
      const existing = await dataService.chargingSessions.listForBooking(booking.id);
      if (existing.length > 1) throw new Error('More than one charging session already exists for this booking.');
      const created = existing[0] ?? await dataService.chargingSessions.create({
        booking_id: booking.id,
        energy_kwh: 0,
        duration_minutes: 0,
        total_cost: 0,
        status: 'active',
      });
      setSession(created);
      setClockNow(Date.now());
    } catch (reason) {
      setActionError(getActionError(reason));
      setReload((value) => value + 1);
    } finally {
      setBusy(null);
    }
  }

  async function addDemoEnergy() {
    if (!booking || !session || session.status !== 'active' || rate == null) return;
    setActionError('');
    setBusy('energy');
    const nextEnergy = Math.round((session.energy_kwh + 5) * 1000) / 1000;
    const nextCost = roundMoney(nextEnergy * rate);
    try {
      const updated = await dataService.chargingSessions.update(session.id, {
        energy_kwh: nextEnergy,
        duration_minutes: durationMinutesFromSeconds(elapsedSecondsSince(session.created_at)),
        total_cost: nextCost,
      });
      setSession(updated);
      setClockNow(Date.now());
    } catch (reason) {
      setActionError(getActionError(reason));
      setReload((value) => value + 1);
    } finally {
      setBusy(null);
    }
  }

  async function endSession() {
    if (!booking || !session || !profile) return;
    setActionError('');
    setBusy('finish');
    try {
      const result = await finishSimulatedSession(
        dataService,
        booking,
        session,
        profile.id,
        durationMinutesFromSeconds(elapsedSecondsSince(session.created_at)),
      );
      setSession(result.session);
      setBooking(result.booking);
      setTransactions((existing) => [
        ...existing.filter((transaction) => transaction.id !== result.transaction.id),
        result.transaction,
      ]);
    } catch (reason) {
      setActionError(getActionError(reason));
      // Reload what actually persisted so the next retry resumes at the failed step.
      setReload((value) => value + 1);
    } finally {
      setBusy(null);
    }
  }

  if (booking.status === 'pending' || booking.status === 'cancelled') {
    return (
      <div className="grid gap-5" data-testid="blocked-charging-session">
        <PageHeader eyebrow="Charging · Session" title="A confirmed booking is required" description="Only the driver of a confirmed booking can start a simulated charging session." docTitle="Session unavailable" />
        <Button asChild variant="outline" className="w-fit"><Link to={backToBooking} data-testid="link-session-back-booking"><ArrowLeft />Back to booking</Link></Button>
      </div>
    );
  }

  if (rate == null) {
    return (
      <div className="grid gap-5" role="alert" data-testid="error-session-rate">
        <PageHeader eyebrow="Charging · Session" title="This booking has no agreed rate" description="Return to the booking thread and agree on a price before starting a session." docTitle="Rate required" />
        <Button asChild variant="outline" className="w-fit"><Link to={backToBooking} data-testid="link-session-agree-rate"><ArrowLeft />Back to booking</Link></Button>
      </div>
    );
  }

  const sessionNeedsFinalization = session?.status === 'completed' && booking.status === 'confirmed';
  const sessionRunning = session?.status === 'active' && booking.status === 'confirmed';
  const sessionDataUnavailable = booking.status === 'completed' && !receiptReady;
  const existingTransactionsInvalid = transactions.length > 1;

  return (
    <div className="grid gap-6" data-testid="charging-session-page">
      <Button asChild variant="ghost" size="sm" className="-ml-3 w-fit">
        <Link to={backToBooking} data-testid="link-session-back-booking"><ArrowLeft />Back to booking</Link>
      </Button>
      <PageHeader
        eyebrow="ChargeShare · Simulated session"
        title="Simulated Charging Session — Demo Hardware & Payments"
        description={`${charger.name} · ${charger.location}`}
        docTitle={`Simulated charging · ${charger.name}`}
        actions={<Badge variant="secondary" className="border border-amber-400/20 bg-amber-400/10 text-amber-200" data-testid="badge-simulated">Demo only</Badge>}
      />

      {loadError && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" data-testid="error-session-refresh">{loadError}</p>}
      {actionError && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive" data-testid="error-session-action">
        <p>{actionError}</p>
        {sessionNeedsFinalization && <p className="mt-1 text-xs">The session is saved as complete. Retry to resume the receipt steps without creating a duplicate transaction.</p>}
        {session?.status === 'completed' && booking.status === 'confirmed' && receiptTransaction && <p className="mt-1 text-xs">The session and transaction are saved. Retry to finish marking the booking complete.</p>}
        <Button variant="outline" size="sm" className="mt-3" onClick={() => setReload((value) => value + 1)} disabled={loading} data-testid="button-refresh-session">
          <RotateCcw />Refresh saved session
        </Button>
      </div>}

      {booking.status === 'completed' && receiptReady ? (
        <section className="grid gap-6 rounded-2xl border border-emerald-400/20 bg-[#1B1E1E] p-5 sm:p-8" data-testid="charging-receipt">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-emerald-300">Session complete</p>
              <h2 className="mt-2 font-display text-2xl font-semibold">Charging receipt</h2>
              <p className="mt-1 text-sm text-muted-foreground">{charger.name} · {charger.location}</p>
            </div>
            <span className="flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-xs text-emerald-200">
              <Check className="h-4 w-4" />Simulated payment recorded
            </span>
          </div>
          <dl className="grid gap-4 rounded-xl border border-border bg-background/40 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div><dt className="text-xs text-muted-foreground">Duration</dt><dd className="mt-1 font-mono text-lg font-semibold" data-testid="receipt-duration">{formatDuration(session!.duration_minutes * 60)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Energy</dt><dd className="mt-1 font-mono text-lg font-semibold" data-testid="receipt-energy">{session!.energy_kwh.toFixed(2)} kWh</dd></div>
            <div><dt className="text-xs text-muted-foreground">Agreed rate</dt><dd className="mt-1 font-mono text-lg font-semibold" data-testid="receipt-rate">{currency(rate)} / kWh</dd></div>
            <div><dt className="text-xs text-muted-foreground">Total</dt><dd className="mt-1 font-mono text-lg font-semibold text-emerald-300" data-testid="receipt-total">{currency(receiptTransaction!.amount)}</dd></div>
          </dl>
          <div className="flex flex-col gap-3 rounded-lg border border-border p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
            <span className="text-muted-foreground">Demo payment · no real money was moved</span>
            <span className="font-mono text-xs text-muted-foreground" data-testid="receipt-commission">10% platform commission · {currency(receiptTransaction!.commission)}</span>
          </div>
          <Button asChild variant="outline" className="w-fit"><Link to="/bookings" data-testid="link-receipt-bookings"><ArrowLeft />Back to bookings</Link></Button>
        </section>
      ) : sessionDataUnavailable || existingTransactionsInvalid ? (
        <section role="alert" className="grid gap-4 rounded-xl border border-destructive/30 bg-destructive/[0.06] p-5" data-testid="error-session-receipt">
          <h2 className="font-display text-lg font-semibold">The saved receipt is incomplete</h2>
          <p className="text-sm text-muted-foreground">
            {existingTransactionsInvalid
              ? 'More than one transaction exists for this booking. No additional payment was created.'
              : 'The booking is complete, but its completed session and transaction could not both be found.'}
          </p>
          <Button asChild variant="outline" className="w-fit"><Link to={backToBooking} data-testid="link-session-receipt-error-back">Back to booking</Link></Button>
        </section>
      ) : booking.status === 'confirmed' && !session ? (
        <section className="grid gap-5 rounded-2xl border border-border bg-[#1B1E1E] p-5 sm:p-7" data-testid="session-ready">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><PlugZap className="h-5 w-5" /></span>
            <div>
              <h2 className="font-display text-xl font-semibold">Ready to charge</h2>
              <p className="mt-1 text-sm text-muted-foreground">Your booking is confirmed. Start the demo session when you arrive at the charger.</p>
            </div>
          </div>
          <div className="grid gap-4 rounded-xl border border-border bg-background/40 p-4 sm:grid-cols-2">
            <div><p className="text-xs text-muted-foreground">Locked agreed rate</p><p className="mt-1 font-mono text-lg font-semibold">{currency(rate)} / kWh</p></div>
            <div><p className="text-xs text-muted-foreground">Charger power</p><p className="mt-1 font-mono text-lg font-semibold">{charger.power_kw} kW</p></div>
          </div>
          <Button onClick={() => void startSession()} disabled={busy !== null} className="w-full sm:w-fit" data-testid="button-start-session">
            {busy === 'start' ? <><LoaderCircle className="animate-spin" />Starting session…</> : <><BatteryCharging />Start simulated session</>}
          </Button>
          {actionError && <p role="alert" className="text-sm text-destructive" data-testid="error-session-start">{actionError}</p>}
        </section>
      ) : sessionRunning && session ? (
        <section className="grid gap-6 rounded-2xl border border-border bg-[#1B1E1E] p-5 sm:p-7" data-testid="active-charging-session">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-primary">Session in progress</p>
              <h2 className="mt-2 font-display text-xl font-semibold">{charger.name}</h2>
            </div>
            <Badge variant="secondary" className="border border-emerald-400/20 bg-emerald-400/10 text-emerald-300" data-testid="badge-session-active">Active · simulated</Badge>
          </div>

          <div className="grid gap-8 rounded-xl border border-border bg-background/35 p-5 sm:grid-cols-[minmax(180px,0.8fr)_1.2fr] sm:items-center sm:p-7">
            <div className="mx-auto grid w-full max-w-[220px] place-items-center" role="progressbar" aria-label="Simulated energy progress toward 50 kWh" aria-valuemin={0} aria-valuemax={50} aria-valuenow={Math.min(session.energy_kwh, 50)} data-testid="ring-energy-progress">
              <svg viewBox="0 0 120 120" className="col-start-1 row-start-1 w-full -rotate-90">
                <circle cx="60" cy="60" r="49" fill="none" stroke="currentColor" strokeWidth="7" className="text-border" />
                <circle
                  cx="60"
                  cy="60"
                  r="49"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 49}
                  strokeDashoffset={2 * Math.PI * 49 * (1 - progressPercent / 100)}
                  className="animate-pulse text-primary transition-[stroke-dashoffset] duration-700 ease-out"
                  data-testid="ring-energy-value"
                />
              </svg>
              <div className="col-start-1 row-start-1 text-center">
                <p className="font-mono text-3xl font-semibold" data-testid="text-energy-value">{session.energy_kwh.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">kWh · demo target 50</p>
              </div>
            </div>

            <div className="grid gap-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border bg-card/70 p-4">
                  <p className="flex items-center gap-2 text-xs text-muted-foreground"><Clock3 className="h-3.5 w-3.5 text-primary" />Elapsed time</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums" data-testid="text-elapsed-time">{formatDuration(elapsedSeconds)}</p>
                </div>
                <div className="rounded-lg border border-border bg-card/70 p-4">
                  <p className="flex items-center gap-2 text-xs text-muted-foreground"><CircleDollarSign className="h-3.5 w-3.5 text-primary" />Live cost</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums" data-testid="text-session-cost">{currency(session.total_cost)}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary/[0.05] p-4">
                <div>
                  <p className="text-xs text-muted-foreground">Locked agreed rate</p>
                  <p className="mt-1 font-mono text-lg font-semibold" data-testid="text-locked-rate">{currency(rate)} / kWh</p>
                </div>
                <span className="flex items-center gap-2 text-xs text-primary"><ShieldCheck className="h-4 w-4" />Fixed for this booking</span>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:flex sm:items-center sm:justify-between">
            <div>
              <h3 className="font-semibold">Demo Speed</h3>
              <p className="mt-1 text-xs text-muted-foreground">Each tap simulates another 5 kWh and saves the updated total.</p>
            </div>
            <Button variant="outline" onClick={() => void addDemoEnergy()} disabled={busy !== null} data-testid="button-add-demo-energy">
              {busy === 'energy' ? <><LoaderCircle className="animate-spin" />Saving energy…</> : <><Zap />Add 5 kWh</>}
            </Button>
          </div>
          {actionError && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" data-testid="error-session-energy">{actionError}</p>}
          <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-lg text-xs leading-relaxed text-muted-foreground">This is a simulation. It does not connect to charger hardware or move real money.</p>
            <Button onClick={() => void endSession()} disabled={busy !== null} className="w-full sm:w-auto" data-testid="button-end-session">
              {busy === 'finish' ? <><LoaderCircle className="animate-spin" />Saving receipt…</> : <><Check />End session and save receipt</>}
            </Button>
          </div>
        </section>
      ) : sessionNeedsFinalization && session ? (
        <section className="grid gap-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] p-5" data-testid="session-finalization-retry">
          <div>
            <h2 className="font-display text-lg font-semibold">Finish saving your receipt</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The session is already complete at {session.energy_kwh.toFixed(2)} kWh. Retry to record its simulated payment and complete the booking; saved steps will not be duplicated.
            </p>
          </div>
          {transactions.length === 1 && receiptTransaction && <p className="text-xs text-muted-foreground">Payment saved: {currency(receiptTransaction.amount)}. Only the booking status remains.</p>}
          <Button onClick={() => void endSession()} disabled={busy !== null} className="w-fit" data-testid="button-retry-finalize-session">
            {busy === 'finish' ? <><LoaderCircle className="animate-spin" />Finishing…</> : <><RotateCcw />Retry receipt completion</>}
          </Button>
        </section>
      ) : (
        <section className="grid gap-4 rounded-xl border border-destructive/30 bg-destructive/[0.05] p-5" role="alert" data-testid="error-session-state">
          <h2 className="font-display text-lg font-semibold">This session needs attention</h2>
          <p className="text-sm text-muted-foreground">The saved booking and session statuses do not match a safe start or receipt state. No new payment was attempted.</p>
          <Button asChild variant="outline" className="w-fit"><Link to={backToBooking} data-testid="link-session-state-error-back">Back to booking</Link></Button>
        </section>
      )}

      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground" data-testid="notice-demo-payments">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        Demo Hardware & Payments: energy, cost, and commission are simulated values. No real charging or payment processing occurs.
      </p>
    </div>
  );
}
