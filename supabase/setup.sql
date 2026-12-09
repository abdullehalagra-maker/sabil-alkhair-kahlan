create or replace function public.is_project_admin()
returns boolean
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role' = 'admin', false)
$$;

grant execute on function public.is_project_admin() to authenticated;

drop function if exists public.increment_daily_visit(boolean);
drop function if exists public.increment_daily_visit();
do $$
begin
  if to_regclass('public.daily_visits') is not null then
    execute 'drop policy if exists daily_visits_public_read on public.daily_visits';
    execute 'revoke all on table public.daily_visits from public, anon, authenticated';
  end if;
end
$$;

create table if not exists public.site_counter (
  id integer primary key check (id = 1),
  total_visits bigint not null default 0 check (total_visits >= 0)
);

alter table public.site_counter enable row level security;
revoke all on table public.site_counter from public, anon, authenticated;

drop policy if exists site_counter_public_read on public.site_counter;
create policy site_counter_public_read on public.site_counter
for select to anon, authenticated
using (true);
grant select on public.site_counter to anon, authenticated;

insert into public.site_counter (id, total_visits)
values (1, 0)
on conflict (id) do nothing;

drop function if exists public.increment_total_visits();
create function public.increment_total_visits()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_total bigint;
begin
  insert into public.site_counter as saved (id, total_visits)
  values (1, 1)
  on conflict (id) do update
    set total_visits = saved.total_visits + excluded.total_visits
  returning total_visits into current_total;

  return current_total;
end
$$;

revoke all on function public.increment_total_visits() from public;
grant execute on function public.increment_total_visits() to anon, authenticated;

create table if not exists public.donations (
  id text primary key default gen_random_uuid()::text,
  data jsonb not null default '{}'::jsonb,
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
  donor_phone text not null default '',
  is_delivered boolean not null default false,
  delivered_at timestamptz default null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.donations
  add column if not exists donor_phone text not null default '',
  add column if not exists is_delivered boolean not null default false,
  add column if not exists delivered_at timestamptz default null;

update public.donations
set donor_phone = coalesce(nullif(donor_phone, ''), data ->> 'donor_phone', ''),
    data = data - 'donor_phone'
where data ? 'donor_phone';

update public.donations set donor_phone = '' where donor_phone is null;
alter table public.donations
  alter column donor_phone set default '',
  alter column donor_phone set not null;

create table if not exists public.donations_public (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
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
  is_delivered boolean not null default false,
  delivered_at timestamptz default null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.donations_public enable row level security;
revoke all on public.donations_public from public, anon, authenticated;
drop policy if exists project_public_read on public.donations_public;
create policy project_public_read on public.donations_public
for select to anon, authenticated using (true);

create or replace function public.extract_donation_phone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.data ? 'donor_phone' then
    new.donor_phone = coalesce(nullif(new.donor_phone, ''), new.data ->> 'donor_phone', '');
    new.data = new.data - 'donor_phone';
  end if;
  return new;
end
$$;

create or replace function public.sync_donation_public()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.donations_public where id = old.id;
    return old;
  end if;

  insert into public.donations_public (
    id, data, display_mode, donor_name, via_name, phrase, is_anonymous,
    amount, currency, phase_id, date, in_kind, is_delivered, delivered_at,
    created_at, updated_at
  ) values (
    new.id, coalesce(new.data, '{}'::jsonb) - 'donor_phone', new.display_mode,
    new.donor_name, new.via_name, new.phrase, new.is_anonymous, new.amount,
    new.currency, new.phase_id, new.date, new.in_kind, new.is_delivered,
    new.delivered_at, new.created_at, new.updated_at
  )
  on conflict (id) do update set
    data = excluded.data,
    display_mode = excluded.display_mode,
    donor_name = excluded.donor_name,
    via_name = excluded.via_name,
    phrase = excluded.phrase,
    is_anonymous = excluded.is_anonymous,
    amount = excluded.amount,
    currency = excluded.currency,
    phase_id = excluded.phase_id,
    date = excluded.date,
    in_kind = excluded.in_kind,
    is_delivered = excluded.is_delivered,
    delivered_at = excluded.delivered_at,
    created_at = excluded.created_at,
    updated_at = excluded.updated_at;
  return new;
end
$$;

drop trigger if exists donations_public_sync on public.donations;
drop trigger if exists donations_extract_phone on public.donations;
create trigger donations_extract_phone
before insert or update on public.donations
for each row execute function public.extract_donation_phone();

create trigger donations_public_sync
after insert or update or delete on public.donations
for each row execute function public.sync_donation_public();

insert into public.donations_public (
  id, data, display_mode, donor_name, via_name, phrase, is_anonymous,
  amount, currency, phase_id, date, in_kind, is_delivered, delivered_at,
  created_at, updated_at
)
select
  id, coalesce(data, '{}'::jsonb) - 'donor_phone', display_mode, donor_name,
  via_name, phrase, is_anonymous, amount, currency, phase_id, date, in_kind,
  is_delivered, delivered_at, created_at, updated_at
from public.donations
on conflict (id) do update set
  data = excluded.data,
  display_mode = excluded.display_mode,
  donor_name = excluded.donor_name,
  via_name = excluded.via_name,
  phrase = excluded.phrase,
  is_anonymous = excluded.is_anonymous,
  amount = excluded.amount,
  currency = excluded.currency,
  phase_id = excluded.phase_id,
  date = excluded.date,
  in_kind = excluded.in_kind,
  is_delivered = excluded.is_delivered,
  delivered_at = excluded.delivered_at,
  created_at = excluded.created_at,
  updated_at = excluded.updated_at;

create or replace function public.project_donation_contacts(p_donation_ids text[])
returns table (donation_id text, donor_phone text)
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if not public.is_project_admin() then
    raise exception 'Only project administrators may read donor contact details';
  end if;
  return query
    select donations.id, donations.donor_phone
    from public.donations
    where donations.id = any(coalesce(p_donation_ids, array[]::text[]));
end
$$;

revoke all on function public.sync_donation_public() from public, anon, authenticated;
revoke all on function public.extract_donation_phone() from public, anon, authenticated;
revoke all on function public.project_donation_contacts(text[]) from public, anon;
grant execute on function public.project_donation_contacts(text[]) to authenticated;

create table if not exists public.phases (
  id text primary key default gen_random_uuid()::text,
  data jsonb not null default '{}'::jsonb,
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
  work_progress numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.phases
  add column if not exists work_progress numeric not null default 0;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.phases'::regclass
      and conname = 'phases_work_progress_range'
  ) then
    alter table public.phases
      add constraint phases_work_progress_range check (work_progress between 0 and 100);
  end if;
end
$$;

create table if not exists public.news (
  id text primary key default gen_random_uuid()::text,
  data jsonb not null default '{}'::jsonb,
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
  data jsonb not null default '{}'::jsonb,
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
  data jsonb not null default '{}'::jsonb,
  sar_rate numeric not null default 145,
  accounts jsonb not null default '[]'::jsonb,
  notes text not null default '',
  whatsapp text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ticker (
  id text primary key default gen_random_uuid()::text,
  data jsonb not null default '{}'::jsonb,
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
  foreach table_name in array array['donations', 'media', 'news', 'phases', 'settings', 'stages', 'ticker'] loop
    if to_regclass(format('public.%I', table_name)) is not null then
      execute format(
        'alter table public.%I add column if not exists data jsonb not null default %L::jsonb',
        table_name,
        '{}'
      );
    end if;
  end loop;
end
$$;

create or replace function public.project_save(p_table text, p_records jsonb, p_mode text default 'upsert')
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  input_row jsonb;
  known_fields jsonb;
  extra_fields jsonb;
  record_data jsonb;
  record_payload jsonb;
  column_names text;
  selected_values text;
  insert_updates text;
  update_assignments text;
  query_text text;
  saved_row jsonb;
  saved_rows jsonb := '[]'::jsonb;
begin
  if p_table is null or p_table not in ('donations', 'media', 'news', 'phases', 'settings', 'stages', 'ticker') then
    raise exception 'Unsupported project table: %', p_table;
  end if;
  if p_mode is null or p_mode not in ('insert', 'update', 'upsert') then
    raise exception 'Unsupported project save mode: %', p_mode;
  end if;
  if p_records is null or jsonb_typeof(p_records) not in ('array', 'object') then
    raise exception 'Project records must be a JSON object or array of objects';
  end if;
  if to_regclass(format('public.%I', p_table)) is null then
    raise exception 'Project table does not exist: %', p_table;
  end if;

  for input_row in
    select value
    from jsonb_array_elements(
      case jsonb_typeof(p_records)
        when 'array' then p_records
        else jsonb_build_array(p_records)
      end
    ) as records(value)
  loop
      if jsonb_typeof(input_row) <> 'object' then
        raise exception 'Each project record must be a JSON object';
      end if;
      if p_mode = 'update' and not (input_row ? 'id') then
        raise exception 'Project updates require an id';
      end if;

      select coalesce(jsonb_object_agg(fields.key, fields.value), '{}'::jsonb)
      into known_fields
      from jsonb_each(input_row) as fields(key, value)
      where fields.key <> 'data'
        and exists (
          select 1
          from information_schema.columns as schema_columns
          where schema_columns.table_schema = 'public'
            and schema_columns.table_name = p_table
            and schema_columns.column_name = fields.key
        );

      select coalesce(jsonb_object_agg(fields.key, fields.value), '{}'::jsonb)
      into extra_fields
      from jsonb_each(input_row) as fields(key, value)
      where fields.key <> 'data'
        and not exists (
          select 1
          from information_schema.columns as schema_columns
          where schema_columns.table_schema = 'public'
            and schema_columns.table_name = p_table
            and schema_columns.column_name = fields.key
        );

      if not exists (
        select 1
        from information_schema.columns as schema_columns
        where schema_columns.table_schema = 'public'
          and schema_columns.table_name = p_table
          and schema_columns.column_name = 'data'
      ) then
        raise exception 'Project table % is missing the data column; run setup.sql first', p_table;
      end if;

      record_data := case
        when jsonb_typeof(input_row -> 'data') = 'object' then input_row -> 'data'
        else '{}'::jsonb
      end || extra_fields;
      record_payload := known_fields || jsonb_build_object('data', record_data);

      select
        string_agg(format('%I', schema_columns.column_name), ', ' order by schema_columns.ordinal_position),
        string_agg(format('incoming.%I', schema_columns.column_name), ', ' order by schema_columns.ordinal_position),
        string_agg(
          case
            when schema_columns.column_name = 'data'
              then format('data = coalesce(saved.data, %L::jsonb) || excluded.data', '{}')
            else format('%I = excluded.%I', schema_columns.column_name, schema_columns.column_name)
          end,
          ', ' order by schema_columns.ordinal_position
        ) filter (where schema_columns.column_name <> 'id'),
        string_agg(
          case
            when schema_columns.column_name = 'data'
              then format('data = coalesce(saved.data, %L::jsonb) || incoming.data', '{}')
            else format('%I = incoming.%I', schema_columns.column_name, schema_columns.column_name)
          end,
          ', ' order by schema_columns.ordinal_position
        ) filter (where schema_columns.column_name <> 'id')
      into column_names, selected_values, insert_updates, update_assignments
      from information_schema.columns as schema_columns
      where schema_columns.table_schema = 'public'
        and schema_columns.table_name = p_table
        and (
          schema_columns.column_name = 'data'
          or record_payload ? schema_columns.column_name
        );

      if p_mode = 'update' then
        query_text := format(
          'update public.%I as saved set %s from jsonb_populate_record(null::public.%I, $1) as incoming where saved.id = incoming.id returning to_jsonb(saved)',
          p_table,
          update_assignments,
          p_table
        );
      else
        query_text := format(
          'insert into public.%I as saved (%s) select %s from jsonb_populate_record(null::public.%I, $1) as incoming%s returning to_jsonb(saved)',
          p_table,
          column_names,
          selected_values,
          p_table,
          case
            when p_mode = 'upsert'
              then format(' on conflict (id) do update set %s', insert_updates)
            else ''
          end
        );
      end if;

      execute query_text into saved_row using record_payload;
      saved_rows := saved_rows || jsonb_build_array(saved_row);
  end loop;

  return saved_rows;
end
$$;

revoke all on function public.project_save(text, jsonb, text) from public;
grant execute on function public.project_save(text, jsonb, text) to authenticated;

do $$
declare
  table_name text;
  policy_name text;
begin
  foreach table_name in array array['donations', 'media', 'news', 'phases', 'settings', 'stages', 'ticker'] loop
    if to_regclass(format('public.%I', table_name)) is not null then
      execute format('alter table public.%I enable row level security', table_name);
      if table_name = 'donations' then
        for policy_name in
          select policyname from pg_policies
          where schemaname = 'public' and tablename = 'donations'
        loop
          execute format('drop policy %I on public.donations', policy_name);
        end loop;
        execute 'create policy project_donations_admin_read on public.donations for select to authenticated using (public.is_project_admin())';
        execute 'create policy project_donations_public_safe_read on public.donations for select to anon using (true)';
      else
        execute format('drop policy if exists project_public_read on public.%I', table_name);
        execute format('create policy project_public_read on public.%I for select to anon, authenticated using (true)', table_name);
      end if;
      execute format('drop policy if exists project_admin_write on public.%I', table_name);
      execute format('create policy project_admin_write on public.%I for all to authenticated using (public.is_project_admin()) with check (public.is_project_admin())', table_name);
    end if;
  end loop;
end
$$;

revoke all on public.donations from public, anon, authenticated;
grant select on public.donations to authenticated;
grant select (
  id, data, display_mode, donor_name, via_name, phrase, is_anonymous,
  amount, currency, phase_id, date, in_kind, is_delivered, delivered_at,
  created_at, updated_at
) on public.donations to anon;
grant select on public.donations_public to anon, authenticated;
grant select on public.phases, public.news, public.media, public.settings, public.ticker to anon, authenticated;
grant insert, update, delete on public.donations, public.phases, public.news, public.media, public.settings, public.ticker to authenticated;

do $$
begin
  if to_regclass('public.stages') is not null then
    execute 'grant select on public.stages to anon, authenticated';
    execute 'grant insert, update, delete on public.stages to authenticated';
  end if;
end
$$;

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
  if exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'donations'
  ) then
    execute 'alter publication supabase_realtime drop table public.donations';
  end if;

  foreach table_name in array array['donations_public', 'phases', 'news', 'media', 'settings', 'stages', 'ticker'] loop
    if to_regclass(format('public.%I', table_name)) is not null and not exists (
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

notify pgrst, 'reload schema';

-- After creating the Supabase Auth user, replace the email and run this as a project administrator:
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
-- where email = 'admin@example.com';