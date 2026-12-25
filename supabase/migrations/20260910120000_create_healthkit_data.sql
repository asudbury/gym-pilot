create extension if not exists pgcrypto;

create table if not exists public.healthkit_data (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device text null,
  recorded_at timestamptz not null,
  steps text null,
  heart_rate text null,
  active_energy text null,
  created_at timestamptz not null default now()
);

create index if not exists healthkit_data_user_id_recorded_at_idx
  on public.healthkit_data (user_id, recorded_at desc);

alter table public.healthkit_data enable row level security;

-- Postgres has no "create policy if not exists", so drop first to stay re-runnable
drop policy if exists "authenticated users can insert their own healthkit data"
  on public.healthkit_data;
create policy "authenticated users can insert their own healthkit data"
  on public.healthkit_data
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "authenticated users can read their own healthkit data"
  on public.healthkit_data;
create policy "authenticated users can read their own healthkit data"
  on public.healthkit_data
  for select
  to authenticated
  using (auth.uid() = user_id);

grant select, insert on public.healthkit_data to authenticated;
