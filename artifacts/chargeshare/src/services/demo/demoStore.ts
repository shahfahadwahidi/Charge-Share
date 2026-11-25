/**
 * Demo Mode storage: one JSON document in localStorage, plus the id of the
 * signed-in demo user. Nothing here talks to a server.
 *
 * If localStorage is unavailable (private browsing, blocked storage) the data
 * is kept in memory for the life of the page instead.
 */
import { createDemoSeed, type DemoDatabase } from './demoSeed';

/** Bump the version suffix when the stored shape changes; old data is then re-seeded. */
export const DEMO_DATA_KEY = 'chargeshare.demo.data.v1';
export const DEMO_SESSION_KEY = 'chargeshare.demo.session.v1';

interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function createMemoryStore(): KeyValueStore {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  };
}

function pickStore(): KeyValueStore {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = 'chargeshare.demo.probe';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return window.localStorage;
    }
  } catch {
    // Fall through to memory.
  }
  return createMemoryStore();
}

const store = pickStore();

const TABLES: (keyof DemoDatabase)[] = ['profiles', 'chargers', 'bookings', 'offers', 'charging_sessions', 'transactions'];

function isDemoDatabase(value: unknown): value is DemoDatabase {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return TABLES.every((table) => Array.isArray(record[table]));
}

/** Read the whole demo database, seeding it on first use or if the stored copy is unreadable. */
export function readDemoDatabase(): DemoDatabase {
  const raw = store.getItem(DEMO_DATA_KEY);
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isDemoDatabase(parsed)) return parsed;
    } catch {
      // Unreadable: re-seed below.
    }
  }
  const seed = createDemoSeed();
  writeDemoDatabase(seed);
  return seed;
}

export function writeDemoDatabase(db: DemoDatabase): void {
  store.setItem(DEMO_DATA_KEY, JSON.stringify(db));
}

export function readDemoSessionUserId(): string | null {
  return store.getItem(DEMO_SESSION_KEY);
}

export function writeDemoSessionUserId(userId: string | null): void {
  if (userId) store.setItem(DEMO_SESSION_KEY, userId);
  else store.removeItem(DEMO_SESSION_KEY);
}

/** Put the demo data back to its starting state and sign out. */
export function clearDemoStorage(): void {
  store.removeItem(DEMO_DATA_KEY);
  store.removeItem(DEMO_SESSION_KEY);
}
