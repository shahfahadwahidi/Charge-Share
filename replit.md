# ChargeShare

A responsive peer-to-peer EV charging marketplace: drivers book time on a neighbour's home charger, owners earn from idle hours.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/chargeshare` — the web app (React, Vite, Tailwind, React Router)
- `artifacts/chargeshare/supabase/schema.sql` — source of truth for the database (tables, sign-up trigger, security policies); `seed.sql` — 5 sample Peshawar chargers
- `artifacts/chargeshare/src/types/database.ts` — TypeScript types matching the schema
- `artifacts/chargeshare/src/services` — data layer (`dataService.ts` contract, `supabase/` and `demo/` backends); see its README
- `artifacts/chargeshare/src/layouts/app-shell.tsx` — sidebar, mobile header, bottom tabs

## Architecture decisions

- Data lives in the user's own Supabase project, not the built-in Postgres/API server. The SQL files are pasted into the Supabase SQL Editor by hand.
- Without `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (or `VITE_SUPABASE_PUBLISHABLE_KEY`) the app runs in Demo Mode: localStorage data that follows the same access rules as the database policies.
- Pages read and write data only through `dataService`; they never touch Supabase or localStorage directly.
- Charging is simulated: the driver of a confirmed booking writes the charging session and transaction from the browser (driver-supplied figures, not suitable for real payments).
- Any signed-in user can read profiles (including email) so the two sides can see each other's names.

## Product

 Protected Driver and Owner workspaces, sign-up/sign-in, persistent profiles, a saved role switch, searchable/filterable charger listings, and charger details are live. Booking, offers, session execution, and owner management screens remain future work.

## User preferences

- Do not change the existing UI shell or navigation.
- Responsive website, not a native mobile app.
- No emojis in the UI.

## Gotchas

- A table change must update `supabase/schema.sql`, `src/types/database.ts` and both data backends together; sample chargers live in both `supabase/seed.sql` and `src/services/demo/demoSeed.ts`.
- Session and transaction writes are only allowed while the booking is `confirmed`: finish the session and record the payment before marking the booking `completed`.
- `VITE_` settings are read when the app starts or builds: restart the web workflow (and republish) after changing them. Never put the Supabase service-role key in a `VITE_` variable.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
