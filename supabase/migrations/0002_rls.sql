-- ============================================================================
-- 0002_rls.sql  —  Row-Level Security + helper functions + safe views
-- Run AFTER 0001_schema.sql.
--
-- Auth model: the `login` Edge Function mints a Supabase JWT with sub = player.id
-- and role = "authenticated". So auth.uid() == players.id for the logged-in user.
-- The service-role key (used by Edge Functions / scripts) BYPASSES RLS entirely,
-- which is how sync writes fixtures/results/scores.
-- ============================================================================

-- ─── Helper functions (SECURITY DEFINER so they can read regardless of RLS) ──

create or replace function public.current_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.players where id = auth.uid()), false);
$$;

-- A fixture is OPEN for predictions while it hasn't kicked off (minus buffer)
-- and isn't excluded (kicked off before the game first went live).
create or replace function public.fixture_open(f uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.fixtures fx, public.settings s
    where fx.id = f
      and fx.excluded = false
      and now() < fx.kickoff_utc - make_interval(mins => s.lock_buffer_minutes)
  );
$$;

-- A fixture is LOCKED (others' picks become visible) once it has kicked off
-- (minus buffer) OR it is excluded. Complementary to fixture_open.
create or replace function public.fixture_locked(f uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.fixtures fx, public.settings s
    where fx.id = f
      and (
        fx.excluded = true
        or now() >= fx.kickoff_utc - make_interval(mins => s.lock_buffer_minutes)
      )
  );
$$;

-- Tournament-wide picks are editable until the first Round-of-32 kickoff.
create or replace function public.tournament_picks_open()
returns boolean language sql stable security definer set search_path = public as $$
  select now() < (select tournament_picks_lock_utc from public.settings where id = 1);
$$;

-- ─── Safe public view of players (never exposes pin_hash) ────────────────────
create or replace view public.players_public as
  select id, name, is_admin from public.players;

-- ─── Enable RLS on every table ───────────────────────────────────────────────
alter table public.players                enable row level security;
alter table public.teams                  enable row level security;
alter table public.squad_players          enable row level security;
alter table public.fixtures               enable row level security;
alter table public.match_predictions      enable row level security;
alter table public.tournament_predictions enable row level security;
alter table public.match_results          enable row level security;
alter table public.tournament_results     enable row level security;
alter table public.scores                 enable row level security;
alter table public.settings               enable row level security;

-- ─── Grants. The anon role gets nothing (app is fully behind login). ─────────
grant usage on schema public to authenticated;
grant select on public.players_public to authenticated, anon;
grant select on public.teams, public.squad_players, public.fixtures,
                public.match_results, public.tournament_results,
                public.scores, public.settings to authenticated;
grant select, insert, update, delete on public.match_predictions to authenticated;
grant select, insert, update, delete on public.tournament_predictions to authenticated;
-- Admin-managed tables: writes only (reads via views / safe columns).
grant insert, update, delete on public.players to authenticated;
grant insert, update, delete on public.teams to authenticated;
grant insert, update, delete on public.match_results to authenticated;
grant update on public.fixtures to authenticated;
grant insert, update on public.tournament_results to authenticated;

-- ─── Read policies (authenticated can read shared game data) ─────────────────
create policy teams_read   on public.teams                  for select to authenticated using (true);
create policy squads_read  on public.squad_players          for select to authenticated using (true);
create policy fixtures_read on public.fixtures              for select to authenticated using (true);
create policy results_read on public.match_results          for select to authenticated using (true);
create policy tresults_read on public.tournament_results    for select to authenticated using (true);
create policy scores_read  on public.scores                 for select to authenticated using (true);
create policy settings_read on public.settings              for select to authenticated using (true);

-- ─── match_predictions: own-write while open; read own always, others' once locked
create policy mp_select on public.match_predictions for select to authenticated
  using (player_id = auth.uid() or public.fixture_locked(fixture_id));

create policy mp_insert on public.match_predictions for insert to authenticated
  with check (player_id = auth.uid() and public.fixture_open(fixture_id));

create policy mp_update on public.match_predictions for update to authenticated
  using (player_id = auth.uid() and public.fixture_open(fixture_id))
  with check (player_id = auth.uid() and public.fixture_open(fixture_id));

create policy mp_delete on public.match_predictions for delete to authenticated
  using (player_id = auth.uid() and public.fixture_open(fixture_id));

-- ─── tournament_predictions: own-write until lock; read own always, others' after lock
create policy tp_select on public.tournament_predictions for select to authenticated
  using (player_id = auth.uid() or not public.tournament_picks_open());

create policy tp_insert on public.tournament_predictions for insert to authenticated
  with check (player_id = auth.uid() and public.tournament_picks_open());

create policy tp_update on public.tournament_predictions for update to authenticated
  using (player_id = auth.uid() and public.tournament_picks_open())
  with check (player_id = auth.uid() and public.tournament_picks_open());

-- ─── Admin-only write policies (the logged-in player has is_admin = true) ────
create policy teams_admin_write on public.teams for all to authenticated
  using (public.current_is_admin()) with check (public.current_is_admin());

create policy players_admin_write on public.players for all to authenticated
  using (public.current_is_admin()) with check (public.current_is_admin());

create policy results_admin_write on public.match_results for all to authenticated
  using (public.current_is_admin()) with check (public.current_is_admin());

create policy fixtures_admin_write on public.fixtures for update to authenticated
  using (public.current_is_admin()) with check (public.current_is_admin());

create policy tresults_admin_write on public.tournament_results for all to authenticated
  using (public.current_is_admin()) with check (public.current_is_admin());
