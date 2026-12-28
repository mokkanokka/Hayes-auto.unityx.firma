-- Hayes Auto payroll and invoice deletion migration
-- Run this once in Supabase SQL Editor.

-- Add the requested employee roles while keeping legacy values working.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in (
    'pending','employee','admin',
    'harjoittelija','mekaanikko','kokenut',
    'vara_toimitusjohtaja','toimitusjohtaja'
  ));

-- Store the tax and commission calculation with each invoice.
alter table public.invoices
  add column if not exists tax_amount numeric(12,2),
  add column if not exists net_amount numeric(12,2),
  add column if not exists commission_rate numeric(5,2),
  add column if not exists commission_amount numeric(12,2);

-- Commission percentages can be changed only by the CEO (legacy admin role
-- is treated as the CEO so the current administrator keeps access).
create table if not exists public.commission_settings (
  role_key text primary key check (role_key in (
    'harjoittelija','mekaanikko','kokenut',
    'vara_toimitusjohtaja','toimitusjohtaja'
  )),
  percentage numeric(5,2) not null check (percentage >= 0 and percentage <= 100),
  updated_at timestamptz not null default now()
);

insert into public.commission_settings(role_key, percentage)
values
  ('harjoittelija',25),
  ('mekaanikko',30),
  ('kokenut',35),
  ('vara_toimitusjohtaja',40),
  ('toimitusjohtaja',50)
on conflict (role_key) do nothing;

create or replace function public.is_hayes_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin','toimitusjohtaja')
  );
$$;

create or replace function public.is_hayes_ceo()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin','toimitusjohtaja')
  );
$$;

create or replace function public.is_hayes_employee()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in (
        'employee','admin','harjoittelija','mekaanikko','kokenut',
        'vara_toimitusjohtaja','toimitusjohtaja'
      )
  );
$$;

alter table public.commission_settings enable row level security;

drop policy if exists "commission settings read" on public.commission_settings;
create policy "commission settings read"
on public.commission_settings for select to authenticated
using (true);

drop policy if exists "CEO insert commission settings" on public.commission_settings;
create policy "CEO insert commission settings"
on public.commission_settings for insert to authenticated
with check (public.is_hayes_ceo());

drop policy if exists "CEO update commission settings" on public.commission_settings;
create policy "CEO update commission settings"
on public.commission_settings for update to authenticated
using (public.is_hayes_ceo())
with check (public.is_hayes_ceo());

grant select, insert, update on public.commission_settings to authenticated;

-- The database, not the browser, is the source of truth for payroll math.
create or replace function public.calculate_hayes_invoice_pay()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_role_key text;
  v_rate numeric(5,2);
begin
  select role into v_role
  from public.profiles
  where id = new.created_by;

  v_role_key := case
    when v_role in ('admin','toimitusjohtaja') then 'toimitusjohtaja'
    when v_role = 'vara_toimitusjohtaja' then 'vara_toimitusjohtaja'
    when v_role = 'kokenut' then 'kokenut'
    when v_role = 'harjoittelija' then 'harjoittelija'
    else 'mekaanikko'
  end;

  select percentage into v_rate
  from public.commission_settings
  where role_key = v_role_key;

  if v_rate is null then
    v_rate := case v_role_key
      when 'harjoittelija' then 25
      when 'mekaanikko' then 30
      when 'kokenut' then 35
      when 'vara_toimitusjohtaja' then 40
      else 50
    end;
  end if;

  new.tax_amount := round(new.amount * 0.35, 2);
  new.net_amount := round(new.amount - new.tax_amount, 2);
  new.commission_rate := v_rate;
  new.commission_amount := round(new.net_amount * v_rate / 100, 2);
  return new;
end;
$$;

drop trigger if exists calculate_hayes_invoice_pay on public.invoices;
create trigger calculate_hayes_invoice_pay
before insert or update of amount, created_by
on public.invoices
for each row execute function public.calculate_hayes_invoice_pay();

-- Backfill existing invoices with the same calculation.
update public.invoices set amount = amount;

-- All approved employees may delete invoices, as requested.
drop policy if exists "admin delete invoices" on public.invoices;
drop policy if exists "approved delete invoices" on public.invoices;
create policy "approved delete invoices"
on public.invoices for delete to authenticated
using (public.is_hayes_employee());

-- Refresh the Supabase/PostgREST schema cache so the app can see the table.
notify pgrst, 'reload schema';
