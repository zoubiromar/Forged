-- Forge: one synced copy of each athlete's progress (settings, logged workouts, deleted-workout markers).
-- The in-progress workout never leaves the phone. Passwords live in Supabase Auth, never here.
-- Safe to run again: every statement replaces what an earlier run created.

create table if not exists public.forge_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null,
  -- Bumped by every save; a save that names a stale version is rejected so the app re-merges instead of overwriting.
  version bigint not null default 1 check (version > 0),
  updated_at timestamptz not null default now()
);

alter table public.forge_state enable row level security;

drop policy if exists forge_state_select on public.forge_state;
create policy forge_state_select on public.forge_state
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists forge_state_insert on public.forge_state;
create policy forge_state_insert on public.forge_state
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists forge_state_update on public.forge_state;
create policy forge_state_update on public.forge_state
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Supabase grants every privilege on new tables to anon and authenticated; keep only what the app uses. There is no
-- delete: removing a user in the dashboard removes their row.
revoke all on table public.forge_state from anon, authenticated;
grant select, insert, update on table public.forge_state to authenticated;

-- updated_at comes from the database clock, not the phone's.
create or replace function public.forge_state_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.forge_state_touch() from public, anon, authenticated;

drop trigger if exists forge_state_touch on public.forge_state;
create trigger forge_state_touch
  before insert or update on public.forge_state
  for each row execute function public.forge_state_touch();
