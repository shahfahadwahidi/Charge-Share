-- =============================================================================
-- ChargeShare — sample data: 5 fictional chargers in Peshawar
-- =============================================================================
-- Run AFTER schema.sql, in the Supabase SQL Editor. Safe to run more than once.
--
-- Every charger must belong to an owner, and owners are real Supabase users.
-- So before running this file, create the owner account:
--
--   Dashboard -> Authentication -> Users -> Add user
--   Email: owner@chargeshare.pk   (or change v_owner_email below)
--
-- This script then:
--   * finds that account (or, if it is missing, the oldest profile with role
--     'owner'),
--   * marks owner@chargeshare.pk as an owner if it was created as a driver,
--   * inserts the 5 chargers under it.
--
-- These chargers are made up. Names, prices and coordinates are illustrative;
-- coordinates are approximate neighbourhood centres, not real addresses.
-- The same 5 chargers are used by the app's Demo Mode
-- (src/services/demo/demoSeed.ts) — keep the two in sync.
-- =============================================================================

do $$
declare
  v_owner_email text := 'owner@chargeshare.pk';
  v_owner_id    uuid;
  v_inserted    integer;
begin
  select id into v_owner_id
  from public.profiles
  where lower(email) = lower(v_owner_email);

  if v_owner_id is not null then
    update public.profiles set role = 'owner'
    where id = v_owner_id and role <> 'owner';
  else
    select id into v_owner_id
    from public.profiles
    where role = 'owner'
    order by created_at
    limit 1;
  end if;

  if v_owner_id is null then
    raise exception
      'No owner account found. Create a user with the email % under Authentication -> Users (or edit v_owner_email at the top of seed.sql), then run this file again.',
      v_owner_email;
  end if;

  insert into public.chargers
    (id, owner_id, name, location, latitude, longitude,
     power_kw, connector_type, price_per_kwh, min_price, pricing_mode, availability)
  values
    ('c0000000-0000-4000-8000-000000000001', v_owner_id,
     'Hayatabad Phase 4 Home Charger', 'Hayatabad Phase 4, Peshawar',
     33.9790, 71.4370, 7.4, 'Type 2', 48, 45, 'negotiable', true),

    ('c0000000-0000-4000-8000-000000000002', v_owner_id,
     'University Town Driveway Charger', 'University Town, Peshawar',
     34.0006, 71.4869, 11, 'Type 2', 50, null, 'fixed', true),

    ('c0000000-0000-4000-8000-000000000003', v_owner_id,
     'Saddar Rapid Charge Bay', 'Saddar, Peshawar Cantt',
     34.0039, 71.5445, 50, 'CCS2', 60, null, 'fixed', true),

    ('c0000000-0000-4000-8000-000000000004', v_owner_id,
     'DHA Peshawar Villa Charger', 'DHA Peshawar, Nasir Bagh Road',
     34.0312, 71.4421, 22, 'Type 2', 55, 50, 'negotiable', true),

    ('c0000000-0000-4000-8000-000000000005', v_owner_id,
     'Ring Road Stopover Charger', 'Ring Road near Kohat Road, Peshawar',
     33.9767, 71.5512, 40, 'CHAdeMO', 58, 52, 'negotiable', true)
  on conflict (id) do nothing;

  get diagnostics v_inserted = row_count;
  raise notice 'ChargeShare seed: % charger(s) added for owner %.', v_inserted, v_owner_id;
end
$$;
