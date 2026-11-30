/**
 * Supabase backend: the `DataService` contract on top of @supabase/supabase-js.
 *
 * Who may see or change which rows is decided by the Row Level Security
 * policies in supabase/schema.sql, not by this file. This file only shapes the
 * queries and turns Supabase errors into `DataServiceError`.
 */
import type { AuthError, PostgrestError } from '@supabase/supabase-js';
import type { ChargeShareSupabaseClient } from '@/lib/supabase';
import type { Profile, TablesUpdate } from '@/types/database';
import type { ChargerPatch, DataService, NewCharger } from '../dataService';
import { DataServiceError } from '../errors';

const SCHEMA_HINT = 'Has supabase/schema.sql been run in the Supabase SQL Editor?';

function fromPostgrest(error: PostgrestError, notFoundMessage = 'Not found.'): DataServiceError {
  const code = error.code ?? '';
  const options = { cause: error };
  if (code === 'PGRST116') return new DataServiceError('not_found', notFoundMessage, options);
  if (code === 'PGRST301') return new DataServiceError('not_authenticated', 'Your session has expired. Please sign in again.', options);
  if (code === '42501') return new DataServiceError('forbidden', "You don't have permission to do that.", options);
  if (code === '42P01' || code === 'PGRST205') {
    return new DataServiceError('unknown', `A ChargeShare table is missing from the database. ${SCHEMA_HINT}`, options);
  }
  // 22xxx = bad value, 23xxx = broken constraint (check, foreign key, not-null, unique).
  if (code.startsWith('22') || code.startsWith('23')) return new DataServiceError('invalid', error.message, options);
  return new DataServiceError('unknown', error.message || 'Something went wrong talking to the database.', options);
}

function fromAuth(error: AuthError): DataServiceError {
  return new DataServiceError('auth', error.message, { cause: error });
}

/** Copy only the charger columns a caller is allowed to set. */
function chargerColumns(input: NewCharger | ChargerPatch): TablesUpdate<'chargers'> {
  const columns: TablesUpdate<'chargers'> = {};
  if (input.name !== undefined) columns.name = input.name;
  if (input.location !== undefined) columns.location = input.location;
  if (input.latitude !== undefined) columns.latitude = input.latitude;
  if (input.longitude !== undefined) columns.longitude = input.longitude;
  if (input.power_kw !== undefined) columns.power_kw = input.power_kw;
  if (input.connector_type !== undefined) columns.connector_type = input.connector_type;
  if (input.price_per_kwh !== undefined) columns.price_per_kwh = input.price_per_kwh;
  if (input.min_price !== undefined) columns.min_price = input.min_price;
  if (input.pricing_mode !== undefined) columns.pricing_mode = input.pricing_mode;
  if (input.availability !== undefined) columns.availability = input.availability;
  if (input.description !== undefined) columns.description = input.description;
  if (input.photo_url !== undefined) columns.photo_url = input.photo_url;
  return columns;
}

export function createSupabaseDataService(client: ChargeShareSupabaseClient): DataService {
  async function currentUserId(): Promise<string | null> {
    const { data, error } = await client.auth.getSession();
    if (error) throw fromAuth(error);
    return data.session?.user.id ?? null;
  }

  async function requireUserId(): Promise<string> {
    const userId = await currentUserId();
    if (!userId) throw new DataServiceError('not_authenticated', 'You need to be signed in to do that.');
    return userId;
  }

  async function fetchProfile(userId: string): Promise<Profile> {
    const { data, error } = await client.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (error) throw fromPostgrest(error);
    if (!data) throw new DataServiceError('unknown', `Signed in, but this account has no profile row. ${SCHEMA_HINT}`);
    return data;
  }

  return {
    mode: 'supabase',

    auth: {
      async getCurrentProfile() {
        const userId = await currentUserId();
        return userId ? fetchProfile(userId) : null;
      },

      async signIn({ email, password }) {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw fromAuth(error);
        return fetchProfile(data.user.id);
      },

      async signUp({ email, password, fullName, role }) {
        // full_name and role are read by the handle_new_user trigger in schema.sql.
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName, role } },
        });
        if (error) throw fromAuth(error);
        if (!data.session || !data.user) return { profile: null, needsEmailConfirmation: true };
        return { profile: await fetchProfile(data.user.id), needsEmailConfirmation: false };
      },

      async signOut() {
        const { error } = await client.auth.signOut();
        if (error) throw fromAuth(error);
      },

      onAuthChange(listener) {
        const { data } = client.auth.onAuthStateChange((_event, session) => {
          const userId = session?.user.id ?? null;
          // Supabase warns against calling the client inside this callback, so defer the profile read.
          setTimeout(() => {
            if (!userId) {
              listener(null);
              return;
            }
            fetchProfile(userId)
              .then(listener)
              .catch((error: unknown) => {
                console.error('[ChargeShare] Could not load the signed-in profile.', error);
                listener(null);
              });
          }, 0);
        });
        return () => data.subscription.unsubscribe();
      },
    },

    profiles: {
      async getById(id) {
        const { data, error } = await client.from('profiles').select('*').eq('id', id).maybeSingle();
        if (error) throw fromPostgrest(error);
        return data;
      },

      async listByIds(ids) {
        if (ids.length === 0) return [];
        const { data, error } = await client.from('profiles').select('*').in('id', ids);
        if (error) throw fromPostgrest(error);
        return data;
      },

      async updateMine(patch) {
        const userId = await requireUserId();
        const columns: TablesUpdate<'profiles'> = {};
        if (patch.full_name !== undefined) columns.full_name = patch.full_name?.trim() || null;
        if (patch.role !== undefined) columns.role = patch.role;
        if (Object.keys(columns).length === 0) return fetchProfile(userId);
        const { data, error } = await client.from('profiles').update(columns).eq('id', userId).select().single();
        if (error) throw fromPostgrest(error, 'Profile not found.');
        return data;
      },
    },

    chargers: {
      async list(filters = {}) {
        let query = client.from('chargers').select('*');
        if (filters.connectorType !== undefined) query = query.eq('connector_type', filters.connectorType);
        if (filters.pricingMode !== undefined) query = query.eq('pricing_mode', filters.pricingMode);
        if (filters.availableOnly) query = query.eq('availability', true);
        if (filters.minPowerKw !== undefined) query = query.gte('power_kw', filters.minPowerKw);
        if (filters.maxPricePerKwh !== undefined) query = query.lte('price_per_kwh', filters.maxPricePerKwh);
        const { data, error } = await query.order('created_at', { ascending: true }).order('id', { ascending: true });
        if (error) throw fromPostgrest(error);
        return data;
      },

      async getById(id) {
        const { data, error } = await client.from('chargers').select('*').eq('id', id).maybeSingle();
        if (error) throw fromPostgrest(error);
        return data;
      },

      async listMine() {
        const userId = await currentUserId();
        if (!userId) return [];
        const { data, error } = await client
          .from('chargers')
          .select('*')
          .eq('owner_id', userId)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true });
        if (error) throw fromPostgrest(error);
        return data;
      },

      async create(input) {
        const userId = await requireUserId();
        const { data, error } = await client
          .from('chargers')
          .insert({
            owner_id: userId,
            name: input.name,
            location: input.location,
            latitude: input.latitude,
            longitude: input.longitude,
            power_kw: input.power_kw,
            connector_type: input.connector_type,
            price_per_kwh: input.price_per_kwh,
            min_price: input.min_price ?? null,
            pricing_mode: input.pricing_mode ?? 'fixed',
            availability: input.availability ?? true,
            description: input.description ?? null,
            photo_url: input.photo_url ?? null,
          })
          .select()
          .single();
        if (error) throw fromPostgrest(error);
        return data;
      },

      async update(id, patch) {
        await requireUserId();
        const notFound = "Charger not found, or you don't have permission to change it.";
        const columns = chargerColumns(patch);
        if (Object.keys(columns).length === 0) {
          const { data, error } = await client.from('chargers').select('*').eq('id', id).single();
          if (error) throw fromPostgrest(error, notFound);
          return data;
        }
        const { data, error } = await client.from('chargers').update(columns).eq('id', id).select().single();
        if (error) throw fromPostgrest(error, notFound);
        return data;
      },

      async remove(id) {
        await requireUserId();
        const { data, error } = await client.from('chargers').delete().eq('id', id).select('id');
        if (error) throw fromPostgrest(error);
        if (data.length === 0) {
          throw new DataServiceError('not_found', "Charger not found, or you don't have permission to remove it.");
        }
      },
    },

    bookings: {
      async listAsDriver() {
        const userId = await currentUserId();
        if (!userId) return [];
        const { data, error } = await client
          .from('bookings')
          .select('*')
          .eq('driver_id', userId)
          .order('start_time', { ascending: false });
        if (error) throw fromPostgrest(error);
        return data;
      },

      async listAsOwner() {
        const userId = await currentUserId();
        if (!userId) return [];
        const mine = await client.from('chargers').select('id').eq('owner_id', userId);
        if (mine.error) throw fromPostgrest(mine.error);
        if (mine.data.length === 0) return [];
        const { data, error } = await client
          .from('bookings')
          .select('*')
          .in(
            'charger_id',
            mine.data.map((charger) => charger.id),
          )
          .order('start_time', { ascending: false });
        if (error) throw fromPostgrest(error);
        return data;
      },

      async getById(id) {
        const { data, error } = await client.from('bookings').select('*').eq('id', id).maybeSingle();
        if (error) throw fromPostgrest(error);
        return data;
      },

      async create(input) {
        const userId = await requireUserId();
        const { data, error } = await client
          .from('bookings')
          .insert({
            driver_id: userId,
            charger_id: input.charger_id,
            start_time: input.start_time,
            end_time: input.end_time,
            agreed_price: input.agreed_price ?? null,
          })
          .select()
          .single();
        if (error) throw fromPostgrest(error);
        return data;
      },

      async update(id, patch) {
        await requireUserId();
        const notFound = "Booking not found, or you're not part of it.";
        const columns: TablesUpdate<'bookings'> = {};
        if (patch.start_time !== undefined) columns.start_time = patch.start_time;
        if (patch.end_time !== undefined) columns.end_time = patch.end_time;
        if (patch.agreed_price !== undefined) columns.agreed_price = patch.agreed_price;
        if (patch.status !== undefined) columns.status = patch.status;
        if (Object.keys(columns).length === 0) {
          const { data, error } = await client.from('bookings').select('*').eq('id', id).single();
          if (error) throw fromPostgrest(error, notFound);
          return data;
        }
        const { data, error } = await client.from('bookings').update(columns).eq('id', id).select().single();
        if (error) throw fromPostgrest(error, notFound);
        return data;
      },
    },

    offers: {
      async listForBooking(bookingId) {
        const { data, error } = await client
          .from('offers')
          .select('*')
          .eq('booking_id', bookingId)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true });
        if (error) throw fromPostgrest(error);
        return data;
      },

      async create(input) {
        const userId = await requireUserId();
        const { data, error } = await client
          .from('offers')
          .insert({
            booking_id: input.booking_id,
            sender_id: userId,
            amount: input.amount,
            counter_number: input.counter_number ?? 0,
          })
          .select()
          .single();
        if (error) throw fromPostgrest(error);
        return data;
      },

      async update(id, patch) {
        await requireUserId();
        const { data, error } = await client.from('offers').update({ status: patch.status }).eq('id', id).select().single();
        if (error) throw fromPostgrest(error, "Offer not found, or you're not part of its booking.");
        return data;
      },
    },

    chargingSessions: {
      async listForBooking(bookingId) {
        const { data, error } = await client
          .from('charging_sessions')
          .select('*')
          .eq('booking_id', bookingId)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true });
        if (error) throw fromPostgrest(error);
        return data;
      },

      async create(input) {
        await requireUserId();
        const { data, error } = await client
          .from('charging_sessions')
          .insert({
            booking_id: input.booking_id,
            energy_kwh: input.energy_kwh ?? 0,
            duration_minutes: input.duration_minutes ?? 0,
            total_cost: input.total_cost ?? 0,
            status: input.status ?? 'active',
          })
          .select()
          .single();
        if (error) throw fromPostgrest(error);
        return data;
      },

      async update(id, patch) {
        await requireUserId();
        const notFound = "Charging session not found, or it doesn't belong to a confirmed booking of yours.";
        const columns: TablesUpdate<'charging_sessions'> = {};
        if (patch.energy_kwh !== undefined) columns.energy_kwh = patch.energy_kwh;
        if (patch.duration_minutes !== undefined) columns.duration_minutes = patch.duration_minutes;
        if (patch.total_cost !== undefined) columns.total_cost = patch.total_cost;
        if (patch.status !== undefined) columns.status = patch.status;
        if (Object.keys(columns).length === 0) {
          const { data, error } = await client.from('charging_sessions').select('*').eq('id', id).single();
          if (error) throw fromPostgrest(error, notFound);
          return data;
        }
        const { data, error } = await client.from('charging_sessions').update(columns).eq('id', id).select().single();
        if (error) throw fromPostgrest(error, notFound);
        return data;
      },
    },

    transactions: {
      async listForBooking(bookingId) {
        const { data, error } = await client
          .from('transactions')
          .select('*')
          .eq('booking_id', bookingId)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true });
        if (error) throw fromPostgrest(error);
        return data;
      },

      async create(input) {
        await requireUserId();
        const { data, error } = await client
          .from('transactions')
          .insert({
            booking_id: input.booking_id,
            amount: input.amount,
            commission: input.commission ?? 0,
            payment_status: input.payment_status ?? 'pending',
          })
          .select()
          .single();
        if (error) throw fromPostgrest(error);
        return data;
      },
    },
  };
}
