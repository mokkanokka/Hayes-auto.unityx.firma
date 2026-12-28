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

notify pgrst, 'reload schema';
