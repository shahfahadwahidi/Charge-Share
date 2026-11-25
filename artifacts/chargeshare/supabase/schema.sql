-- =============================================================================
-- ChargeShare — Supabase schema
-- =============================================================================
-- How to use: Supabase Dashboard -> SQL Editor -> New query -> paste this whole
-- file -> Run. It is safe to run more than once.
--
-- Contents
--   1. Tables (6) with UUID keys, foreign keys, CHECK constraints, timestamps
--   2. Indexes
--   3. Helper functions used by the security policies
--   4. Trigger: create a profiles row whenever a user signs up
--   5. Row Level Security (RLS) policies
--   6. Table privileges
--
-- Money columns are in Pakistani Rupees (Rs.). Prices on chargers are per kWh.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Tables
-- -----------------------------------------------------------------------------

-- One row per signed-up user. `id` is the same UUID as the row in auth.users.
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  email       text,
  role        text not null default 'driver'
              check (role in ('driver', 'owner')),
  created_at  timestamptz not null default now()
);

-- A charger listed by an owner.
create table if not exists public.chargers (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null references public.profiles (id) on delete cascade,
  name           text not null,
  location       text not null,                      -- human-readable address / area
  latitude       double precision not null check (latitude between -90 and 90),
  longitude      double precision not null check (longitude between -180 and 180),
  power_kw       numeric(6, 2) not null check (power_kw > 0),
  connector_type text not null,                      -- e.g. 'Type 2', 'CCS2', 'CHAdeMO'
  price_per_kwh  numeric(10, 2) not null check (price_per_kwh >= 0),
  min_price      numeric(10, 2)                      -- lowest price the owner will accept
                 check (min_price is null or min_price >= 0),
  pricing_mode   text not null default 'fixed'
                 check (pricing_mode in ('fixed', 'negotiable')),
  availability   boolean not null default true,
  created_at     timestamptz not null default now(),
  constraint chargers_min_price_not_above_price
    check (min_price is null or min_price <= price_per_kwh)
);

-- A driver's request to use a charger for a time window.
create table if not exists public.bookings (
  id           uuid primary key default gen_random_uuid(),
  driver_id    uuid not null references public.profiles (id) on delete cascade,
  charger_id   uuid not null references public.chargers (id) on delete cascade,
  start_time   timestamptz not null,
  end_time     timestamptz not null,
  agreed_price numeric(10, 2) check (agreed_price is null or agreed_price >= 0),
  status       text not null default 'pending'
               check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at   timestamptz not null default now(),
  constraint bookings_end_after_start check (end_time > start_time)
);

-- A price offer (or counter-offer) made inside a booking's negotiation.
create table if not exists public.offers (
  id             uuid primary key default gen_random_uuid(),
  booking_id     uuid not null references public.bookings (id) on delete cascade,
  sender_id      uuid not null references public.profiles (id) on delete cascade,
  amount         numeric(10, 2) not null check (amount > 0),
  counter_number integer not null default 0 check (counter_number >= 0),
  status         text not null default 'pending'
                 check (status in ('pending', 'accepted', 'rejected', 'countered')),
  created_at     timestamptz not null default now()
);

-- The actual charging that happened for a booking.
create table if not exists public.charging_sessions (
  id               uuid primary key default gen_random_uuid(),
  booking_id       uuid not null references public.bookings (id) on delete cascade,
  energy_kwh       numeric(10, 3) not null default 0 check (energy_kwh >= 0),
  duration_minutes integer not null default 0 check (duration_minutes >= 0),
  total_cost       numeric(12, 2) not null default 0 check (total_cost >= 0),
  status           text not null default 'active'
                   check (status in ('active', 'completed')),
  created_at       timestamptz not null default now()
);

-- The payment for a booking, including the platform commission.
create table if not exists public.transactions (
  id             uuid primary key default gen_random_uuid(),
  booking_id     uuid not null references public.bookings (id) on delete cascade,
  amount         numeric(12, 2) not null check (amount >= 0),
  commission     numeric(12, 2) not null default 0 check (commission >= 0),
  payment_status text not null default 'pending'
                 check (payment_status in ('pending', 'completed')),
  created_at     timestamptz not null default now()
);


-- -----------------------------------------------------------------------------
-- 2. Indexes
-- -----------------------------------------------------------------------------

create index if not exists profiles_role_idx              on public.profiles (role);

create index if not exists chargers_owner_id_idx          on public.chargers (owner_id);
create index if not exists chargers_lat_lng_idx           on public.chargers (latitude, longitude);
create index if not exists chargers_available_idx         on public.chargers (availability) where availability;
create index if not exists chargers_pricing_mode_idx      on public.chargers (pricing_mode);

create index if not exists bookings_driver_id_idx         on public.bookings (driver_id);
create index if not exists bookings_charger_id_idx        on public.bookings (charger_id);
create index if not exists bookings_status_idx            on public.bookings (status);
create index if not exists bookings_start_time_idx        on public.bookings (start_time);

create index if not exists offers_booking_id_idx          on public.offers (booking_id, created_at);
create index if not exists offers_sender_id_idx           on public.offers (sender_id);

create index if not exists charging_sessions_booking_idx  on public.charging_sessions (booking_id);

create index if not exists transactions_booking_idx       on public.transactions (booking_id);
create index if not exists transactions_status_idx        on public.transactions (payment_status);


-- -----------------------------------------------------------------------------
-- 3. Helper functions used by the policies
-- -----------------------------------------------------------------------------
-- These run with the function owner's rights (SECURITY DEFINER) so a policy on
-- one table can look at another table without tripping over that table's own
-- policies. They only ever answer a yes/no question about the signed-in user.

-- Is the signed-in user the owner of this charger?
create or replace function public.is_charger_owner(p_charger_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.chargers c
    where c.id = p_charger_id
      and c.owner_id = (select auth.uid())
  );
$$;

-- Is the signed-in user part of this booking (its driver, or the charger's owner)?
create or replace function public.is_booking_participant(p_booking_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.bookings b
    join public.chargers c on c.id = b.charger_id
    where b.id = p_booking_id
      and (b.driver_id = (select auth.uid()) or c.owner_id = (select auth.uid()))
  );
$$;

-- Is the signed-in user the driver of this booking, and is the booking confirmed?
create or replace function public.is_confirmed_booking_driver(p_booking_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.bookings b
    where b.id = p_booking_id
      and b.driver_id = (select auth.uid())
      and b.status = 'confirmed'
  );
$$;

revoke execute on function public.is_charger_owner(uuid)            from public, anon;
revoke execute on function public.is_booking_participant(uuid)      from public, anon;
revoke execute on function public.is_confirmed_booking_driver(uuid) from public, anon;
grant  execute on function public.is_charger_owner(uuid)            to authenticated, service_role;
grant  execute on function public.is_booking_participant(uuid)      to authenticated, service_role;
grant  execute on function public.is_confirmed_booking_driver(uuid) to authenticated, service_role;


-- -----------------------------------------------------------------------------
-- 4. Auto-create a profile when a user signs up
-- -----------------------------------------------------------------------------
-- Reads optional sign-up metadata: { "full_name": "...", "role": "driver" | "owner" }.
-- Anything else (or no role at all) becomes a driver.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    new.email,
    case
      when new.raw_user_meta_data ->> 'role' in ('driver', 'owner')
        then new.raw_user_meta_data ->> 'role'
      else 'driver'
    end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users who signed up before this file was run get their profile now.
insert into public.profiles (id, full_name, email, role)
select
  u.id,
  nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
  u.email,
  case
    when u.raw_user_meta_data ->> 'role' in ('driver', 'owner')
      then u.raw_user_meta_data ->> 'role'
    else 'driver'
  end
from auth.users u
on conflict (id) do nothing;


-- -----------------------------------------------------------------------------
-- 5. Row Level Security
-- -----------------------------------------------------------------------------
-- With RLS on, a signed-in user can only touch rows a policy allows.
-- Visitors who are not signed in get nothing.

alter table public.profiles          enable row level security;
alter table public.chargers          enable row level security;
alter table public.bookings          enable row level security;
alter table public.offers            enable row level security;
alter table public.charging_sessions enable row level security;
alter table public.transactions      enable row level security;

-- profiles: any signed-in user can read profiles, so drivers and owners can see
-- each other's names. You can update only your own row. ------------------------
-- Note: this makes every profile column, including email, readable by any
-- signed-in user.
-- (Rows are created by the sign-up trigger, so there is no insert policy.)

drop policy if exists "profiles: read own" on public.profiles; -- older, stricter rule
drop policy if exists "profiles: signed-in users can view" on public.profiles;
create policy "profiles: signed-in users can view"
  on public.profiles for select to authenticated
  using (true);

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- chargers: any signed-in user can browse; only the owner can change theirs. ---

drop policy if exists "chargers: signed-in users can view" on public.chargers;
create policy "chargers: signed-in users can view"
  on public.chargers for select to authenticated
  using (true);

drop policy if exists "chargers: owner can insert" on public.chargers;
create policy "chargers: owner can insert"
  on public.chargers for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "chargers: owner can update" on public.chargers;
create policy "chargers: owner can update"
  on public.chargers for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "chargers: owner can delete" on public.chargers;
create policy "chargers: owner can delete"
  on public.chargers for delete to authenticated
  using (owner_id = (select auth.uid()));

-- bookings: visible to, and editable by, the driver and the charger's owner. ---

drop policy if exists "bookings: participants can view" on public.bookings;
create policy "bookings: participants can view"
  on public.bookings for select to authenticated
  using (
    driver_id = (select auth.uid())
    or public.is_charger_owner(charger_id)
  );

drop policy if exists "bookings: driver can create" on public.bookings;
create policy "bookings: driver can create"
  on public.bookings for insert to authenticated
  with check (driver_id = (select auth.uid()));

drop policy if exists "bookings: participants can update" on public.bookings;
create policy "bookings: participants can update"
  on public.bookings for update to authenticated
  using (
    driver_id = (select auth.uid())
    or public.is_charger_owner(charger_id)
  )
  with check (
    driver_id = (select auth.uid())
    or public.is_charger_owner(charger_id)
  );

-- offers: visible to, and editable by, both sides of the booking. --------------
-- You can only send an offer as yourself.

drop policy if exists "offers: participants can view" on public.offers;
create policy "offers: participants can view"
  on public.offers for select to authenticated
  using (public.is_booking_participant(booking_id));

drop policy if exists "offers: participants can create" on public.offers;
create policy "offers: participants can create"
  on public.offers for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and public.is_booking_participant(booking_id)
  );

drop policy if exists "offers: participants can update" on public.offers;
create policy "offers: participants can update"
  on public.offers for update to authenticated
  using (public.is_booking_participant(booking_id))
  with check (public.is_booking_participant(booking_id));

-- charging_sessions and transactions ------------------------------------------
-- Both sides of the booking can view them.
-- The DRIVER of a CONFIRMED booking can start a session, update it, and record
-- the payment, so the simulated charging session works from the browser.
--
-- Two things to know:
--   * The figures (energy, cost, amount, commission) are whatever the driver's
--     browser sends. That is fine for a simulation; real payments need trusted
--     server code instead.
--   * These rules only apply while the booking is 'confirmed'. Finish the
--     session and record the payment BEFORE marking the booking 'completed'.

drop policy if exists "charging_sessions: participants can view" on public.charging_sessions;
create policy "charging_sessions: participants can view"
  on public.charging_sessions for select to authenticated
  using (public.is_booking_participant(booking_id));

drop policy if exists "charging_sessions: driver of confirmed booking can create" on public.charging_sessions;
create policy "charging_sessions: driver of confirmed booking can create"
  on public.charging_sessions for insert to authenticated
  with check (public.is_confirmed_booking_driver(booking_id));

drop policy if exists "charging_sessions: driver of confirmed booking can update" on public.charging_sessions;
create policy "charging_sessions: driver of confirmed booking can update"
  on public.charging_sessions for update to authenticated
  using (public.is_confirmed_booking_driver(booking_id))
  with check (public.is_confirmed_booking_driver(booking_id));

drop policy if exists "transactions: participants can view" on public.transactions;
create policy "transactions: participants can view"
  on public.transactions for select to authenticated
  using (public.is_booking_participant(booking_id));

drop policy if exists "transactions: driver of confirmed booking can create" on public.transactions;
create policy "transactions: driver of confirmed booking can create"
  on public.transactions for insert to authenticated
  with check (public.is_confirmed_booking_driver(booking_id));


-- -----------------------------------------------------------------------------
-- 6. Table privileges
-- -----------------------------------------------------------------------------
-- Policies decide WHICH rows; these grants decide WHICH actions and columns are
-- possible at all. Signed-out visitors (anon) get no access to any table.
--
-- Updates are limited to the columns that are meant to change, so nobody can
-- rewrite ids, owners, drivers, senders, amounts already offered, or timestamps.

revoke all on
  public.profiles,
  public.chargers,
  public.bookings,
  public.offers,
  public.charging_sessions,
  public.transactions
from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, role) on public.profiles to authenticated;

grant select, insert, delete on public.chargers to authenticated;
grant update (name, location, latitude, longitude, power_kw, connector_type,
              price_per_kwh, min_price, pricing_mode, availability)
  on public.chargers to authenticated;

grant select, insert on public.bookings to authenticated;
grant update (start_time, end_time, agreed_price, status)
  on public.bookings to authenticated;

grant select, insert on public.offers to authenticated;
grant update (status) on public.offers to authenticated;

grant select, insert on public.charging_sessions to authenticated;
grant update (energy_kwh, duration_minutes, total_cost, status)
  on public.charging_sessions to authenticated;

grant select, insert on public.transactions to authenticated;

grant all on
  public.profiles,
  public.chargers,
  public.bookings,
  public.offers,
  public.charging_sessions,
  public.transactions
to service_role;
