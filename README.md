# Sabil Al-Khair - Kahlan سبيل الخير-كحلا…

## Supabase setup

1. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the Supabase project API settings.
2. Run `supabase/setup.sql` in the Supabase SQL editor. It creates the six standard tables (`donations`, `phases`, `news`, `media`, `settings`, `ticker`) and the `daily_visits` counter, adds a `data` JSONB column to those tables and an existing `stages` table, and installs the `project_save` RPC used for safe insert/update/upsert operations. The daily-visits RPC increments the server's current date and returns `today_visits` and `total_visits`. The `project_save` RPC keeps real table columns as columns and merges additional fields into `data`. It also enables public reads and Realtime change events and applies admin-only write and upload policies.
4. Create an admin user in Supabase Auth, then set its `app_metadata.role` to `admin` using the SQL example at the bottom of `supabase/setup.sql`. Sign out and back in so the role is included in the access token.
5. Ensure data and existing image objects have been imported to Supabase. Legacy Whacka image URLs are rewritten to the configured Supabase host; the objects themselves must exist in the `app-images` bucket.

The public site reads directly from Supabase. The `#/admin` screen signs in with Supabase Auth, and database RLS is the security boundary for writes. Never put a `service_role` key in a browser environment file.

## Local data export

The original export's `data/`, `files/`, and `people/` folders contain donor, account, and stored-file records. They are intentionally excluded from this public source repository. Import those local files into Supabase using a private transfer before relying on the live app, and do not publish them.

## Build

Run `npm ci`, then `npm run build` from this folder.
