import { useCallback, useEffect, useMemo, useState } from 'react';
import { Wallet } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from 'recharts';
import { ActivityError, ActivityLoadingState, ActivityStatCard } from '@/components/activity-summary';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { loadOwnerChargingActivity } from '@/lib/charging-activity-data';
import {
  buildMonthlyNetEarnings,
  calculateEarningsPeriods,
  flattenTransactions,
  formatActivityDate,
  formatRupees,
  getCompletedTransactions,
} from '@/lib/charging-activity';

function formatAxisRupees(value: number): string {
  const absolute = Math.abs(value);
  if (absolute >= 1_000_000) return `Rs. ${(value / 1_000_000).toFixed(1)}m`;
  if (absolute >= 1_000) return `Rs. ${(value / 1_000).toFixed(1)}k`;
  return `Rs. ${value}`;
}

function EarningsPeriodCard({
  title,
  totals,
  description,
}: {
  title: string;
  totals: { gross: number; commission: number; net: number };
  description: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 pt-0">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">Gross</span>
          <span className="font-medium tabular-nums">{formatRupees(totals.gross)}</span>
        </div>
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">Platform commission</span>
          <span className="font-medium tabular-nums">{formatRupees(totals.commission)}</span>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-border pt-3 text-sm">
          <span className="font-medium">Owner net</span>
          <span className="font-semibold tabular-nums">{formatRupees(totals.net)}</span>
        </div>
      </CardContent>
    </Card>
  );
}

export default function OwnerEarningsPage() {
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

  const report = useMemo(() => {
    if (!activity) return null;
    const transactions = flattenTransactions(activity.activities);
    const completed = getCompletedTransactions(transactions);
    return {
      transactions: transactions.sort(
        (a, b) => new Date(b.transaction.created_at).getTime() - new Date(a.transaction.created_at).getTime(),
      ),
      periods: calculateEarningsPeriods(transactions),
      monthly: buildMonthlyNetEarnings(completed),
    };
  }, [activity]);

  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow="Owner · Earnings"
        title="Earnings"
        description="Review gross session totals, the recorded platform commission, and your net share."
        docTitle="Earnings"
      />

      {isLoading ? (
        <ActivityLoadingState count={3} />
      ) : error ? (
        <ActivityError message={error} onRetry={() => void load()} />
      ) : report ? (
        <>
          <section aria-label="Lifetime earnings totals" className="grid gap-3 sm:grid-cols-3">
            <ActivityStatCard
              label="Gross recorded"
              value={formatRupees(report.periods.lifetime.gross)}
              detail="Completed simulated transactions"
              icon={Wallet}
            />
            <ActivityStatCard
              label="Platform commission"
              value={formatRupees(report.periods.lifetime.commission)}
              detail="Recorded share of gross"
              icon={Wallet}
            />
            <ActivityStatCard
              label="Owner net"
              value={formatRupees(report.periods.lifetime.net)}
              detail="Gross less recorded commission"
              icon={Wallet}
            />
          </section>

          <section aria-label="Weekly and monthly earnings" className="grid gap-3 md:grid-cols-2">
            <EarningsPeriodCard
              title="This week"
              description="Completed transactions since Monday"
              totals={report.periods.week}
            />
            <EarningsPeriodCard
              title="This month"
              description="Completed transactions in the current calendar month"
              totals={report.periods.month}
            />
          </section>

          <Card data-testid="owner-earnings-chart">
            <CardHeader>
              <CardTitle>Monthly net earnings</CardTitle>
              <CardDescription>
                Six calendar months of completed simulated transactions, after commission.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <p id="monthly-earnings-chart-description" className="sr-only">
                Monthly net earnings in rupees. A table of the same monthly values follows the chart for screen-reader users.
              </p>
              <ChartContainer
                config={{ net: { label: 'Net earnings', color: 'hsl(var(--primary))' } }}
                className="h-[280px] w-full aspect-auto"
                role="group"
                aria-label="Monthly net earnings chart"
                aria-describedby="monthly-earnings-chart-description"
              >
                <BarChart data={report.monthly} accessibilityLayer>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} />
                  <YAxis
                    width={78}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatAxisRupees}
                  />
                  <ChartTooltip
                    cursor={false}
                    content={
                      <ChartTooltipContent
                        formatter={(value) => <span>{formatRupees(Number(value))}</span>}
                      />
                    }
                  />
                  <Bar
                    dataKey="net"
                    name="Net earnings"
                    fill="var(--color-net)"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
              <table className="sr-only">
                <caption>Monthly net earnings shown in the chart</caption>
                <thead>
                  <tr><th scope="col">Month</th><th scope="col">Net earnings</th></tr>
                </thead>
                <tbody>
                  {report.monthly.map((month) => (
                    <tr key={month.key}>
                      <th scope="row">{month.label}</th>
                      <td>{formatRupees(month.net)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Transaction history</CardTitle>
              <CardDescription>
                Each row is a simulated payment record; no real payouts or transfers are made.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {report.transactions.length === 0 ? (
                <div
                  className="rounded-lg border border-dashed border-border px-4 py-10 text-center"
                  data-testid="owner-transactions-empty"
                >
                  <p className="font-medium">No transactions yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    A driver’s completed simulated session will create a record here.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <caption className="sr-only">Owner’s simulated charging transactions</caption>
                    <thead>
                      <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="px-3 py-3 font-medium" scope="col">Date</th>
                        <th className="px-3 py-3 font-medium" scope="col">Charger</th>
                        <th className="px-3 py-3 font-medium" scope="col">Type</th>
                        <th className="px-3 py-3 text-right font-medium" scope="col">Gross</th>
                        <th className="px-3 py-3 text-right font-medium" scope="col">Commission</th>
                        <th className="px-3 py-3 text-right font-medium" scope="col">Net</th>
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
                          <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                            {formatRupees(transaction.amount)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                            {formatRupees(transaction.commission)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right font-medium tabular-nums">
                            {formatRupees(transaction.amount - transaction.commission)}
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
