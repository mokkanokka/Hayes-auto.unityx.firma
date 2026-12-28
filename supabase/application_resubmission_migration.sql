-- Allow a removed employee to submit a fresh application by reusing their latest application.
-- Applicants can read only their own application and can only move a non-pending
-- application back to pending; they cannot approve themselves.

grant select, update on table public.applications to authenticated;

drop policy if exists "applicants_read_own_application" on public.applications;
create policy "applicants_read_own_application"
on public.applications for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "applicants_resubmit_own_application" on public.applications;
create policy "applicants_resubmit_own_application"
on public.applications for update to authenticated
using (auth.uid() = user_id and status <> 'pending')
with check (
  auth.uid() = user_id
  and status = 'pending'
  and reviewed_at is null
);


-- Allow the Hayes administrators and the designated superadmin to see and review every application.
drop policy if exists "applications_admin_read_all" on public.applications;
create policy "applications_admin_read_all"
on public.applications for select to authenticated
using (
  auth.uid() = '0f11ae56-bc1f-4607-9ac5-a1072ccd71db'::uuid
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('admin','toimitusjohtaja')
  )
);

drop policy if exists "applications_admin_update_all" on public.applications;
create policy "applications_admin_update_all"
on public.applications for update to authenticated
using (
  auth.uid() = '0f11ae56-bc1f-4607-9ac5-a1072ccd71db'::uuid
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('admin','toimitusjohtaja')
  )
)
with check (
  auth.uid() = '0f11ae56-bc1f-4607-9ac5-a1072ccd71db'::uuid
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('admin','toimitusjohtaja')
  )
);

notify pgrst, 'reload schema';
