create table if not exists public.service_catalog (
 id uuid primary key default gen_random_uuid(),
 name text not null unique,
 price numeric(12,2) not null default 0 check (price >= 0),
 active boolean not null default true,
 sort_order integer not null default 0,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
insert into public.service_catalog(name,price,sort_order) values
 ('Tappiviri',165000,1),('Alavalot',20000,2),('Xenon',8000,3),
 ('Ulkoiset',6000,4),('Värinvaihto',4000,5),('NOS',3000,6),('Vittuilu bonus',10000,7)
on conflict (name) do nothing;
create or replace function public.can_manage_hayes_service_catalog()
returns boolean language sql stable security definer set search_path = public
as $$
 select auth.uid() = '0f11ae56-bc1f-4607-9ac5-a1072ccd71db'::uuid
 or exists (select 1 from public.profiles where id=auth.uid() and role in ('admin','toimitusjohtaja'));
$$;
alter table public.service_catalog enable row level security;
drop policy if exists "service catalog read" on public.service_catalog;
create policy "service catalog read" on public.service_catalog for select to authenticated using (true);
drop policy if exists "service catalog insert by executives" on public.service_catalog;
create policy "service catalog insert by executives" on public.service_catalog for insert to authenticated with check (public.can_manage_hayes_service_catalog());
drop policy if exists "service catalog update by executives" on public.service_catalog;
create policy "service catalog update by executives" on public.service_catalog for update to authenticated using (public.can_manage_hayes_service_catalog()) with check (public.can_manage_hayes_service_catalog());
grant select,insert,update on public.service_catalog to authenticated;
notify pgrst, 'reload schema';