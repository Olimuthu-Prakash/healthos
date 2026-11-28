-- Run this in the Supabase SQL editor for per-account HealthOS cloud sync.
-- Row Level Security ensures each signed-in owner can access only their own row.
create table if not exists public.healthos_user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.healthos_user_data enable row level security;
revoke all on table public.healthos_user_data from anon;
grant select, insert, update, delete on table public.healthos_user_data to authenticated;

drop policy if exists "owners can read their own HealthOS data" on public.healthos_user_data;
create policy "owners can read their own HealthOS data"
  on public.healthos_user_data for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "owners can insert their own HealthOS data" on public.healthos_user_data;
create policy "owners can insert their own HealthOS data"
  on public.healthos_user_data for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "owners can update their own HealthOS data" on public.healthos_user_data;
create policy "owners can update their own HealthOS data"
  on public.healthos_user_data for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "owners can delete their own HealthOS data" on public.healthos_user_data;
create policy "owners can delete their own HealthOS data"
  on public.healthos_user_data for delete to authenticated
  using ((select auth.uid()) = user_id);
