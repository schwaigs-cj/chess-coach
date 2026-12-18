-- Explicit Data API access, so the app works whether or not the project
-- grants access to new tables automatically. Row-level security still
-- decides which rows each signed-in user can see or change.

grant select, insert, update, delete
  on public.profiles, public.linked_accounts, public.games, public.game_analyses
  to authenticated;

-- Written only by the coach function; players read their own rows.
grant select on public.coach_usage, public.coach_analysis to authenticated;
grant all on public.coach_usage, public.coach_analysis to service_role;
grant all
  on public.profiles, public.linked_accounts, public.games, public.game_analyses
  to service_role;
