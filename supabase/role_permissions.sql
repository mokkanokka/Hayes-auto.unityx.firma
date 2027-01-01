create table if not exists public.role_permissions (
  role_key text primary key,
  permissions jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.role_permissions enable row level security;
drop policy if exists "Authenticated users can read role permissions" on public.role_permissions;
create policy "Authenticated users can read role permissions"
on public.role_permissions for select to authenticated using (true);
drop policy if exists "Directors can manage role permissions" on public.role_permissions;
create policy "Directors can manage role permissions"
on public.role_permissions for all to authenticated
using (
  auth.uid() = '0f11ae56-bc1f-4607-9ac5-a1072ccd71db'::uuid
  or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'toimitusjohtaja')
)
with check (
  auth.uid() = '0f11ae56-bc1f-4607-9ac5-a1072ccd71db'::uuid
  or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'toimitusjohtaja')
);
insert into public.role_permissions(role_key,permissions) values
('harjoittelija','{}'),('mekaanikko','{}'),('kokenut','{}'),
('vara_toimitusjohtaja','{"admin_panel":true,"raffles":true}'),
('toimitusjohtaja','{"admin_panel":true,"home":true,"payroll":true,"raffles":true,"prices":true,"statistics":true,"applications":true,"employees":true,"commissions":true,"weekly_targets":true,"notices":true,"activity":true}'),
('admin','{"admin_panel":true,"home":true,"payroll":true,"raffles":true,"prices":true,"statistics":true,"applications":true,"employees":true,"commissions":true,"weekly_targets":true,"notices":true,"activity":true}')
on conflict (role_key) do nothing;
