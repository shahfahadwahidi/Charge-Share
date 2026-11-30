/**
 * Demo Mode backend: the `DataService` contract on top of localStorage.
 *
 * It enforces the same rules as the database does (supabase/schema.sql):
 *   - access rules   = the Row Level Security policies
 *   - value rules    = the CHECK constraints
 * so a screen built against Demo Mode behaves the same once Supabase is
 * connected.
 *
 * Demo Mode has no real authentication. Signing in only looks up the email;
 * passwords are never checked and never stored.
 */
import {
  BOOKING_STATUSES,
  CHARGING_SESSION_STATUSES,
  OFFER_STATUSES,
  PAYMENT_STATUSES,
  PRICING_MODES,
  USER_ROLES,
  type Booking,
  type Charger,
  type ChargingSession,
  type Offer,
  type Profile,
  type Transaction,
} from '@/types/database';
import type { ChargerPatch, DataService, NewCharger } from '../dataService';
import { DataServiceError } from '../errors';
import { DEMO_ACCOUNTS, type DemoDatabase } from './demoSeed';
import {
  DEMO_SESSION_KEY,
  clearDemoStorage,
  readDemoDatabase,
  readDemoSessionUserId,
  writeDemoDatabase,
  writeDemoSessionUserId,
} from './demoStore';

type AuthListener = (profile: Profile | null) => void;

const listeners = new Set<AuthListener>();
let watchingOtherTabs = false;

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function newId(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

function invalid(message: string): never {
  throw new DataServiceError('invalid', message);
}

function currentProfile(db: DemoDatabase): Profile | null {
  const userId = readDemoSessionUserId();
  if (!userId) return null;
  return db.profiles.find((profile) => profile.id === userId) ?? null;
}

function requireProfile(db: DemoDatabase): Profile {
  const profile = currentProfile(db);
  if (!profile) throw new DataServiceError('not_authenticated', 'You need to be signed in to do that.');
  return profile;
}

function notifyAuthListeners(): void {
  const profile = currentProfile(readDemoDatabase());
  listeners.forEach((listener) => listener(profile));
}

/** Keep several open tabs in step when one of them signs in or out. */
function watchOtherTabs(): void {
  if (watchingOtherTabs || typeof window === 'undefined') return;
  watchingOtherTabs = true;
  window.addEventListener('storage', (event) => {
    if (event.key === DEMO_SESSION_KEY || event.key === null) notifyAuthListeners();
  });
}

function byCreatedAt<T extends { created_at: string; id: string }>(a: T, b: T): number {
  return a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id);
}

/** Same test as the `is_booking_participant` function in schema.sql. */
function isParticipant(db: DemoDatabase, booking: Booking, userId: string): boolean {
  if (booking.driver_id === userId) return true;
  return db.chargers.some((charger) => charger.id === booking.charger_id && charger.owner_id === userId);
}

function findBookingForUser(db: DemoDatabase, bookingId: string, userId: string): Booking | null {
  const booking = db.bookings.find((row) => row.id === bookingId);
  return booking && isParticipant(db, booking, userId) ? booking : null;
}

/** Same test as the `is_confirmed_booking_driver` function in schema.sql. */
function isConfirmedBookingDriver(db: DemoDatabase, bookingId: string, userId: string): boolean {
  return db.bookings.some((booking) => booking.id === bookingId && booking.driver_id === userId && booking.status === 'confirmed');
}

/* ------------------------------------------------------------------ */
/* Value rules (mirror the CHECK constraints)                          */
/* ------------------------------------------------------------------ */

function requireText(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim() === '') invalid(`${label} is required.`);
  return value.trim();
}

function requireNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) invalid(`${label} must be a number.`);
  return value;
}

function requireTimestamp(value: unknown, label: string): string {
  const time = typeof value === 'string' ? Date.parse(value) : Number.NaN;
  if (Number.isNaN(time)) invalid(`${label} must be a valid date and time.`);
  return new Date(time).toISOString();
}

function checkCharger(charger: Charger): Charger {
  requireText(charger.name, 'Name');
  requireText(charger.location, 'Location');
  requireText(charger.connector_type, 'Connector type');
  const latitude = requireNumber(charger.latitude, 'Latitude');
  const longitude = requireNumber(charger.longitude, 'Longitude');
  if (latitude < -90 || latitude > 90) invalid('Latitude must be between -90 and 90.');
  if (longitude < -180 || longitude > 180) invalid('Longitude must be between -180 and 180.');
  if (requireNumber(charger.power_kw, 'Power') <= 0) invalid('Power must be greater than 0 kW.');
  if (requireNumber(charger.price_per_kwh, 'Price per kWh') < 0) invalid('Price per kWh cannot be negative.');
  if (charger.min_price !== null) {
    if (requireNumber(charger.min_price, 'Minimum price') < 0) invalid('Minimum price cannot be negative.');
    if (charger.min_price > charger.price_per_kwh) invalid('Minimum price cannot be higher than the price per kWh.');
  }
  if (!PRICING_MODES.includes(charger.pricing_mode)) invalid("Pricing mode must be 'fixed' or 'negotiable'.");
  if (typeof charger.availability !== 'boolean') invalid('Availability must be true or false.');
  return charger;
}

function checkBooking(booking: Booking): Booking {
  if (Date.parse(booking.end_time) <= Date.parse(booking.start_time)) invalid('End time must be after start time.');
  if (booking.agreed_price !== null && requireNumber(booking.agreed_price, 'Agreed price') < 0) {
    invalid('Agreed price cannot be negative.');
  }
  if (!BOOKING_STATUSES.includes(booking.status)) invalid('Unknown booking status.');
  return booking;
}

function checkSession(session: ChargingSession): ChargingSession {
  if (requireNumber(session.energy_kwh, 'Energy') < 0) invalid('Energy cannot be negative.');
  const minutes = requireNumber(session.duration_minutes, 'Duration');
  if (!Number.isInteger(minutes) || minutes < 0) invalid('Duration must be 0 or a positive whole number of minutes.');
  if (requireNumber(session.total_cost, 'Total cost') < 0) invalid('Total cost cannot be negative.');
  if (!CHARGING_SESSION_STATUSES.includes(session.status)) invalid("Session status must be 'active' or 'completed'.");
  return session;
}

function checkTransaction(transaction: Transaction): Transaction {
  if (requireNumber(transaction.amount, 'Amount') < 0) invalid('Amount cannot be negative.');
  if (requireNumber(transaction.commission, 'Commission') < 0) invalid('Commission cannot be negative.');
  if (!PAYMENT_STATUSES.includes(transaction.payment_status)) invalid("Payment status must be 'pending' or 'completed'.");
  return transaction;
}

/** Copy only the charger fields a caller is allowed to set. */
function chargerFields(input: NewCharger | ChargerPatch): ChargerPatch {
  const fields: ChargerPatch = {};
  if (input.name !== undefined) fields.name = requireText(input.name, 'Name');
  if (input.location !== undefined) fields.location = requireText(input.location, 'Location');
  if (input.connector_type !== undefined) fields.connector_type = requireText(input.connector_type, 'Connector type');
  if (input.latitude !== undefined) fields.latitude = input.latitude;
  if (input.longitude !== undefined) fields.longitude = input.longitude;
  if (input.power_kw !== undefined) fields.power_kw = input.power_kw;
  if (input.price_per_kwh !== undefined) fields.price_per_kwh = input.price_per_kwh;
  if (input.min_price !== undefined) fields.min_price = input.min_price;
  if (input.pricing_mode !== undefined) fields.pricing_mode = input.pricing_mode;
  if (input.availability !== undefined) fields.availability = input.availability;
  if (input.description !== undefined) fields.description = input.description;
  if (input.photo_url !== undefined) fields.photo_url = input.photo_url;
  return fields;
}

/* ------------------------------------------------------------------ */
/* Service                                                             */
/* ------------------------------------------------------------------ */

export function createDemoDataService(): DataService {
  return {
    mode: 'demo',

    auth: {
      async getCurrentProfile() {
        return currentProfile(readDemoDatabase());
      },

      async signIn({ email }) {
        const wanted = requireText(email, 'Email').toLowerCase();
        const profile = readDemoDatabase().profiles.find((row) => row.email?.toLowerCase() === wanted);
        if (!profile) {
          throw new DataServiceError(
            'auth',
            `No demo account uses that email. Try ${DEMO_ACCOUNTS.driver.email} or ${DEMO_ACCOUNTS.owner.email}.`,
          );
        }
        writeDemoSessionUserId(profile.id);
        notifyAuthListeners();
        return profile;
      },

      async signUp({ email, password, fullName, role }) {
        const cleanEmail = requireText(email, 'Email').toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new DataServiceError('auth', 'Enter a valid email address.');
        if (typeof password !== 'string' || password.length < 6) {
          throw new DataServiceError('auth', 'Password should be at least 6 characters.');
        }
        if (!USER_ROLES.includes(role)) invalid("Role must be 'driver' or 'owner'.");

        const db = readDemoDatabase();
        if (db.profiles.some((row) => row.email?.toLowerCase() === cleanEmail)) {
          throw new DataServiceError('auth', 'An account with this email already exists.');
        }
        const profile: Profile = {
          id: newId(),
          full_name: fullName.trim() || null,
          email: cleanEmail,
          role,
          created_at: now(),
        };
        db.profiles.push(profile);
        writeDemoDatabase(db);
        writeDemoSessionUserId(profile.id);
        notifyAuthListeners();
        return { profile, needsEmailConfirmation: false };
      },

      async signOut() {
        writeDemoSessionUserId(null);
        notifyAuthListeners();
      },

      onAuthChange(listener) {
        watchOtherTabs();
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
    },

    profiles: {
      async getById(id) {
        const db = readDemoDatabase();
        if (!currentProfile(db)) return null;
        return db.profiles.find((profile) => profile.id === id) ?? null;
      },

      async listByIds(ids) {
        const db = readDemoDatabase();
        if (!currentProfile(db)) return [];
        const wanted = new Set(ids);
        return db.profiles.filter((profile) => wanted.has(profile.id));
      },

      async updateMine(patch) {
        const db = readDemoDatabase();
        const profile = requireProfile(db);
        if (patch.full_name !== undefined) profile.full_name = patch.full_name?.trim() || null;
        if (patch.role !== undefined) {
          if (!USER_ROLES.includes(patch.role)) invalid("Role must be 'driver' or 'owner'.");
          profile.role = patch.role;
        }
        writeDemoDatabase(db);
        return profile;
      },
    },

    chargers: {
      async list(filters = {}) {
        const db = readDemoDatabase();
        if (!currentProfile(db)) return [];
        return db.chargers
          .filter((charger) => {
            if (filters.connectorType !== undefined && charger.connector_type !== filters.connectorType) return false;
            if (filters.pricingMode !== undefined && charger.pricing_mode !== filters.pricingMode) return false;
            if (filters.availableOnly && !charger.availability) return false;
            if (filters.minPowerKw !== undefined && charger.power_kw < filters.minPowerKw) return false;
            if (filters.maxPricePerKwh !== undefined && charger.price_per_kwh > filters.maxPricePerKwh) return false;
            return true;
          })
          .sort(byCreatedAt);
      },

      async getById(id) {
        const db = readDemoDatabase();
        if (!currentProfile(db)) return null;
        return db.chargers.find((charger) => charger.id === id) ?? null;
      },

      async listMine() {
        const db = readDemoDatabase();
        const profile = currentProfile(db);
        if (!profile) return [];
        return db.chargers.filter((charger) => charger.owner_id === profile.id).sort(byCreatedAt);
      },

      async create(input) {
        const db = readDemoDatabase();
        const owner = requireProfile(db);
        const charger = checkCharger({
          id: newId(),
          owner_id: owner.id,
          name: input.name,
          location: input.location,
          latitude: input.latitude,
          longitude: input.longitude,
          power_kw: input.power_kw,
          connector_type: input.connector_type,
          price_per_kwh: input.price_per_kwh,
          min_price: null,
          pricing_mode: 'fixed',
          availability: true,
          description: input.description ?? null,
          photo_url: input.photo_url ?? null,
          created_at: now(),
          ...chargerFields(input),
        });
        db.chargers.push(charger);
        writeDemoDatabase(db);
        return charger;
      },

      async update(id, patch) {
        const db = readDemoDatabase();
        const owner = requireProfile(db);
        const index = db.chargers.findIndex((charger) => charger.id === id && charger.owner_id === owner.id);
        if (index === -1) {
          throw new DataServiceError('not_found', "Charger not found, or you don't have permission to change it.");
        }
        const updated = checkCharger({ ...db.chargers[index], ...chargerFields(patch) });
        db.chargers[index] = updated;
        writeDemoDatabase(db);
        return updated;
      },

      async remove(id) {
        const db = readDemoDatabase();
        const owner = requireProfile(db);
        const charger = db.chargers.find((row) => row.id === id && row.owner_id === owner.id);
        if (!charger) {
          throw new DataServiceError('not_found', "Charger not found, or you don't have permission to remove it.");
        }
        // Same cascade as the foreign keys: charger -> bookings -> offers / sessions / transactions.
        const removedBookings = new Set(db.bookings.filter((row) => row.charger_id === id).map((row) => row.id));
        db.chargers = db.chargers.filter((row) => row.id !== id);
        db.bookings = db.bookings.filter((row) => !removedBookings.has(row.id));
        db.offers = db.offers.filter((row) => !removedBookings.has(row.booking_id));
        db.charging_sessions = db.charging_sessions.filter((row) => !removedBookings.has(row.booking_id));
        db.transactions = db.transactions.filter((row) => !removedBookings.has(row.booking_id));
        writeDemoDatabase(db);
      },
    },

    bookings: {
      async listAsDriver() {
        const db = readDemoDatabase();
        const profile = currentProfile(db);
        if (!profile) return [];
        return db.bookings
          .filter((booking) => booking.driver_id === profile.id)
          .sort((a, b) => b.start_time.localeCompare(a.start_time));
      },

      async listAsOwner() {
        const db = readDemoDatabase();
        const profile = currentProfile(db);
        if (!profile) return [];
        const mine = new Set(db.chargers.filter((charger) => charger.owner_id === profile.id).map((charger) => charger.id));
        return db.bookings
          .filter((booking) => mine.has(booking.charger_id))
          .sort((a, b) => b.start_time.localeCompare(a.start_time));
      },

      async getById(id) {
        const db = readDemoDatabase();
        const profile = currentProfile(db);
        if (!profile) return null;
        return findBookingForUser(db, id, profile.id);
      },

      async create(input) {
        const db = readDemoDatabase();
        const driver = requireProfile(db);
        if (!db.chargers.some((charger) => charger.id === input.charger_id)) invalid('That charger does not exist.');
        const booking = checkBooking({
          id: newId(),
          driver_id: driver.id,
          charger_id: input.charger_id,
          start_time: requireTimestamp(input.start_time, 'Start time'),
          end_time: requireTimestamp(input.end_time, 'End time'),
          agreed_price: input.agreed_price ?? null,
          status: 'pending',
          created_at: now(),
        });
        db.bookings.push(booking);
        writeDemoDatabase(db);
        return booking;
      },

      async update(id, patch) {
        const db = readDemoDatabase();
        const profile = requireProfile(db);
        const existing = findBookingForUser(db, id, profile.id);
        if (!existing) {
          throw new DataServiceError('not_found', "Booking not found, or you're not part of it.");
        }
        const updated = checkBooking({
          ...existing,
          ...(patch.start_time !== undefined && { start_time: requireTimestamp(patch.start_time, 'Start time') }),
          ...(patch.end_time !== undefined && { end_time: requireTimestamp(patch.end_time, 'End time') }),
          ...(patch.agreed_price !== undefined && { agreed_price: patch.agreed_price }),
          ...(patch.status !== undefined && { status: patch.status }),
        });
        db.bookings[db.bookings.indexOf(existing)] = updated;
        writeDemoDatabase(db);
        return updated;
      },
    },

    offers: {
      async listForBooking(bookingId) {
        const db = readDemoDatabase();
        const profile = currentProfile(db);
        if (!profile || !findBookingForUser(db, bookingId, profile.id)) return [];
        return db.offers.filter((offer) => offer.booking_id === bookingId).sort(byCreatedAt);
      },

      async create(input) {
        const db = readDemoDatabase();
        const sender = requireProfile(db);
        if (!findBookingForUser(db, input.booking_id, sender.id)) {
          throw new DataServiceError('forbidden', 'You can only make offers on bookings you are part of.');
        }
        if (requireNumber(input.amount, 'Amount') <= 0) invalid('Amount must be greater than 0.');
        const counterNumber = input.counter_number ?? 0;
        if (!Number.isInteger(counterNumber) || counterNumber < 0) invalid('Counter number must be 0 or a positive whole number.');
        const offer: Offer = {
          id: newId(),
          booking_id: input.booking_id,
          sender_id: sender.id,
          amount: input.amount,
          counter_number: counterNumber,
          status: 'pending',
          created_at: now(),
        };
        db.offers.push(offer);
        writeDemoDatabase(db);
        return offer;
      },

      async update(id, patch) {
        const db = readDemoDatabase();
        const profile = requireProfile(db);
        const offer = db.offers.find((row) => row.id === id);
        if (!offer || !findBookingForUser(db, offer.booking_id, profile.id)) {
          throw new DataServiceError('not_found', "Offer not found, or you're not part of its booking.");
        }
        if (!OFFER_STATUSES.includes(patch.status)) invalid('Unknown offer status.');
        offer.status = patch.status;
        writeDemoDatabase(db);
        return offer;
      },
    },

    chargingSessions: {
      async listForBooking(bookingId) {
        const db = readDemoDatabase();
        const profile = currentProfile(db);
        if (!profile || !findBookingForUser(db, bookingId, profile.id)) return [];
        return db.charging_sessions.filter((session) => session.booking_id === bookingId).sort(byCreatedAt);
      },

      async create(input) {
        const db = readDemoDatabase();
        const driver = requireProfile(db);
        if (!isConfirmedBookingDriver(db, input.booking_id, driver.id)) {
          throw new DataServiceError('forbidden', 'Only the driver of a confirmed booking can start a charging session.');
        }
        const session = checkSession({
          id: newId(),
          booking_id: input.booking_id,
          energy_kwh: input.energy_kwh ?? 0,
          duration_minutes: input.duration_minutes ?? 0,
          total_cost: input.total_cost ?? 0,
          status: input.status ?? 'active',
          created_at: now(),
        });
        db.charging_sessions.push(session);
        writeDemoDatabase(db);
        return session;
      },

      async update(id, patch) {
        const db = readDemoDatabase();
        const driver = requireProfile(db);
        const index = db.charging_sessions.findIndex((session) => session.id === id);
        if (index === -1 || !isConfirmedBookingDriver(db, db.charging_sessions[index].booking_id, driver.id)) {
          throw new DataServiceError(
            'not_found',
            "Charging session not found, or it doesn't belong to a confirmed booking of yours.",
          );
        }
        const updated = checkSession({
          ...db.charging_sessions[index],
          ...(patch.energy_kwh !== undefined && { energy_kwh: patch.energy_kwh }),
          ...(patch.duration_minutes !== undefined && { duration_minutes: patch.duration_minutes }),
          ...(patch.total_cost !== undefined && { total_cost: patch.total_cost }),
          ...(patch.status !== undefined && { status: patch.status }),
        });
        db.charging_sessions[index] = updated;
        writeDemoDatabase(db);
        return updated;
      },
    },

    transactions: {
      async listForBooking(bookingId) {
        const db = readDemoDatabase();
        const profile = currentProfile(db);
        if (!profile || !findBookingForUser(db, bookingId, profile.id)) return [];
        return db.transactions.filter((transaction) => transaction.booking_id === bookingId).sort(byCreatedAt);
      },

      async create(input) {
        const db = readDemoDatabase();
        const driver = requireProfile(db);
        if (!isConfirmedBookingDriver(db, input.booking_id, driver.id)) {
          throw new DataServiceError('forbidden', 'Only the driver of a confirmed booking can record its payment.');
        }
        const transaction = checkTransaction({
          id: newId(),
          booking_id: input.booking_id,
          amount: input.amount,
          commission: input.commission ?? 0,
          payment_status: input.payment_status ?? 'pending',
          created_at: now(),
        });
        db.transactions.push(transaction);
        writeDemoDatabase(db);
        return transaction;
      },
    },
  };
}

/** Put the demo data back to its starting state (5 chargers, 2 accounts) and sign out. */
export function resetDemoData(): void {
  clearDemoStorage();
  notifyAuthListeners();
}
