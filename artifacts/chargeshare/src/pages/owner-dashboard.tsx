import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, BatteryCharging, CircleDollarSign, PlugZap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ActivityError, ActivityLoadingState, ActivityStatCard } from '@/components/activity-summary';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { loadOwnerChargingActivity } from '@/lib/charging-activity-data';
import {
  calculateOwnerActivitySummary,
  formatEnergy,
  formatRupees,
} from '@/lib/charging-activity';

export default function OwnerDashboardPage() {
  const [activity, setActivity] = useState<Awaited<ReturnType<typeof loadOwnerChargingActivity>> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setActivity(await loadOwnerChargingActivity());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    if (!activity) return null;
    return calculateOwnerActivitySummary(activity.chargers, activity.activities);
  }, [activity]);

  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow="Owner · Overview"
        title="Your charger, shared"
        description="See what your chargers have supplied and what completed simulated sessions earned."
        docTitle="Owner dashboard"
        actions={
          <>
            <Button asChild size="sm" variant="outline">
              <Link to="/owner/chargers">Manage chargers</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/owner/earnings">View earnings</Link>
            </Button>
          </>
        }
      />

      {isLoading ? (
        <ActivityLoadingState />
      ) : error ? (
        <ActivityError message={error} onRetry={() => void load()} />
      ) : stats ? (
        <>
          <section aria-label="Owner activity summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <ActivityStatCard
              label="Total earnings"
              value={formatRupees(stats.net)}
              detail={`${formatRupees(stats.gross)} gross · ${formatRupees(stats.commission)} commission`}
              icon={CircleDollarSign}
            />
            <ActivityStatCard
              label="Active chargers"
              value={String(stats.activeChargers)}
              detail="Listings marked available"
              icon={PlugZap}
            />
            <ActivityStatCard
              label="Completed bookings"
              value={String(stats.completedBookings)}
              detail={`${stats.completedTransactions} completed simulated transactions`}
              icon={Activity}
            />
            <ActivityStatCard
              label="Energy supplied"
              value={formatEnergy(stats.energySupplied)}
              detail="From completed charging sessions"
              icon={BatteryCharging}
            />
          </section>

          {stats.completedTransactions === 0 ? (
            <Card data-testid="owner-dashboard-empty-activity">
              <CardHeader>
                <CardTitle>No completed charging activity yet</CardTitle>
                <CardDescription>
                  Once a driver completes a session, its energy, simulated transaction, and net earnings will appear here.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <Button asChild size="sm" variant="outline">
                  <Link to="/owner/earnings">See earnings details</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card data-testid="owner-dashboard-activity-summary">
              <CardHeader>
                <CardTitle>Completed session totals</CardTitle>
                <CardDescription>
                  Net earnings are after the recorded platform commission. All payments shown in ChargeShare are simulated.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-x-8 gap-y-3 pt-0 text-sm">
                <p><span className="text-muted-foreground">Gross recorded:</span> <strong className="tabular-nums">{formatRupees(stats.gross)}</strong></p>
                <p><span className="text-muted-foreground">Commission:</span> <strong className="tabular-nums">{formatRupees(stats.commission)}</strong></p>
                <p><span className="text-muted-foreground">Owner net:</span> <strong className="tabular-nums">{formatRupees(stats.net)}</strong></p>
              </CardContent>
            </Card>
          )}
        </>
      ) : null}
    </div>
  );
}
