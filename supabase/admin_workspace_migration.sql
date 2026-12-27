-- Hayes Auto: admin workspace and employee announcements
-- Self-contained role helpers, so this migration can run independently.

create or replace function public.is_hayes_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles
    where id = auth.uid() and role in ('admin','toimitusjohtaja'));
$$;

create or replace function public.is_hayes_ceo()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles
    where id = auth.uid() and role in ('admin','toimitusjohtaja'));
$$;

create or replace function public.is_hayes_employee()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles
    where id = auth.uid()
      and role in ('employee','admin','harjoittelija','mekaanikko',
                   'kokenut','vara_toimitusjohtaja','toimitusjohtaja'));
$$;


create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  created_by uuid not null references public.profiles(id),
  author_name text,
  created_at timestamptz not null default now()
);

alter table public.notices enable row level security;

drop policy if exists "approved employees read notices" on public.notices;
create policy "approved employees read notices"
on public.notices for select to authenticated
using (public.is_hayes_employee());

drop policy if exists "CEO create notices" on public.notices;
create policy "CEO create notices"
on public.notices for insert to authenticated
with check (public.is_hayes_ceo() and created_by = auth.uid());

drop policy if exists "CEO delete notices" on public.notices;
create policy "CEO delete notices"
on public.notices for delete to authenticated
using (public.is_hayes_ceo());

grant usage on schema public to authenticated;
grant select, insert, delete on public.notices to authenticated;

-- Refresh the PostgREST schema cache so the new table is visible immediately.
notify pgrst, 'reload schema';
