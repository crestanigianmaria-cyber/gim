-- G-Fit · Gym & Chef Cloud Schema (Supabase Postgres)
-- Esegui questo script nell'SQL Editor del tuo progetto Supabase.

create table if not exists public.user_app_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_app_state enable row level security;

create policy "Users can view their own app state"
  on public.user_app_state
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own app state"
  on public.user_app_state
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own app state"
  on public.user_app_state
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Normalized tables for historical analytics & easy SQL queries
create table if not exists public.workout_logs (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  microcycle_id text not null,
  session_id text not null,
  session_title text not null,
  completed_at timestamptz not null,
  duration_minutes integer not null default 0,
  total_tonnage numeric not null default 0,
  difficulty integer,
  notes text,
  payload jsonb not null default '{}'::jsonb,
  primary key (user_id, id)
);

alter table public.workout_logs enable row level security;

create policy "Users manage own workout logs"
  on public.workout_logs
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.macro_days (
  date text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id text not null,
  protein numeric not null default 0,
  carbs numeric not null default 0,
  fat numeric not null default 0,
  kcal numeric not null default 0,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

alter table public.macro_days enable row level security;

create policy "Users manage own macro days"
  on public.macro_days
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
