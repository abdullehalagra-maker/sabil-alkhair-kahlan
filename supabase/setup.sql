create or replace function public.is_project_admin()
returns boolean
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role' = 'admin', false)
$$;

grant execute on function public.is_project_admin() to authenticated;

create table if not exists public.donations (
  id text primary key default gen_random_uuid()::text,
  display_mode text not null default 'name',
  donor_name text not null default '',
  via_name text not null default '',
  phrase text not null default '',
  is_anonymous boolean not null default false,
  amount numeric not null default 0,
  currency text not null default 'YER',
  phase_id text,
  date text not null default '',
  in_kind jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.phases (
  id text primary key default gen_random_uuid()::text,
  seq text,
  title text not null default '',
  description text not null default '',
  location text not null default '',
  status text not null default 'planning',
  start_date text not null default '',
  end_date text not null default '',
  "order" numeric not null default 0,
  sort_order numeric not null default 0,
  target_yer numeric not null default 0,
  target_sar numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.news (
  id text primary key default gen_random_uuid()::text,
  title text not null default '',
  content text not null default '',
  category text not null default 'news',
  image_url text not null default '',
  date text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.media (
  id text primary key default gen_random_uuid()::text,
  url text not null default '',
  credit text not null default '',
  caption text not null default '',
  phase_id text,
  media_type text not null default 'image',
  sort_order numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.settings (
  id text primary key default 'transfer',
  sar_rate numeric not null default 145,
  accounts jsonb not null default '[]'::jsonb,
  notes text not null default '',
  whatsapp text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ticker (
  id text primary key default gen_random_uuid()::text,
  text text not null default '',
  badge text not null default 'news',
  active boolean not null default true,
  sort_order numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
declare
  table_name text;
begin
  foreach table_name in array array['donations', 'phases', 'news', 'media', 'settings', 'ticker'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('drop policy if exists project_public_read on public.%I', table_name);
    execute format('create policy project_public_read on public.%I for select to anon, authenticated using (true)', table_name);
    execute format('drop policy if exists project_admin_write on public.%I', table_name);
    execute format('create policy project_admin_write on public.%I for all to authenticated using (public.is_project_admin()) with check (public.is_project_admin())', table_name);
  end loop;
end
$$;

grant select on public.donations, public.phases, public.news, public.media, public.settings, public.ticker to anon, authenticated;
grant insert, update, delete on public.donations, public.phases, public.news, public.media, public.settings, public.ticker to authenticated;

insert into storage.buckets (id, name, public)
values ('app-images', 'app-images', true)
on conflict (id) do update set public = true;

drop policy if exists project_media_public_read on storage.objects;
create policy project_media_public_read on storage.objects
for select to anon, authenticated
using (bucket_id = 'app-images');

drop policy if exists project_media_admin_insert on storage.objects;
create policy project_media_admin_insert on storage.objects
for insert to authenticated
with check (bucket_id = 'app-images' and public.is_project_admin());

drop policy if exists project_media_admin_update on storage.objects;
create policy project_media_admin_update on storage.objects
for update to authenticated
using (bucket_id = 'app-images' and public.is_project_admin())
with check (bucket_id = 'app-images' and public.is_project_admin());

drop policy if exists project_media_admin_delete on storage.objects;
create policy project_media_admin_delete on storage.objects
for delete to authenticated
using (bucket_id = 'app-images' and public.is_project_admin());

do $$
declare
  table_name text;
begin
  foreach table_name in array array['donations', 'phases', 'news', 'media', 'settings', 'ticker'] loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = table_name
    ) then
      execute format('alter publication supabase_realtime add table public.%I', table_name);
    end if;
  end loop;
end
$$;

-- After creating the Supabase Auth user, replace the email and run this as a project administrator:
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
-- where email = 'admin@example.com';