-- Securely return the application queue for Hayes administrators.
-- Run this once in the Supabase SQL Editor.
create or replace function public.get_hayes_applications()
returns table (
  id uuid,
  user_id uuid,
  message text,
  status text,
  created_at timestamptz,
  reviewed_at timestamptz,
  discord_name text,
  character_name text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (
    auth.uid() = '0f11ae56-bc1f-4607-9ac5-a1072ccd71db'::uuid
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role in ('admin','toimitusjohtaja')
    )
  ) then
    raise exception 'Ei oikeutta nähdä hakemuksia.';
  end if;

  return query
    select a.id, a.user_id, a.message, a.status, a.created_at, a.reviewed_at,
           p.discord_name, p.character_name
    from public.applications a
    left join public.profiles p on p.id = a.user_id
    order by a.created_at desc;
end;
$$;

revoke all on function public.get_hayes_applications() from public;
grant execute on function public.get_hayes_applications() to authenticated;
notify pgrst, 'reload schema';
