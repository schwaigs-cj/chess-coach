-- Core per-user tables. Every table has row-level security so a signed-in
-- user can only ever read or write their own rows.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  estimated_rating integer,
  created_at timestamptz not null default now()
);

create table public.linked_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('chesscom', 'lichess')),
  username text not null,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, platform)
);

create table public.games (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source text not null check (source in ('chesscom', 'lichess', 'bot')),
  external_id text,
  pgn text not null,
  user_color text not null check (user_color in ('w', 'b')),
  result text check (result in ('win', 'loss', 'draw')),
  time_class text,
  opening_eco text,
  played_at timestamptz not null default now(),
  unique (user_id, source, external_id)
);
create index games_user_played_idx on public.games (user_id, played_at desc);

create table public.game_analyses (
  game_id uuid primary key references public.games (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  engine text not null,
  depth integer,
  accuracy numeric,
  -- One entry per move: evaluation, best move, classification.
  moves jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.linked_accounts enable row level security;
alter table public.games enable row level security;
alter table public.game_analyses enable row level security;

create policy "own profile" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "own linked accounts" on public.linked_accounts
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "own games" on public.games
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "own analyses" on public.game_analyses
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Give every new user a profile row.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
