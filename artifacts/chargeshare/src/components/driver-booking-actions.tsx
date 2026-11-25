import { useEffect, useState } from 'react';
import { AlertTriangle, LoaderCircle, PlugZap, RefreshCw, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { cancelBookingBeforeSession } from '@/lib/charging-session';
import { dataService } from '@/services/dataService';
import { isDataServiceError } from '@/services/errors';
import type { Booking, ChargingSession } from '@/types/database';

export function DriverBookingActions({
  booking,
  onUpdated,
}: {
  booking: Booking;
  onUpdated: () => void;
}) {
  const { profile } = useAuth();
  const [sessions, setSessions] = useState<ChargingSession[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [reload, setReload] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let active = true;
    setSessions(null);
    setLoading(true);
    setLoadError('');
    dataService.chargingSessions.listForBooking(booking.id)
      .then((rows) => { if (active) setSessions(rows); })
      .catch((reason: unknown) => {
        if (active) {
          setLoadError(isDataServiceError(reason) ? reason.message : 'Could not check the charging-session status. Refresh and try again.');
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [booking.id, profile?.id, reload]);

  if (!profile || profile.id !== booking.driver_id) return null;

  const latestSession = sessions?.find((session) => session.status === 'active') ?? sessions?.at(-1);
  const hasSession = (sessions?.length ?? 0) > 0;
  const canCancel = !loading
    && !loadError
    && !hasSession
    && (booking.status === 'pending' || booking.status === 'confirmed');
  const canOpenSession = booking.status === 'confirmed'
    || (booking.status === 'completed' && latestSession?.status === 'completed');

  async function handleCancel() {
    if (!profile) return;
    setActionError('');
    setCancelling(true);
    try {
      await cancelBookingBeforeSession(dataService, booking.id, profile.id);
      setDialogOpen(false);
      onUpdated();
    } catch (reason) {
      setActionError(isDataServiceError(reason) ? reason.message : 'Could not cancel this booking. Refresh and try again.');
      setReload((value) => value + 1);
    } finally {
      setCancelling(false);
    }
  }

  if (loading && !sessions) return (
    <div role="status" className="flex items-center gap-2 text-xs text-muted-foreground" data-testid={`status-session-check-${booking.id}`}>
      <LoaderCircle className="h-3.5 w-3.5 animate-spin" />Checking session status…
    </div>
  );

  return (
    <div className="grid gap-2" data-testid={`driver-booking-actions-${booking.id}`}>
      {loadError && (
        <div role="alert" className="grid gap-2 text-xs text-destructive" data-testid={`error-session-check-${booking.id}`}>
          <p>{loadError}</p>
          <Button size="sm" variant="outline" onClick={() => setReload((value) => value + 1)} data-testid={`button-retry-session-check-${booking.id}`}>
            <RefreshCw />Check again
          </Button>
        </div>
      )}
      {actionError && <p role="alert" className="text-xs text-destructive" data-testid={`error-cancel-booking-${booking.id}`}>{actionError}</p>}
      {!loadError && canOpenSession && (
        <Button asChild size="sm" className="w-full sm:w-auto" data-testid={`link-session-${booking.id}`}>
          <Link to={`/bookings/${booking.id}/session`}>
            <PlugZap />
            {latestSession?.status === 'active'
              ? 'Resume simulated session'
              : latestSession?.status === 'completed'
                ? booking.status === 'completed' ? 'View charging receipt' : 'Finish receipt'
                : 'Start simulated session'}
          </Link>
        </Button>
      )}
      {canCancel && (
        <AlertDialog
          open={dialogOpen}
          onOpenChange={(open) => {
            if (!cancelling) {
              setDialogOpen(open);
              if (open) setActionError('');
            }
          }}
        >
          <Button size="sm" variant="outline" className="w-full sm:w-auto" onClick={() => setDialogOpen(true)} data-testid={`button-open-cancel-booking-${booking.id}`}>
            <X />Cancel booking
          </Button>
          <AlertDialogContent data-testid={`dialog-cancel-booking-${booking.id}`}>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
              <AlertDialogDescription>
                This will cancel the {booking.status} booking. The app checks that no session has started; current database rules do not enforce this restriction.
              </AlertDialogDescription>
            </AlertDialogHeader>
            {actionError && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{actionError}</p>}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={cancelling} data-testid={`button-keep-booking-${booking.id}`}>Keep booking</AlertDialogCancel>
              <AlertDialogAction
                disabled={cancelling}
                onClick={(event) => { event.preventDefault(); void handleCancel(); }}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                data-testid={`button-confirm-cancel-booking-${booking.id}`}
              >
                {cancelling ? <><LoaderCircle className="animate-spin" />Cancelling…</> : <><AlertTriangle />Cancel booking</>}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      {hasSession && booking.status === 'confirmed' && (
        <p className="text-xs text-muted-foreground" data-testid={`text-cannot-cancel-session-${booking.id}`}>A charging session has started, so this booking can no longer be cancelled.</p>
      )}
    </div>
  );
}
