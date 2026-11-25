# services

The data layer. Pages, hooks and components read and write data only through
`dataService`:

```ts
import { dataService, isDemoMode } from '@/services';

const chargers = await dataService.chargers.list({ availableOnly: true });
```

## Two backends, one contract

| | Supabase | Demo Mode |
| --- | --- | --- |
| Used when | `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (or `VITE_SUPABASE_PUBLISHABLE_KEY`) are set | those settings are missing |
| Data lives in | your Supabase project | this browser's localStorage |
| Code | `supabase/supabaseDataService.ts` | `demo/demoDataService.ts`, `demo/demoStore.ts`, `demo/demoSeed.ts` |
| Access rules | Row Level Security policies in `supabase/schema.sql` | the same rules, re-implemented in `demo/demoDataService.ts` |

`dataService.ts` holds the `DataService` contract and picks the backend once at
startup. The header shows a "Demo Mode" badge whenever the demo backend is active.

Both backends return the row types from `src/types/database.ts` and throw
`DataServiceError` (`errors.ts`) with a `code` the UI can switch on.

## Demo Mode

- Pre-seeded with 5 fictional Peshawar chargers (identical to `supabase/seed.sql`)
  and 2 accounts: `driver@chargeshare.pk` and `owner@chargeshare.pk`.
- Starts signed out, like a fresh Supabase session. Call
  `dataService.auth.signIn({ email, password })` with a demo email to sign in.
- There is no real authentication: passwords are not checked and not stored.
- `resetDemoData()` restores the starting data and signs out.

## Connecting Supabase

1. Run `supabase/schema.sql`, then `supabase/seed.sql`, in the Supabase SQL Editor
   (the seed file explains the one account it needs first).
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` and restart the app.
   Both values are public by design. Never use the service-role key here.

## Rules for changes

- A change to a table means changing `supabase/schema.sql`, `src/types/database.ts`
  and both backends together.
- A change to the sample chargers means changing `supabase/seed.sql` and
  `demo/demoSeed.ts` together.
- Any signed-in user can read profiles (names of the other side). Email is
  readable too.
- Charging sessions and transactions can be read by both sides of a booking and
  written only by the driver while the booking is `confirmed` (simulated
  charging). Finish the session and record the payment before marking the
  booking `completed`. The figures are driver-supplied, so this is not suitable
  for real payments.
