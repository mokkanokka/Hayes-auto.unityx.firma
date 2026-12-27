-- Hayes Auto: owner-level role management for the designated account.
-- Run this once in Supabase SQL Editor.

create or replace function public.is_hayes_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() = '0f11ae56-bc1f-4607-9ac5-a1072ccd71db'::uuid;
$$;

create or replace function public.is_hayes_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_hayes_super_admin()
    or exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('admin','toimitusjohtaja')
    );
$$;

create or replace function public.is_hayes_ceo()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_hayes_super_admin()
    or exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('admin','toimitusjohtaja')
    );
$$;

create or replace function public.is_hayes_employee()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_hayes_super_admin()
    or exists (
      select 1 from public.profiles
      where id = auth.uid()
        and role in ('employee','admin','harjoittelija','mekaanikko',
                     'kokenut','vara_toimitusjohtaja','toimitusjohtaja')
    );
$$;

-- Ensure the designated account starts as an administrator.
update public.profiles
set role = 'admin', application_status = 'approved'
where id = '0f11ae56-bc1f-4607-9ac5-a1072ccd71db'::uuid;

-- Existing profile update policies use is_hayes_admin(); replacing that
-- helper grants this account permission to update any profile's role.
notify pgrst, 'reload schema';
