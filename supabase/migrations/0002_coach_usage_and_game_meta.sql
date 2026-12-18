-- Daily cap on AI coach requests per user, so one account can't run up the bill.

create table public.coach_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  count integer not null default 0,
  primary key (user_id, day)
);

alter table public.coach_usage enable row level security;

create policy "Users can read their own coach usage"
  on public.coach_usage for select
  using ((select auth.uid()) = user_id);

-- Counts one request for the signed-in user and reports whether it is within
-- the cap. Runs as the table owner because users have no write access.
create or replace function public.claim_coach_use(daily_cap integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  used integer;
begin
  if auth.uid() is null then
    return false;
  end if;
  insert into public.coach_usage (user_id, day, count)
  values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set count = public.coach_usage.count + 1
  returning count into used;
  return used <= daily_cap;
end;
$$;

revoke all on function public.claim_coach_use(integer) from public, anon;
grant execute on function public.claim_coach_use(integer) to authenticated;

-- Everything the app shows about an imported game (opponent, ratings, link,
-- opening name), so a game can be restored on another device as it was.
alter table public.games add column meta jsonb;
