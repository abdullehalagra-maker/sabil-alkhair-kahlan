# Sabil Al-Khair - Kahlan سبيل الخير-كحلا…

## Supabase setup

1. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the Supabase project API settings.
2. Run `supabase/setup.sql` in the Supabase SQL editor. It creates the standard tables and RPCs, adds missing columns to existing tables, and applies the required RLS and Realtime policies. Donation contact numbers are kept in the admin-readable `donations` table; the public site reads a synchronized `donations_public` table that excludes phone numbers. If that mirror is unavailable, the client falls back to explicitly granted safe `donations` columns without `donor_phone`. Re-run this script on existing projects to install the public mirror and the admin-only contact lookup.
4. Create an admin user in Supabase Auth, then set its `app_metadata.role` to `admin` using the SQL example at the bottom of `supabase/setup.sql`. Sign out and back in so the role is included in the access token.
5. Ensure data and existing image objects have been imported to Supabase. Legacy Whacka image URLs are rewritten to the configured Supabase host; the objects themselves must exist in the `app-images` bucket.

The public site reads public data from Supabase. Donor contact numbers are available only to project administrators through an RLS-protected lookup. The `#/admin` screen signs in with Supabase Auth, and database RLS is the security boundary for writes and private contact data. Never put a `service_role` key in a browser environment file.

## Local data export

The original export's `data/`, `files/`, and `people/` folders contain donor, account, and stored-file records. They are intentionally excluded from this public source repository. Import those local files into Supabase using a private transfer before relying on the live app, and do not publish them.

## Build

Run `npm ci`, then `npm run build` from this folder.
