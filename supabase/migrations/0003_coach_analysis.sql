-- The AI coach's deep analysis of a player's tendencies: one saved note per
-- user, written by the coach function and refreshed only after a batch of new
-- games. Users can read their own; only the function (service role) writes.

create table public.coach_analysis (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text not null,
  -- How many analysed games the note was based on.
  games integer not null,
  model text not null,
  created_at timestamptz not null default now()
);

alter table public.coach_analysis enable row level security;

create policy "Users can read their own coach analysis"
  on public.coach_analysis for select
  to authenticated
  using ((select auth.uid()) = user_id);
