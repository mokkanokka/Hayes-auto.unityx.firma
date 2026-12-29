-- Discord-profiilikuvien tallennus Hayes Auto -profiileihin
alter table public.profiles add column if not exists discord_avatar_url text;
