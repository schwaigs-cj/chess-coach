-- Natural coach voice (Google Cloud Text-to-Speech) usage limits.
--
-- Two guards, both checked before any speech is generated:
-- - each signed-in player gets a daily number of spoken lines, and
-- - the whole app stops using the cloud voice for the month once it nears
--   Google's free monthly character allowance, so the bill stays at zero.
-- When either guard says no, the app quietly falls back to the device voice.

create table public.voice_usage_daily (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  lines integer not null default 0,
  primary key (user_id, day)
);

create table public.voice_usage_monthly (
  month date primary key,
  chars bigint not null default 0
);

alter table public.voice_usage_daily enable row level security;
alter table public.voice_usage_monthly enable row level security;

create policy "Users can read their own voice usage"
  on public.voice_usage_daily for select
  using ((select auth.uid()) = user_id);

-- Counts one spoken line of `chars` characters for the signed-in player and
-- reports whether both guards allow it. Runs as the table owner because
-- players have no write access to either table.
create or replace function public.claim_voice_line(chars integer, daily_lines integer, monthly_chars bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  used_lines integer;
  used_chars bigint;
  this_month date := date_trunc('month', current_date)::date;
begin
  if auth.uid() is null or chars <= 0 then
    return false;
  end if;

  select m.chars into used_chars from public.voice_usage_monthly m where m.month = this_month;
  if coalesce(used_chars, 0) + chars > monthly_chars then
    return false;
  end if;

  insert into public.voice_usage_daily (user_id, day, lines)
  values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set lines = public.voice_usage_daily.lines + 1
  returning lines into used_lines;
  if used_lines > daily_lines then
    return false;
  end if;

  insert into public.voice_usage_monthly (month, chars)
  values (this_month, chars)
  on conflict (month) do update set chars = public.voice_usage_monthly.chars + excluded.chars;
  return true;
end;
$$;

revoke all on function public.claim_voice_line(integer, integer, bigint) from public, anon;
grant execute on function public.claim_voice_line(integer, integer, bigint) to authenticated;

-- Explicit Data API access, as in 0004: players read their own daily count;
-- the monthly total is only touched by the function above.
grant select on public.voice_usage_daily to authenticated;
grant all on public.voice_usage_daily, public.voice_usage_monthly to service_role;
