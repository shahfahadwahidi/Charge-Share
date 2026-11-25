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

## Access rules the user chose

- Any signed-in user can read all profiles, so drivers and owners see each other's names. **Why:** the user asked, replacing the earlier own-row-only rule. Email is exposed as a side effect; the user was told.
- Charging is **simulated from the browser**: the driver of a confirmed booking writes charging sessions and inserts transactions. **Why:** the user asked, "so our simulated charging session works from the browser". Do not move this to server code or add payment integrations unless asked.
- Those writes are allowed only while the booking is `confirmed`, so any flow must finish the session and record the payment before marking the booking `completed`.
- Booking turn order, the three-counteroffer limit, and the owner's minimum-price check are **UI-only guardrails**, not database enforcement. Overlap checks use only bookings visible to the signed-in user, so conflicts with other drivers cannot be guaranteed. **Why:** the user chose these limits for the booking flow.
- Pre-session booking cancellation is also guarded in the UI by checking that no charging-session row exists; the database policies remain unchanged. **Why:** the user explicitly kept policy changes out of the simulated-session task.

**How to apply:** disclose these limitations in booking screens; do not claim the checks are secure server enforcement or add server-side rules, policies, or triggers unless the user changes direction.

## Decisions the user has not yet confirmed

- Demo Mode starts signed out and never checks or stores passwords.

## Standing scope rule

"Do NOT change the existing UI shell or navigation." **Why:** the user asked. Additive, small indicators are fine; restructuring is not.

## Verifying SQL here

The SQL can be checked without Supabase by starting a throwaway local Postgres (initdb in /tmp) with a stand-in `auth` schema, the `anon`/`authenticated`/`service_role` roles and an `auth.uid()` that reads a session setting. Background processes do not survive between shell commands, so start the server, run every check and stop it inside one script.
