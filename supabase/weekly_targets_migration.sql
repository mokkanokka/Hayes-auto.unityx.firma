-- Hayes Auto: role-specific minimum weekly billing targets
-- Run once in Supabase SQL Editor.

create table if not exists public.weekly_target_settings (
  role_key text primary key check (role_key in (
    'harjoittelija','mekaanikko','kokenut',
    'vara_toimitusjohtaja','toimitusjohtaja'
  )),
  minimum_amount numeric(12,2) not null default 500000
    check (minimum_amount >= 0),
  updated_at timestamptz not null default now()
);

insert into public.weekly_target_settings(role_key, minimum_amount)
values
  ('harjoittelija',500000),
  ('mekaanikko',500000),
  ('kokenut',500000),
  ('vara_toimitusjohtaja',500000),
  ('toimitusjohtaja',500000)
on conflict (role_key) do nothing;

create or replace function public.can_manage_hayes_weekly_targets()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() = '0f11ae56-bc1f-4607-9ac5-a1072ccd71db'::uuid
    or exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('admin','toimitusjohtaja')
    );
$$;

alter table public.weekly_target_settings enable row level security;

drop policy if exists "weekly targets read" on public.weekly_target_settings;
create policy "weekly targets read"
on public.weekly_target_settings for select to authenticated
using (true);

drop policy if exists "weekly targets insert by admins" on public.weekly_target_settings;
create policy "weekly targets insert by admins"
on public.weekly_target_settings for insert to authenticated
with check (public.can_manage_hayes_weekly_targets());

drop policy if exists "weekly targets update by admins" on public.weekly_target_settings;
create policy "weekly targets update by admins"
on public.weekly_target_settings for update to authenticated
using (public.can_manage_hayes_weekly_targets())
with check (public.can_manage_hayes_weekly_targets());

grant select, insert, update on public.weekly_target_settings to authenticated;

notify pgrst, 'reload schema';
