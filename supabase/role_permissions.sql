create table if not exists public.role_permissions (
  role_key text primary key,
  permissions jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.role_permissions enable row level security;

-- Table privileges are required in addition to the RLS policies below.
grant select, insert, update, delete on table public.role_permissions to authenticated;

drop policy if exists "Authenticated users can read role permissions" on public.role_permissions;
create policy "Authenticated users can read role permissions"
on public.role_permissions for select to authenticated using (true);

-- Security-definer helper avoids recursive RLS when checking delegated permissions.
create or replace function public.can_manage_role_permissions()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    auth.uid() = '0f11ae56-bc1f-4607-9ac5-a1072ccd71db'::uuid
    or exists (
      select 1
      from public.profiles p
      join public.role_permissions rp on rp.role_key = p.role
      where p.id = auth.uid()
        and coalesce((rp.permissions->>'manage_permissions')::boolean, false) = true
    );
$$;

revoke all on function public.can_manage_role_permissions() from public;
grant execute on function public.can_manage_role_permissions() to authenticated;

drop policy if exists "Directors can manage role permissions" on public.role_permissions;
drop policy if exists "Authorized roles can manage role permissions" on public.role_permissions;
create policy "Authorized roles can manage role permissions"
on public.role_permissions for all to authenticated
using (public.can_manage_role_permissions())
with check (public.can_manage_role_permissions());

insert into public.role_permissions(role_key,permissions) values
('harjoittelija','{}'),
('mekaanikko','{}'),
('kokenut','{}'),
('vara_toimitusjohtaja','{"admin_panel":true,"raffles":true}'),
('toimitusjohtaja','{"admin_panel":true,"home":true,"payroll":true,"raffles":true,"prices":true,"statistics":true,"applications":true,"employees":true,"commissions":true,"weekly_targets":true,"notices":true,"activity":true,"manage_permissions":true}'),
('admin','{"admin_panel":true,"home":true,"payroll":true,"raffles":true,"prices":true,"statistics":true,"applications":true,"employees":true,"commissions":true,"weekly_targets":true,"notices":true,"activity":true}')
on conflict (role_key) do nothing;

update public.role_permissions set permissions = coalesce(permissions, '{}'::jsonb) || '{"manage_permissions":true}'::jsonb, updated_at = now() where role_key = 'toimitusjohtaja';
