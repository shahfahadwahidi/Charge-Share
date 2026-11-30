/**
 * Demo Mode sample data.
 *
 * The five chargers are fictional and match `supabase/seed.sql` row for row —
 * keep the two files in sync. Coordinates are approximate neighbourhood
 * centres in Peshawar, not real addresses.
 */
import type { Booking, Charger, ChargingSession, Offer, Profile, Transaction } from '@/types/database';

export interface DemoDatabase {
  profiles: Profile[];
  chargers: Charger[];
  bookings: Booking[];
  offers: Offer[];
  charging_sessions: ChargingSession[];
  transactions: Transaction[];
}

const SEEDED_AT = '2026-01-01T00:00:00.000Z';

export const DEMO_DRIVER_ID = 'a0000000-0000-4000-8000-000000000001';
export const DEMO_OWNER_ID = 'a0000000-0000-4000-8000-000000000002';

/** The two built-in demo accounts. Demo Mode never checks or stores passwords. */
export const DEMO_ACCOUNTS = {
  driver: {
    id: DEMO_DRIVER_ID,
    full_name: 'Demo Driver',
    email: 'driver@chargeshare.pk',
    role: 'driver',
    created_at: SEEDED_AT,
  },
  owner: {
    id: DEMO_OWNER_ID,
    full_name: 'Demo Owner',
    email: 'owner@chargeshare.pk',
    role: 'owner',
    created_at: SEEDED_AT,
  },
} as const satisfies Record<'driver' | 'owner', Profile>;

const DEMO_CHARGERS: Charger[] = [
  {
    id: 'c0000000-0000-4000-8000-000000000001',
    owner_id: DEMO_OWNER_ID,
    name: 'Hayatabad Phase 4 Home Charger',
    location: 'Hayatabad Phase 4, Peshawar',
    latitude: 33.979,
    longitude: 71.437,
    power_kw: 7.4,
    connector_type: 'Type 2',
    price_per_kwh: 48,
    min_price: 45,
    pricing_mode: 'negotiable',
    availability: true,
    description: 'A reliable home charger in a quiet residential area of Hayatabad. Available on evenings and weekends. Covered parking included.',
    photo_url: null,
    created_at: SEEDED_AT,
  },
  {
    id: 'c0000000-0000-4000-8000-000000000002',
    owner_id: DEMO_OWNER_ID,
    name: 'University Town Driveway Charger',
    location: 'University Town, Peshawar',
    latitude: 34.0006,
    longitude: 71.4869,
    power_kw: 11,
    connector_type: 'Type 2',
    price_per_kwh: 50,
    min_price: null,
    pricing_mode: 'fixed',
    availability: true,
    description: 'Fast 11 kW driveway charger in University Town. Fixed price, no negotiation. Book a slot and charge while you work.',
    photo_url: null,
    created_at: SEEDED_AT,
  },
  {
    id: 'c0000000-0000-4000-8000-000000000003',
    owner_id: DEMO_OWNER_ID,
    name: 'Saddar Rapid Charge Bay',
    location: 'Saddar, Peshawar Cantt',
    latitude: 34.0039,
    longitude: 71.5445,
    power_kw: 50,
    connector_type: 'CCS2',
    price_per_kwh: 60,
    min_price: null,
    pricing_mode: 'fixed',
    availability: true,
    description: 'High-power CCS2 DC fast charger in central Saddar. Ideal for a quick top-up during errands. 50 kW output.',
    photo_url: null,
    created_at: SEEDED_AT,
  },
  {
    id: 'c0000000-0000-4000-8000-000000000004',
    owner_id: DEMO_OWNER_ID,
    name: 'DHA Peshawar Villa Charger',
    location: 'DHA Peshawar, Nasir Bagh Road',
    latitude: 34.0312,
    longitude: 71.4421,
    power_kw: 22,
    connector_type: 'Type 2',
    price_per_kwh: 55,
    min_price: 50,
    pricing_mode: 'negotiable',
    availability: true,
    description: 'Premium villa charger in DHA with 22 kW output. Negotiable pricing — make an offer and we will work something out.',
    photo_url: null,
    created_at: SEEDED_AT,
  },
  {
    id: 'c0000000-0000-4000-8000-000000000005',
    owner_id: DEMO_OWNER_ID,
    name: 'Ring Road Stopover Charger',
    location: 'Ring Road near Kohat Road, Peshawar',
    latitude: 33.9767,
    longitude: 71.5512,
    power_kw: 40,
    connector_type: 'CHAdeMO',
    price_per_kwh: 58,
    min_price: 52,
    pricing_mode: 'negotiable',
    availability: true,
    description: 'Convenient CHAdeMO charger near Kohat Road, perfect for intercity travelers stopping on the Ring Road. Negotiable rates.',
    photo_url: null,
    created_at: SEEDED_AT,
  },
];

/** A fresh copy of the starting data. No bookings, offers, sessions or payments exist yet. */
export function createDemoSeed(): DemoDatabase {
  return {
    profiles: [{ ...DEMO_ACCOUNTS.driver }, { ...DEMO_ACCOUNTS.owner }],
    chargers: DEMO_CHARGERS.map((charger) => ({ ...charger })),
    bookings: [],
    offers: [],
    charging_sessions: [],
    transactions: [],
  };
}
