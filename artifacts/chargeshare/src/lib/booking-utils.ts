import type { Booking } from '@/types/database';

export function hasTimeOverlap(startA: number, endA: number, startB: number, endB: number): boolean {
  return startA < endB && endA > startB;
}

export function findVisibleBookingConflict(
  bookings: Booking[],
  chargerId: string,
  startTime: string,
  endTime: string,
  excludeBookingId?: string,
): Booking | undefined {
  const start = Date.parse(startTime);
  const end = Date.parse(endTime);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return undefined;
  return bookings.find((booking) => {
    if (booking.id === excludeBookingId || booking.charger_id !== chargerId) return false;
    if (booking.status !== 'pending' && booking.status !== 'confirmed') return false;
    const existingStart = Date.parse(booking.start_time);
    const existingEnd = Date.parse(booking.end_time);
    return Number.isFinite(existingStart)
      && Number.isFinite(existingEnd)
      && hasTimeOverlap(start, end, existingStart, existingEnd);
  });
}

export function toDateTimeLocal(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function defaultBookingWindow(): { start: string; end: string } {
  const start = new Date();
  start.setSeconds(0, 0);
  start.setMinutes(0);
  start.setHours(start.getHours() + 1);
  const end = new Date(start);
  end.setHours(end.getHours() + 1);
  return { start: toDateTimeLocal(start), end: toDateTimeLocal(end) };
}
