---
name: ChargeShare data layer decisions
description: Why data goes through Supabase plus a Demo Mode fallback, what must stay in sync, and the user's standing scope rule about the UI shell.
---

The user wants ChargeShare's data in **their own Supabase project**. They paste SQL into the Supabase SQL Editor themselves; there is no Supabase connection from this workspace.

**Why:** the user asked for Supabase explicitly and retracted an earlier request that would have used the built-in database.

**How to apply:** do not build ChargeShare tables in the Replit Postgres database or the API server unless the user changes direction. All UI data access goes through the one data service; never call Supabase or the demo store from pages.

## Demo Mode must mirror the database rules

Demo Mode re-implements the security policies and value checks from the SQL so screens behave the same once Supabase is connected.

**How to apply:** a table change touches four places together (schema SQL, database types, Supabase backend, demo backend); a sample-charger change touches both the seed SQL and the demo seed.

## Decisions the user has not yet confirmed

- Charging sessions and transactions are read-only from the browser (no write policies); writing them is left for trusted server code. Loosen only if the user asks.
- Profiles are readable only by their owner (as the user specified), so the other party's name is not visible on chargers or bookings.
- Demo Mode starts signed out and never checks or stores passwords.

## Standing scope rule

"Do NOT change the existing UI shell or navigation." **Why:** the user asked. Additive, small indicators are fine; restructuring is not.

## Verifying SQL here

The SQL can be checked without Supabase by starting a throwaway local Postgres (initdb in /tmp) with a stand-in `auth` schema, the `anon`/`authenticated`/`service_role` roles and an `auth.uid()` that reads a session setting. Background processes do not survive between shell commands, so start the server, run every check and stop it inside one script.
