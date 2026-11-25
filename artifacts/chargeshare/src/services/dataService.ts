/**
 * ChargeShare data layer — the only thing pages and hooks should import to
 * read or write data.
 *
 *   import { dataService } from '@/services/dataService';
 *   const chargers = await dataService.chargers.list({ availableOnly: true });
 *
 * Two interchangeable backends implement the `DataService` contract below:
 *
 *   Supabase   — used when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
 *                (or VITE_SUPABASE_PUBLISHABLE_KEY) are set.
 *                Code: ./supabase/supabaseDataService.ts
 *
 *   Demo Mode  — used automatically when those settings are missing. Data lives
 *                in this browser's localStorage, pre-seeded with 5 Peshawar
 *                chargers and 2 demo accounts.
 *                Code: ./demo/*
 *
 * Both backends follow the same access rules (the ones written as Row Level
 * Security policies in supabase/schema.sql), return the same row shapes
 * (src/types/database.ts) and throw the same `DataServiceError`.
 */
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type {
  Booking,
  BookingStatus,
  Charger,
  ChargingSession,
  Offer,
  OfferStatus,
  PricingMode,
  Profile,
  Transaction,
  UserRole,
} from '@/types/database';
import { createDemoDataService } from './demo/demoDataService';
import { createSupabaseDataService } from './supabase/supabaseDataService';

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export type DataMode = 'supabase' | 'demo';

export interface SignInInput {
  email: string;
  password: string;
}

export interface SignUpInput {
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
}

export interface SignUpResult {
  /** The new profile when the user is signed in straight away, otherwise null. */
  profile: Profile | null;
  /** True when Supabase sent a confirmation email and the user must confirm before signing in. */
  needsEmailConfirmation: boolean;
}

/** Fields a user may change on their own profile. */
export interface ProfilePatch {
  full_name?: string | null;
  role?: UserRole;
}

/** Everything needed to list a charger. The owner is always the signed-in user. */
export interface NewCharger {
  name: string;
  location: string;
  latitude: number;
  longitude: number;
  power_kw: number;
  connector_type: string;
  price_per_kwh: number;
  min_price?: number | null;
  pricing_mode?: PricingMode;
  availability?: boolean;
}

export type ChargerPatch = Partial<NewCharger>;

export interface ChargerFilters {
  connectorType?: string;
  pricingMode?: PricingMode;
  /** Only chargers currently marked available. */
  availableOnly?: boolean;
  minPowerKw?: number;
  maxPricePerKwh?: number;
}

/** A booking request. The driver is always the signed-in user; status starts as 'pending'. */
export interface NewBooking {
  charger_id: string;
  /** ISO 8601 timestamps. end_time must be after start_time. */
  start_time: string;
  end_time: string;
  agreed_price?: number | null;
}

export interface BookingPatch {
  start_time?: string;
  end_time?: string;
  agreed_price?: number | null;
  status?: BookingStatus;
}

/** A price offer. The sender is always the signed-in user; status starts as 'pending'. */
export interface NewOffer {
  booking_id: string;
  amount: number;
  /** 0 for the opening offer, 1 for the first counter-offer, and so on. Defaults to 0. */
  counter_number?: number;
}

/** Only the status of an existing offer can change; a new price is a new offer. */
export interface OfferPatch {
  status: OfferStatus;
}

/* ------------------------------------------------------------------ */
/* Contract                                                            */
/* ------------------------------------------------------------------ */

export interface DataService {
  readonly mode: DataMode;

  auth: {
    /** The signed-in user's profile, or null when signed out. */
    getCurrentProfile(): Promise<Profile | null>;
    signIn(input: SignInInput): Promise<Profile>;
    signUp(input: SignUpInput): Promise<SignUpResult>;
    signOut(): Promise<void>;
    /** Calls `listener` whenever the signed-in user changes. Returns an unsubscribe function. */
    onAuthChange(listener: (profile: Profile | null) => void): () => void;
  };

  profiles: {
    /** Update your own profile. */
    updateMine(patch: ProfilePatch): Promise<Profile>;
  };

  chargers: {
    /** Every charger, for any signed-in user. Empty when signed out. */
    list(filters?: ChargerFilters): Promise<Charger[]>;
    getById(id: string): Promise<Charger | null>;
    /** Chargers owned by the signed-in user. */
    listMine(): Promise<Charger[]>;
    create(input: NewCharger): Promise<Charger>;
    /** Owner only. */
    update(id: string, patch: ChargerPatch): Promise<Charger>;
    /** Owner only. Also removes the charger's bookings. */
    remove(id: string): Promise<void>;
  };

  bookings: {
    /** Bookings the signed-in user made as a driver. */
    listAsDriver(): Promise<Booking[]>;
    /** Bookings on chargers the signed-in user owns. */
    listAsOwner(): Promise<Booking[]>;
    /** Null when the booking does not exist or the user is not part of it. */
    getById(id: string): Promise<Booking | null>;
    create(input: NewBooking): Promise<Booking>;
    /** Driver or charger owner only. */
    update(id: string, patch: BookingPatch): Promise<Booking>;
  };

  offers: {
    /** Offers on a booking, oldest first. Empty unless the user is part of the booking. */
    listForBooking(bookingId: string): Promise<Offer[]>;
    create(input: NewOffer): Promise<Offer>;
    update(id: string, patch: OfferPatch): Promise<Offer>;
  };

  /**
   * Charging sessions and transactions are read-only from the app. They hold
   * energy, cost and payment figures, so they are meant to be written by
   * trusted server code, not by a browser.
   */
  chargingSessions: {
    listForBooking(bookingId: string): Promise<ChargingSession[]>;
  };

  transactions: {
    listForBooking(bookingId: string): Promise<Transaction[]>;
  };
}

/* ------------------------------------------------------------------ */
/* Backend selection                                                   */
/* ------------------------------------------------------------------ */

export const dataService: DataService =
  isSupabaseConfigured && supabase ? createSupabaseDataService(supabase) : createDemoDataService();

/** Which backend is active. */
export const dataMode: DataMode = dataService.mode;

/** True when the app is running on local demo data instead of Supabase. */
export const isDemoMode: boolean = dataMode === 'demo';
