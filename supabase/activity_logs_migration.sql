-- Hayes Auto executive activity log
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_name text not null default 'Työntekijä',
  action text not null,
  details text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists activity_logs_created_at_idx on public.activity_logs(created_at desc);
alter table public.activity_logs enable row level security;
drop policy if exists "activity_logs_insert_own" on public.activity_logs;
create policy "activity_logs_insert_own" on public.activity_logs
for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "activity_logs_read_executives" on public.activity_logs;
create policy "activity_logs_read_executives" on public.activity_logs
for select to authenticated using (
  auth.uid() = '0f11ae56-bc1f-4607-9ac5-a1072ccd71db'::uuid
  or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin','toimitusjohtaja'))
);
