-- Hayes Auto: arvontojen työntekijämyynti ja toimihenkilöiden hallinta
-- Turvallinen ajaa myös aiemman arvontamigraation jälkeen.

create or replace function public.is_hayes_director()
returns boolean language sql stable security definer set search_path=public
as $$
  select auth.uid()='0f11ae56-bc1f-4607-9ac5-a1072ccd71db'::uuid
    or exists(select 1 from public.profiles where id=auth.uid() and role in ('admin','toimitusjohtaja','vara_toimitusjohtaja'));
$$;

create or replace function public.is_hayes_approved_worker()
returns boolean language sql stable security definer set search_path=public
as $$
  select auth.uid()='0f11ae56-bc1f-4607-9ac5-a1072ccd71db'::uuid
    or exists(select 1 from public.profiles where id=auth.uid()
      and role in ('admin','employee','harjoittelija','mekaanikko','kokenut','vara_toimitusjohtaja','toimitusjohtaja'));
$$;

create table if not exists public.raffles (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 80),
  sales_end_date date not null,
  created_by uuid not null references public.profiles(id),
  created_by_name text,
  created_at timestamptz not null default now(),
  winner_entry_id uuid,
  winner_name text,
  drawn_at timestamptz
);

alter table public.raffles add column if not exists sales_closed boolean not null default false;
alter table public.raffles add column if not exists ticket_price numeric(12,2) not null default 0 check (ticket_price >= 0);

create table if not exists public.raffle_entries (
  id uuid primary key default gen_random_uuid(),
  raffle_id uuid not null references public.raffles(id) on delete cascade,
  buyer_discord_name text not null check (length(trim(buyer_discord_name)) between 1 and 100),
  ticket_count integer not null check (ticket_count between 1 and 100000),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

alter table public.raffles enable row level security;
alter table public.raffle_entries enable row level security;

drop policy if exists "Directors manage raffles" on public.raffles;
drop policy if exists "Approved users read raffles" on public.raffles;
drop policy if exists "Directors manage raffle entries" on public.raffle_entries;
drop policy if exists "Approved users read raffle entries" on public.raffle_entries;
drop policy if exists "Approved workers sell raffle entries" on public.raffle_entries;

create policy "Approved users read raffles" on public.raffles
for select to authenticated using (public.is_hayes_approved_worker());

create policy "Directors manage raffles" on public.raffles
for all to authenticated using (public.is_hayes_director())
with check (public.is_hayes_director());

create policy "Approved users read raffle entries" on public.raffle_entries
for select to authenticated using (public.is_hayes_approved_worker());

create policy "Approved workers sell raffle entries" on public.raffle_entries
for insert to authenticated with check (
  public.is_hayes_approved_worker()
  and created_by=auth.uid()
  and exists(select 1 from public.raffles r where r.id=raffle_id
    and not r.sales_closed and r.winner_entry_id is null and current_date<=r.sales_end_date)
);

create policy "Directors manage raffle entries" on public.raffle_entries
for all to authenticated using (public.is_hayes_director())
with check (public.is_hayes_director());

grant select on public.raffles,public.raffle_entries to authenticated;
grant insert,update,delete on public.raffles,public.raffle_entries to authenticated;

create or replace function public.guard_hayes_raffle_entry()
returns trigger language plpgsql security definer set search_path=public
as $$
declare
  v_raffle public.raffles;
begin
  select * into v_raffle from public.raffles where id=new.raffle_id for share;
  if not found then raise exception 'Arvontaa ei löytynyt.'; end if;
  if v_raffle.winner_entry_id is not null then raise exception 'Arvonta on jo suoritettu.'; end if;
  if v_raffle.sales_closed or current_date>v_raffle.sales_end_date then
    raise exception 'Arpojen myynti on päättynyt.';
  end if;
  return new;
end;
$$;

drop trigger if exists hayes_raffle_entry_guard on public.raffle_entries;
create trigger hayes_raffle_entry_guard before insert or update on public.raffle_entries
for each row execute function public.guard_hayes_raffle_entry();

create or replace function public.add_hayes_raffle_entry(
  p_raffle_id uuid,
  p_buyer_discord_name text,
  p_ticket_count integer
)
returns public.raffle_entries
language plpgsql
security definer
set search_path=public
as $
declare
  v_raffle public.raffles;
  v_entry public.raffle_entries;
begin
  if not public.is_hayes_approved_worker() then
    raise exception 'Vain hyväksytyt työntekijät voivat kirjata arpaostoksia.';
  end if;
  if p_buyer_discord_name is null or length(trim(p_buyer_discord_name)) not between 1 and 100 then
    raise exception 'Anna ostajan Discord-nimi (1–100 merkkiä).';
  end if;
  if p_ticket_count is null or p_ticket_count not between 1 and 100000 then
    raise exception 'Arpojen määrän pitää olla 1–100 000.';
  end if;
  select * into v_raffle from public.raffles where id=p_raffle_id for update;
  if not found then raise exception 'Arvontaa ei löytynyt.'; end if;
  if v_raffle.ticket_price <= 0 then raise exception 'Arvonnalle ei ole määritetty arvan hintaa.'; end if;
  if v_raffle.winner_entry_id is not null then raise exception 'Arvonta on jo suoritettu.'; end if;
  if v_raffle.sales_closed or current_date>v_raffle.sales_end_date then
    raise exception 'Arpojen myynti on päättynyt.';
  end if;
  insert into public.raffle_entries(raffle_id,buyer_discord_name,ticket_count,created_by)
  values(p_raffle_id,trim(p_buyer_discord_name),p_ticket_count,auth.uid())
  returning * into v_entry;
  return v_entry;
end;
$;

grant execute on function public.add_hayes_raffle_entry(uuid,text,integer) to authenticated;

create or replace function public.close_hayes_raffle_sales(p_raffle_id uuid)
returns boolean language plpgsql security definer set search_path=public
as $$
declare
  v_raffle public.raffles;
begin
  if not public.is_hayes_director() then raise exception 'Vain toimihenkilöt voivat lopettaa arpojen myynnin.'; end if;
  select * into v_raffle from public.raffles where id=p_raffle_id for update;
  if not found then raise exception 'Arvontaa ei löytynyt.'; end if;
  if v_raffle.winner_entry_id is not null then raise exception 'Voittaja on jo arvottu.'; end if;
  update public.raffles set sales_closed=true where id=p_raffle_id;
  return true;
end;
$$;

create or replace function public.draw_hayes_raffle_winner(p_raffle_id uuid)
returns jsonb language plpgsql security definer set search_path=public
as $$
declare
  v_raffle public.raffles;
  v_total bigint;
  v_pick bigint;
  v_running bigint:=0;
  v_entry public.raffle_entries;
  v_item record;
begin
  if not public.is_hayes_director() then raise exception 'Vain toimihenkilöt voivat arpoa voittajan.'; end if;
  select * into v_raffle from public.raffles where id=p_raffle_id for update;
  if not found then raise exception 'Arvontaa ei löytynyt.'; end if;
  if v_raffle.winner_entry_id is not null then raise exception 'Voittaja on jo arvottu.'; end if;
  select coalesce(sum(ticket_count),0) into v_total from public.raffle_entries where raffle_id=p_raffle_id;
  if v_total<1 then raise exception 'Arvonnassa ei ole yhtään arpaa.'; end if;
  v_pick:=floor(random()*v_total)::bigint+1;
  for v_item in select * from public.raffle_entries where raffle_id=p_raffle_id order by created_at,id loop
    v_running:=v_running+v_item.ticket_count;
    if v_pick<=v_running then v_entry:=v_item; exit; end if;
  end loop;
  update public.raffles set sales_closed=true,winner_entry_id=v_entry.id,winner_name=v_entry.buyer_discord_name,drawn_at=now()
    where id=p_raffle_id returning * into v_raffle;
  return jsonb_build_object('id',v_raffle.id,'winner_entry_id',v_raffle.winner_entry_id,
    'winner_name',v_raffle.winner_name,'drawn_at',v_raffle.drawn_at,'sales_closed',v_raffle.sales_closed);
end;
$$;

grant execute on function public.close_hayes_raffle_sales(uuid) to authenticated;
grant execute on function public.draw_hayes_raffle_winner(uuid) to authenticated;
notify pgrst,'reload schema';
