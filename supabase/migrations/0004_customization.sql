-- ============================================================================
-- 0004_customization.sql  —  Zumaka overhaul
-- Run AFTER 0003_functions_views.sql. Additive only.
--
-- Adds admin-customizable settings (welcome message, theme, rules notes,
-- 3D toggle, editable point values) and rewrites recompute_scores() to read
-- point values from settings.points. No Edge Function redeploy needed (the
-- sync-results function only calls the RPC).
-- ============================================================================

-- ─── Extend settings with customization columns ─────────────────────────────
alter table public.settings add column if not exists welcome_message text;
alter table public.settings add column if not exists rules_notes     text;
alter table public.settings add column if not exists accent_color    text not null default '#c8ff2e';
alter table public.settings add column if not exists theme_preset    text not null default 'lime';
alter table public.settings add column if not exists show_3d         boolean not null default true;
alter table public.settings add column if not exists points          jsonb not null default
  '{"exact":5,"outcome":2,"scorer":1,"champion":15,"golden_boot":10,"golden_glove":10,"dark_horse":10}'::jsonb;

-- Default welcome message from Jasper (admin-editable later).
update public.settings
set welcome_message = coalesce(welcome_message,
  'Hi Guyssssssss!!! 🔥⚽' || chr(10) || chr(10) ||
  'I built Zumaka so we can all play the FIFA 2026 Prediction Game together — right in the ' ||
  'browser, like an app. Each of you has your own username and PIN to log in and make your picks.' || chr(10) || chr(10) ||
  'Predict every match, back your dark horse, and let the leaderboard decide who really knows ' ||
  'football. Lock in before kickoff — no edits after the whistle!' || chr(10) || chr(10) ||
  'Let''s have funnnnnn!!!! 🏆🔥🔥🔥' || chr(10) || chr(10) ||
  '— Jasper')
where id = 1;

-- ─── Admin can write settings (was read-only) ───────────────────────────────
grant update on public.settings to authenticated;

drop policy if exists settings_admin_write on public.settings;
create policy settings_admin_write on public.settings for update to authenticated
  using (public.current_is_admin()) with check (public.current_is_admin());

-- ─── Rewrite recompute_scores() to read point values from settings.points ────
create or replace function public.recompute_scores()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  p_exact        int;
  p_outcome      int;
  p_scorer       int;
  p_champion     int;
  p_golden_boot  int;
  p_golden_glove int;
  p_dark_horse   int;
  pts            jsonb;
begin
  select points into pts from public.settings where id = 1;
  pts := coalesce(pts, '{}'::jsonb);
  p_exact        := coalesce((pts->>'exact')::int, 5);
  p_outcome      := coalesce((pts->>'outcome')::int, 2);
  p_scorer       := coalesce((pts->>'scorer')::int, 1);
  p_champion     := coalesce((pts->>'champion')::int, 15);
  p_golden_boot  := coalesce((pts->>'golden_boot')::int, 10);
  p_golden_glove := coalesce((pts->>'golden_glove')::int, 10);
  p_dark_horse   := coalesce((pts->>'dark_horse')::int, 10);

  with finished as (
    select fx.id, fx.score_home, fx.score_away,
           coalesce(mr.scorers, '[]'::jsonb) as scorers
    from public.fixtures fx
    left join public.match_results mr on mr.fixture_id = fx.id
    where fx.status = 'finished'
      and fx.score_home is not null
      and fx.score_away is not null
      and fx.excluded = false
  ),
  mp as (
    select
      mp.player_id,
      case
        when mp.pred_home = f.score_home and mp.pred_away = f.score_away then p_exact
        when sign(mp.pred_home - mp.pred_away) = sign(f.score_home - f.score_away) then p_outcome
        else 0
      end as result_pts,
      (mp.pred_home = f.score_home and mp.pred_away = f.score_away)::int as exact_ct,
      (mp.pred_home <> f.score_home or mp.pred_away <> f.score_away)::int
        * (sign(mp.pred_home - mp.pred_away) = sign(f.score_home - f.score_away))::int as outcome_ct,
      case
        when coalesce(sp.player_name, mp.pred_scorer_name) is not null
         and exists (
           select 1 from jsonb_array_elements(f.scorers) s
           where lower(s->>'player_name') = lower(coalesce(sp.player_name, mp.pred_scorer_name))
         )
        then p_scorer else 0
      end as scorer_pts
    from public.match_predictions mp
    join finished f on f.id = mp.fixture_id
    left join public.squad_players sp on sp.id = mp.pred_scorer_id
  ),
  match_agg as (
    select player_id,
           sum(result_pts) as result_points,
           sum(scorer_pts) as scorer_points,
           sum(exact_ct)   as exact_count,
           sum(outcome_ct) as outcome_count,
           sum((scorer_pts > 0)::int) as scorer_count
    from mp group by player_id
  ),
  tour as (
    select
      tp.player_id,
      case when tp.champion_team_id is not null
            and tp.champion_team_id = (select champion_team_id from public.tournament_results where id = 1)
           then p_champion else 0 end as champion_pts,
      case when tp.golden_boot_player is not null
            and lower(tp.golden_boot_player) = lower((select golden_boot_player from public.tournament_results where id = 1))
           then p_golden_boot else 0 end as golden_boot_pts,
      case when tp.golden_glove_player is not null
            and lower(tp.golden_glove_player) = lower((select golden_glove_player from public.tournament_results where id = 1))
           then p_golden_glove else 0 end as golden_glove_pts,
      case when dh.id is not null and dh.in_top20 = false and exists (
             select 1 from public.fixtures fx
             where fx.stage in ('quarter_final','semi_final','third_place','final')
               and (fx.team_home = dh.name or fx.team_away = dh.name)
           ) then p_dark_horse else 0 end as dark_horse_pts
    from public.tournament_predictions tp
    left join public.teams dh on dh.id = tp.dark_horse_team_id
  ),
  combined as (
    select
      p.id as player_id,
      coalesce(ma.result_points, 0) as result_points,
      coalesce(ma.scorer_points, 0) as scorer_points,
      coalesce(ma.exact_count, 0)   as exact_count,
      coalesce(ma.outcome_count, 0) as outcome_count,
      coalesce(ma.scorer_count, 0)  as scorer_count,
      coalesce(t.champion_pts, 0)     as champion_pts,
      coalesce(t.golden_boot_pts, 0)  as golden_boot_pts,
      coalesce(t.golden_glove_pts, 0) as golden_glove_pts,
      coalesce(t.dark_horse_pts, 0)   as dark_horse_pts
    from public.players p
    left join match_agg ma on ma.player_id = p.id
    left join tour t       on t.player_id = p.id
  )
  insert into public.scores (player_id, total_points, breakdown, updated_at)
  select
    player_id,
    result_points + scorer_points + champion_pts + golden_boot_pts + golden_glove_pts + dark_horse_pts,
    jsonb_build_object(
      'matches', jsonb_build_object(
        'points', result_points + scorer_points,
        'result_points', result_points,
        'scorer_points', scorer_points,
        'exact_count', exact_count,
        'outcome_count', outcome_count,
        'scorer_count', scorer_count
      ),
      'tournament', jsonb_build_object(
        'points', champion_pts + golden_boot_pts + golden_glove_pts + dark_horse_pts,
        'champion', champion_pts,
        'golden_boot', golden_boot_pts,
        'golden_glove', golden_glove_pts,
        'dark_horse', dark_horse_pts
      )
    ),
    now()
  from combined
  on conflict (player_id) do update
    set total_points = excluded.total_points,
        breakdown    = excluded.breakdown,
        updated_at   = excluded.updated_at;
end;
$$;

grant execute on function public.recompute_scores() to authenticated;
