import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, BatteryCharging, ReceiptText, Wallet } from 'lucide-react';
import { ActivityError, ActivityLoadingState, ActivityStatCard } from '@/components/activity-summary';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { loadDriverChargingActivity } from '@/lib/charging-activity-data';
import {
  calculateDriverActivitySummary,
  flattenSessions,
  flattenTransactions,
  formatActivityDate,
  formatEnergy,
  formatRupees,
  formatSessionDuration,
} from '@/lib/charging-activity';

export default function HistoryPage() {
  const [activities, setActivities] = useState<Awaited<ReturnType<typeof loadDriverChargingActivity>> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setActivities(await loadDriverChargingActivity());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const report = useMemo(() => {
    if (!activities) return null;
    const summary = calculateDriverActivitySummary(activities);
    const sessions = flattenSessions(activities).sort(
      (a, b) => new Date(b.session.created_at).getTime() - new Date(a.session.created_at).getTime(),
    );
    const transactions = flattenTransactions(activities).sort(
      (a, b) => new Date(b.transaction.created_at).getTime() - new Date(a.transaction.created_at).getTime(),
    );
    return {
      sessions,
      transactions,
      summary,
    };
  }, [activities]);

  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow="Driver · History"
        title="Charging history"
        description="Review energy delivered, completed simulated charges, and the transaction record for each booking."
        docTitle="History"
      />

      {isLoading ? (
        <ActivityLoadingState />
      ) : error ? (
        <ActivityError message={error} onRetry={() => void load()} />
      ) : report ? (
        <>
          <section aria-label="Driver charging history totals" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <ActivityStatCard
              label="Spent"
              value={formatRupees(report.summary.spent)}
              detail="Completed simulated transactions"
              icon={Wallet}
            />
            <ActivityStatCard
              label="Energy delivered"
              value={formatEnergy(report.summary.energyDelivered)}
              detail="From completed sessions"
              icon={BatteryCharging}
            />
            <ActivityStatCard
              label="Completed sessions"
              value={String(report.summary.completedSessions)}
              detail={`${report.sessions.length} total session records`}
              icon={Activity}
            />
            <ActivityStatCard
              label="Transactions"
              value={String(report.summary.transactions)}
              detail="All are simulated records"
              icon={ReceiptText}
            />
          </section>

          <Card>
            <CardHeader>
              <CardTitle>Charging sessions</CardTitle>
              <CardDescription>
                Energy, duration, and status are taken from the saved session record.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {report.sessions.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border px-4 py-10 text-center" data-testid="driver-sessions-empty">
                  <p className="font-medium">No charging sessions yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Completed and active sessions will appear here after you use a confirmed booking.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <caption className="sr-only">Driver’s charging session history</caption>
                    <thead>
                      <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="px-3 py-3 font-medium" scope="col">Started</th>
                        <th className="px-3 py-3 font-medium" scope="col">Charger</th>
                        <th className="px-3 py-3 text-right font-medium" scope="col">Energy</th>
                        <th className="px-3 py-3 text-right font-medium" scope="col">Duration</th>
                        <th className="px-3 py-3 text-right font-medium" scope="col">Session total</th>
                        <th className="px-3 py-3 font-medium" scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.sessions.map(({ booking, charger, session }) => (
                        <tr key={session.id} className="border-b border-border/60 last:border-0">
                          <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">
                            {formatActivityDate(session.created_at)}
                          </td>
                          <td className="max-w-56 truncate px-3 py-3 font-medium">
                            {charger?.name ?? 'Charger unavailable'}
                            <span className="block text-xs font-normal text-muted-foreground">
                              Booking {booking.id.slice(0, 8)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                            {formatEnergy(session.energy_kwh)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                            {formatSessionDuration(session.duration_minutes)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                            {formatRupees(session.total_cost)}
                          </td>
                          <td className="px-3 py-3">
                            <Badge variant={session.status === 'completed' ? 'default' : 'outline'}>
                              {session.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Transaction history</CardTitle>
              <CardDescription>
                These are simulated payment records. No real payment was taken or transferred.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {report.transactions.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border px-4 py-10 text-center" data-testid="driver-transactions-empty">
                  <p className="font-medium">No transactions yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    A completed simulated session will add its transaction here.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <caption className="sr-only">Driver’s simulated payment transactions</caption>
                    <thead>
                      <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="px-3 py-3 font-medium" scope="col">Date</th>
                        <th className="px-3 py-3 font-medium" scope="col">Charger</th>
                        <th className="px-3 py-3 font-medium" scope="col">Type</th>
                        <th className="px-3 py-3 text-right font-medium" scope="col">Amount</th>
                        <th className="px-3 py-3 font-medium" scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.transactions.map(({ booking, charger, transaction }) => (
                        <tr key={transaction.id} className="border-b border-border/60 last:border-0">
                          <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">
                            {formatActivityDate(transaction.created_at)}
                          </td>
                          <td className="max-w-48 truncate px-3 py-3 font-medium">
                            {charger?.name ?? 'Charger unavailable'}
                            <span className="block text-xs font-normal text-muted-foreground">
                              Booking {booking.id.slice(0, 8)}
                            </span>
                          </td>
                          <td className="px-3 py-3"><Badge variant="outline">Simulated</Badge></td>
                          <td className="whitespace-nowrap px-3 py-3 text-right font-medium tabular-nums">
                            {formatRupees(transaction.amount)}
                          </td>
                          <td className="px-3 py-3 capitalize">{transaction.payment_status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
