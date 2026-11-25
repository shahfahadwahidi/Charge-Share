import { dataService } from '@/services/dataService';
import type { BookingActivity } from '@/lib/charging-activity';
import type { Booking, Charger } from '@/types/database';

async function loadBookingActivity(
  booking: Booking,
  getCharger: (chargerId: string) => Promise<Charger | null>,
): Promise<BookingActivity> {
  const [charger, sessions, transactions] = await Promise.all([
    getCharger(booking.charger_id),
    dataService.chargingSessions.listForBooking(booking.id),
    dataService.transactions.listForBooking(booking.id),
  ]);

  return { booking, charger, sessions, transactions };
}

export async function loadOwnerChargingActivity(): Promise<{
  chargers: Charger[];
  activities: BookingActivity[];
}> {
  const [chargers, bookings] = await Promise.all([
    dataService.chargers.listMine(),
    dataService.bookings.listAsOwner(),
  ]);
  const chargerById = new Map(chargers.map((charger) => [charger.id, charger]));
  const activities = await Promise.all(
    bookings.map((booking) =>
      loadBookingActivity(booking, async (chargerId) => chargerById.get(chargerId) ?? null),
    ),
  );

  return { chargers, activities };
}

export async function loadDriverChargingActivity(): Promise<BookingActivity[]> {
  const bookings = await dataService.bookings.listAsDriver();
  return Promise.all(
    bookings.map((booking) =>
      loadBookingActivity(booking, (chargerId) => dataService.chargers.getById(chargerId)),
    ),
  );
}
