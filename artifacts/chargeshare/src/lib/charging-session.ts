import { DataServiceError } from '@/services/errors';
import type { DataService } from '@/services/dataService';
import type { Booking, ChargingSession, Transaction } from '@/types/database';

export const PLATFORM_COMMISSION_RATE = 0.1;

export function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function elapsedSecondsSince(startedAt: string, now = Date.now()) {
  const start = new Date(startedAt).getTime();
  if (!Number.isFinite(start)) return 0;
  return Math.max(0, Math.floor((now - start) / 1000));
}

export function durationMinutesFromSeconds(seconds: number) {
  return Math.max(0, Math.ceil(Math.max(0, seconds) / 60));
}

export function formatDuration(totalSeconds: number) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':');
}

export async function cancelBookingBeforeSession(
  service: DataService,
  bookingId: string,
  driverId: string,
) {
  const booking = await service.bookings.getById(bookingId);
  if (!booking || booking.driver_id !== driverId) {
    throw new DataServiceError('not_found', 'This booking is not available to your driver account.');
  }
  if (booking.status === 'cancelled') return booking;
  if (booking.status !== 'pending' && booking.status !== 'confirmed') {
    throw new DataServiceError('invalid', 'Only pending or confirmed bookings can be cancelled.');
  }
  const sessions = await service.chargingSessions.listForBooking(bookingId);
  if (sessions.length > 0) {
    throw new DataServiceError('invalid', 'This booking can no longer be cancelled because a charging session has started.');
  }
  return service.bookings.update(bookingId, { status: 'cancelled' });
}

type FinishSessionResult = {
  booking: Booking;
  session: ChargingSession;
  transaction: Transaction;
};

/**
 * Complete the session, record the completed simulated payment, then complete
 * the booking. The order preserves the existing RLS rule that session and
 * transaction writes are allowed only while the booking is confirmed.
 */
export async function finishSimulatedSession(
  service: DataService,
  booking: Booking,
  session: ChargingSession,
  driverId: string,
  durationMinutes: number,
): Promise<FinishSessionResult> {
  if (booking.driver_id !== driverId || session.booking_id !== booking.id) {
    throw new DataServiceError('forbidden', 'Only the driver of this booking can finish its charging session.');
  }
  if (booking.agreed_price == null) {
    throw new DataServiceError('invalid', 'This booking has no agreed price, so a charging receipt cannot be calculated.');
  }
  if (booking.status !== 'confirmed' && booking.status !== 'completed') {
    throw new DataServiceError('invalid', 'Only a confirmed booking can finish a charging session.');
  }
  if (session.status === 'active' && booking.status !== 'confirmed') {
    throw new DataServiceError('invalid', 'The booking is no longer confirmed, so this session cannot be finished.');
  }

  const amount = roundMoney(session.energy_kwh * booking.agreed_price);
  let completedSession = session;
  if (session.status === 'active' || roundMoney(session.total_cost) !== amount) {
    if (booking.status !== 'confirmed') {
      throw new DataServiceError('invalid', 'The completed session totals do not match the saved receipt.');
    }
    completedSession = await service.chargingSessions.update(session.id, {
      energy_kwh: session.energy_kwh,
      duration_minutes: session.status === 'active' ? durationMinutes : session.duration_minutes,
      total_cost: amount,
      status: 'completed',
    });
  }

  // Query only after the session is complete. A retry after a partial failure
  // reuses a saved completed transaction instead of inserting a duplicate.
  const existingTransactions = await service.transactions.listForBooking(booking.id);
  if (existingTransactions.length > 1) {
    throw new DataServiceError('invalid', 'More than one transaction exists for this booking. Contact support before retrying.');
  }

  const existing = existingTransactions[0];
  let transaction: Transaction;
  if (existing?.payment_status === 'completed') {
    const expectedCommission = roundMoney(existing.amount * PLATFORM_COMMISSION_RATE);
    if (roundMoney(existing.amount) !== amount || roundMoney(existing.commission) !== expectedCommission) {
      throw new DataServiceError('invalid', 'The saved transaction does not match this session’s agreed rate and total.');
    }
    transaction = existing;
  } else if (existing) {
    throw new DataServiceError('invalid', 'A pending transaction already exists and cannot be completed by this simulated flow.');
  } else {
    if (booking.status === 'completed') {
      throw new DataServiceError('invalid', 'The booking is already complete but has no completed transaction. The receipt cannot be safely repaired here.');
    }
    transaction = await service.transactions.create({
      booking_id: booking.id,
      amount,
      commission: roundMoney(amount * PLATFORM_COMMISSION_RATE),
      payment_status: 'completed',
    });
  }

  const completedBooking = booking.status === 'completed'
    ? booking
    : await service.bookings.update(booking.id, { status: 'completed' });

  return { booking: completedBooking, session: completedSession, transaction };
}
