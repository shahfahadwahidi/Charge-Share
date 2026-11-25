import type { Booking, Charger, ChargingSession, Transaction } from '@/types/database';

export interface BookingActivity {
  booking: Booking;
  charger: Charger | null;
  sessions: ChargingSession[];
  transactions: Transaction[];
}

export interface TransactionActivity {
  booking: Booking;
  charger: Charger | null;
  transaction: Transaction;
}

export interface SessionActivity {
  booking: Booking;
  charger: Charger | null;
  session: ChargingSession;
}

export interface MoneyTotals {
  gross: number;
  commission: number;
  net: number;
}

export interface EarningsPeriods {
  lifetime: MoneyTotals;
  week: MoneyTotals;
  month: MoneyTotals;
}

export interface OwnerActivitySummary extends MoneyTotals {
  activeChargers: number;
  completedBookings: number;
  energySupplied: number;
  completedTransactions: number;
}

export interface DriverActivitySummary {
  spent: number;
  energyDelivered: number;
  completedSessions: number;
  transactions: number;
}

export interface MonthlyEarnings {
  key: string;
  label: string;
  net: number;
}

export function flattenTransactions(activities: BookingActivity[]): TransactionActivity[] {
  return activities.flatMap((activity) =>
    activity.transactions.map((transaction) => ({
      booking: activity.booking,
      charger: activity.charger,
      transaction,
    })),
  );
}

export function flattenSessions(activities: BookingActivity[]): SessionActivity[] {
  return activities.flatMap((activity) =>
    activity.sessions.map((session) => ({
      booking: activity.booking,
      charger: activity.charger,
      session,
    })),
  );
}

function sumTransactions(transactions: TransactionActivity[]): MoneyTotals {
  const gross = transactions.reduce((total, item) => total + Number(item.transaction.amount || 0), 0);
  const commission = transactions.reduce((total, item) => total + Number(item.transaction.commission || 0), 0);
  return { gross, commission, net: gross - commission };
}

export function getCompletedTransactions(
  transactions: TransactionActivity[],
): TransactionActivity[] {
  return transactions.filter((item) => item.transaction.payment_status === 'completed');
}

function getLocalStartOfWeek(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysSinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysSinceMonday);
  return start;
}

export function calculateEarningsPeriods(
  transactions: TransactionActivity[],
  now = new Date(),
): EarningsPeriods {
  const completed = getCompletedTransactions(transactions);
  const weekStart = getLocalStartOfWeek(now);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const dateInRange = (item: TransactionActivity, start: Date) => {
    const createdAt = new Date(item.transaction.created_at);
    return !Number.isNaN(createdAt.getTime()) && createdAt >= start && createdAt <= now;
  };

  return {
    lifetime: sumTransactions(completed),
    week: sumTransactions(completed.filter((item) => dateInRange(item, weekStart))),
    month: sumTransactions(completed.filter((item) => dateInRange(item, monthStart))),
  };
}

export function calculateOwnerActivitySummary(
  chargers: Charger[],
  activities: BookingActivity[],
): OwnerActivitySummary {
  const transactions = flattenTransactions(activities);
  const completedTransactions = getCompletedTransactions(transactions);
  const earnings = sumTransactions(completedTransactions);
  const sessions = flattenSessions(activities).filter(({ session }) => session.status === 'completed');

  return {
    ...earnings,
    activeChargers: chargers.filter((charger) => charger.availability).length,
    completedBookings: activities.filter(({ booking }) => booking.status === 'completed').length,
    energySupplied: sessions.reduce((total, { session }) => total + session.energy_kwh, 0),
    completedTransactions: completedTransactions.length,
  };
}

export function calculateDriverActivitySummary(
  activities: BookingActivity[],
): DriverActivitySummary {
  const completedTransactions = getCompletedTransactions(flattenTransactions(activities));
  const completedSessions = flattenSessions(activities).filter(
    ({ session }) => session.status === 'completed',
  );

  return {
    spent: completedTransactions.reduce((total, item) => total + item.transaction.amount, 0),
    energyDelivered: completedSessions.reduce((total, item) => total + item.session.energy_kwh, 0),
    completedSessions: completedSessions.length,
    transactions: flattenTransactions(activities).length,
  };
}

export function buildMonthlyNetEarnings(
  transactions: TransactionActivity[],
  now = new Date(),
  monthCount = 6,
): MonthlyEarnings[] {
  const monthStarts = Array.from({ length: monthCount }, (_, index) =>
    new Date(now.getFullYear(), now.getMonth() - monthCount + 1 + index, 1),
  );
  const totals = new Map(
    monthStarts.map((month) => [
      `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`,
      0,
    ]),
  );

  getCompletedTransactions(transactions).forEach(({ transaction }) => {
    const createdAt = new Date(transaction.created_at);
    if (Number.isNaN(createdAt.getTime()) || createdAt > now) return;
    const key = `${createdAt.getFullYear()}-${String(createdAt.getMonth() + 1).padStart(2, '0')}`;
    if (totals.has(key)) {
      totals.set(key, (totals.get(key) ?? 0) + Number(transaction.amount || 0) - Number(transaction.commission || 0));
    }
  });

  return monthStarts.map((month) => {
    const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
    return {
      key,
      label: new Intl.DateTimeFormat(undefined, { month: 'short', year: '2-digit' }).format(month),
      net: totals.get(key) ?? 0,
    };
  });
}

export function formatRupees(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(safeAmount)}`;
}

export function formatEnergy(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return `${new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(safeAmount)} kWh`;
}

export function formatActivityDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatSessionDuration(minutes: number): string {
  const safeMinutes = Math.max(0, Math.floor(Number(minutes) || 0));
  if (safeMinutes < 60) return `${safeMinutes} min`;
  const hours = Math.floor(safeMinutes / 60);
  const remainingMinutes = safeMinutes % 60;
  return remainingMinutes ? `${hours} hr ${remainingMinutes} min` : `${hours} hr`;
}
