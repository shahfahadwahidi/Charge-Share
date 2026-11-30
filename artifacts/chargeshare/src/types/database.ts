/**
 * Database types for ChargeShare.
 *
 * Hand-written to match `supabase/schema.sql` exactly — the six tables, their
 * columns, nullability, defaults and CHECK constraints. If the SQL changes,
 * change this file in the same commit.
 *
 * Conventions
 *   - uuid / timestamptz columns arrive as strings (timestamps are ISO 8601).
 *   - numeric columns arrive as JavaScript numbers.
 *   - Money is in Pakistani Rupees; charger prices are per kWh.
 *   - `Row` is what you read, `Insert` is what you may send when creating
 *     (columns with a database default are optional), `Update` is a partial.
 */

/* ------------------------------------------------------------------ */
/* Allowed values (mirror the CHECK constraints)                       */
/* ------------------------------------------------------------------ */

export const USER_ROLES = ['driver', 'owner'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const PRICING_MODES = ['fixed', 'negotiable'] as const;
export type PricingMode = (typeof PRICING_MODES)[number];

export const BOOKING_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const OFFER_STATUSES = ['pending', 'accepted', 'rejected', 'countered'] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const CHARGING_SESSION_STATUSES = ['active', 'completed'] as const;
export type ChargingSessionStatus = (typeof CHARGING_SESSION_STATUSES)[number];

export const PAYMENT_STATUSES = ['pending', 'completed'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** Connector types used by the sample data. The column itself is free text. */
export const COMMON_CONNECTOR_TYPES = ['Type 2', 'CCS2', 'CHAdeMO'] as const;

/* ------------------------------------------------------------------ */
/* Schema                                                              */
/* ------------------------------------------------------------------ */

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          /** Same UUID as the user's row in auth.users. */
          id: string;
          full_name: string | null;
          email: string | null;
          role: UserRole;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          email?: string | null;
          role?: UserRole;
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          email?: string | null;
          role?: UserRole;
          created_at?: string;
        };
        Relationships: [];
      };

      chargers: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          /** Human-readable address or area. */
          location: string;
          latitude: number;
          longitude: number;
          power_kw: number;
          connector_type: string;
          price_per_kwh: number;
          /** Lowest price the owner will accept; null when not set. Never above price_per_kwh. */
          min_price: number | null;
          pricing_mode: PricingMode;
          availability: boolean;
          /** Owner-written or AI-generated listing description. */
          description: string | null;
          /** URL of the charger photo stored in Supabase Storage. */
          photo_url: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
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
          description?: string | null;
          photo_url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          name?: string;
          location?: string;
          latitude?: number;
          longitude?: number;
          power_kw?: number;
          connector_type?: string;
          price_per_kwh?: number;
          min_price?: number | null;
          pricing_mode?: PricingMode;
          availability?: boolean;
          description?: string | null;
          photo_url?: string | null;
          created_at?: string;
        };

        Relationships: [
          {
            foreignKeyName: 'chargers_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };

      bookings: {
        Row: {
          id: string;
          driver_id: string;
          charger_id: string;
          start_time: string;
          end_time: string;
          /** Rs. per kWh agreed for this booking; null until a price is settled. */
          agreed_price: number | null;
          status: BookingStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          driver_id: string;
          charger_id: string;
          start_time: string;
          end_time: string;
          agreed_price?: number | null;
          status?: BookingStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          driver_id?: string;
          charger_id?: string;
          start_time?: string;
          end_time?: string;
          agreed_price?: number | null;
          status?: BookingStatus;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'bookings_driver_id_fkey';
            columns: ['driver_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bookings_charger_id_fkey';
            columns: ['charger_id'];
            isOneToOne: false;
            referencedRelation: 'chargers';
            referencedColumns: ['id'];
          },
        ];
      };

      offers: {
        Row: {
          id: string;
          booking_id: string;
          sender_id: string;
          amount: number;
          /** 0 for the first offer in a negotiation, 1 for the first counter, and so on. */
          counter_number: number;
          status: OfferStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          sender_id: string;
          amount: number;
          counter_number?: number;
          status?: OfferStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          sender_id?: string;
          amount?: number;
          counter_number?: number;
          status?: OfferStatus;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'offers_booking_id_fkey';
            columns: ['booking_id'];
            isOneToOne: false;
            referencedRelation: 'bookings';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'offers_sender_id_fkey';
            columns: ['sender_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };

      charging_sessions: {
        Row: {
          id: string;
          booking_id: string;
          energy_kwh: number;
          duration_minutes: number;
          total_cost: number;
          status: ChargingSessionStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          energy_kwh?: number;
          duration_minutes?: number;
          total_cost?: number;
          status?: ChargingSessionStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          energy_kwh?: number;
          duration_minutes?: number;
          total_cost?: number;
          status?: ChargingSessionStatus;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'charging_sessions_booking_id_fkey';
            columns: ['booking_id'];
            isOneToOne: false;
            referencedRelation: 'bookings';
            referencedColumns: ['id'];
          },
        ];
      };

      transactions: {
        Row: {
          id: string;
          booking_id: string;
          amount: number;
          /** Platform's share of `amount`. */
          commission: number;
          payment_status: PaymentStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          amount: number;
          commission?: number;
          payment_status?: PaymentStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          amount?: number;
          commission?: number;
          payment_status?: PaymentStatus;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'transactions_booking_id_fkey';
            columns: ['booking_id'];
            isOneToOne: false;
            referencedRelation: 'bookings';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_charger_owner: {
        Args: { p_charger_id: string };
        Returns: boolean;
      };
      is_booking_participant: {
        Args: { p_booking_id: string };
        Returns: boolean;
      };
      is_confirmed_booking_driver: {
        Args: { p_booking_id: string };
        Returns: boolean;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

/* ------------------------------------------------------------------ */
/* Convenience aliases                                                 */
/* ------------------------------------------------------------------ */

export type TableName = keyof Database['public']['Tables'];

export type Tables<T extends TableName> = Database['public']['Tables'][T]['Row'];
export type TablesInsert<T extends TableName> = Database['public']['Tables'][T]['Insert'];
export type TablesUpdate<T extends TableName> = Database['public']['Tables'][T]['Update'];

export type Profile = Tables<'profiles'>;
export type Charger = Tables<'chargers'>;
export type Booking = Tables<'bookings'>;
export type Offer = Tables<'offers'>;
export type ChargingSession = Tables<'charging_sessions'>;
export type Transaction = Tables<'transactions'>;
