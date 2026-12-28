-- Hayes Auto: aja tämä koko tiedosto Supabase SQL Editorissa.
-- Ensimmäisen kirjautumisen jälkeen lisää oma käyttäjäsi adminiksi:
-- UPDATE public.profiles SET role = 'admin' WHERE id = 'OMA_AUTH_USER_UUID';

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  discord_name text,
  character_name text,
  role text not null default 'pending' check (role in ('pending','employee','admin')),
  application_status text not null default 'not_submitted' check (application_status in ('not_submitted','pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(id),
  employee_name text not null,
  character_name text not null,
  vehicle text,
  plate text,
  work text not null,
  amount numeric(12,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);

-- Ylläpitäjäksi lasketaan myös toimitusjohtaja sekä erikseen määritetty pääkäyttäjä.
create or replace function public.is_hayes_admin()
returns boolean language sql stable security definer set search_path = public
as $
  select auth.uid() = '0f11ae56-bc1f-4607-9ac5-a1072ccd71db'::uuid
    or exists(select 1 from public.profiles where id = auth.uid() and role in ('admin','toimitusjohtaja'));
$;

create or replace function public.is_hayes_employee()
returns boolean language sql stable security definer set search_path = public
as $
  select exists(
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('employee','admin','harjoittelija','mekaanikko','kokenut','vara_toimitusjohtaja','toimitusjohtaja')
  );
$;

-- Salli kaikki sivustolla käytössä olevat roolit myös tietokannan tarkistuksessa.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('pending','employee','admin','harjoittelija','mekaanikko','kokenut','vara_toimitusjohtaja','toimitusjohtaja'));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles(id, discord_name)
  values(new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', 'Discord-käyttäjä'))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_hayes on auth.users;
create trigger on_auth_user_created_hayes after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.applications enable row level security;
alter table public.invoices enable row level security;

drop policy if exists "profile read self or admin" on public.profiles;
create policy "profile read self or admin" on public.profiles for select to authenticated
using (id = auth.uid() or public.is_hayes_admin());
drop policy if exists "profile update self safe" on public.profiles;
create policy "profile update self safe" on public.profiles for update to authenticated
using (id = auth.uid() or public.is_hayes_admin())
with check ((id = auth.uid() and role = (select p.role from public.profiles p where p.id = auth.uid())) or public.is_hayes_admin());
drop policy if exists "profile admin update" on public.profiles;
-- Admin updates are covered by the policy above.

drop policy if exists "application submit own" on public.applications;
create policy "application submit own" on public.applications for insert to authenticated
with check (user_id = auth.uid() and status = 'pending');
drop policy if exists "application read own or admin" on public.applications;
create policy "application read own or admin" on public.applications for select to authenticated
using (user_id = auth.uid() or public.is_hayes_admin());
drop policy if exists "application admin update" on public.applications;
create policy "application admin update" on public.applications for update to authenticated
using (public.is_hayes_admin()) with check (public.is_hayes_admin());

drop policy if exists "approved read invoices" on public.invoices;
create policy "approved read invoices" on public.invoices for select to authenticated
using (public.is_hayes_employee());
drop policy if exists "approved create own invoices" on public.invoices;
create policy "approved create own invoices" on public.invoices for insert to authenticated
with check (created_by = auth.uid() and public.is_hayes_employee());
drop policy if exists "admin update invoices" on public.invoices;
create policy "admin update invoices" on public.invoices for update to authenticated
using (public.is_hayes_admin()) with check (public.is_hayes_admin());
drop policy if exists "admin delete invoices" on public.invoices;
create policy "admin delete invoices" on public.invoices for delete to authenticated
using (public.is_hayes_admin());

grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update on public.applications to authenticated;
grant select, insert, update, delete on public.invoices to authenticated;