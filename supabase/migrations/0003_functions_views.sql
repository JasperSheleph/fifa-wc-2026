-- ============================================================================
-- 0003_functions_views.sql  —  Scoring engine + leaderboard view
-- Run AFTER 0002_rls.sql.
--
-- recompute_scores() is idempotent: it fully recomputes every player's total
-- from current predictions + results. Called by the sync-results Edge Function
-- and by admin "re-score". Points (must match src/lib/config.ts POINTS):
--   exact scoreline = 5 (replaces outcome) | correct outcome = 2 | scorer = 1
--   champion = 15 | golden boot = 10 | golden glove = 10 | dark horse = 10
-- ============================================================================

create or replace function public.recompute_scores()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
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
      -- 5 for exact, else 2 for correct outcome, else 0 (no stacking)
      case
        when mp.pred_home = f.score_home and mp.pred_away = f.score_away then 5
        when sign(mp.pred_home - mp.pred_away) = sign(f.score_home - f.score_away) then 2
        else 0
      end as result_pts,
      (mp.pred_home = f.score_home and mp.pred_away = f.score_away)::int as exact_ct,
      (mp.pred_home <> f.score_home or mp.pred_away <> f.score_away)::int
        * (sign(mp.pred_home - mp.pred_away) = sign(f.score_home - f.score_away))::int as outcome_ct,
      -- +1 if the picked scorer appears in the match's scorer list (case-insensitive)
      case
        when coalesce(sp.player_name, mp.pred_scorer_name) is not null
         and exists (
           select 1 from jsonb_array_elements(f.scorers) s
           where lower(s->>'player_name') = lower(coalesce(sp.player_name, mp.pred_scorer_name))
         )
        then 1 else 0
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
           sum(scorer_pts) as scorer_count
    from mp group by player_id
  ),
  tour as (
    select
      tp.player_id,
      case when tp.champion_team_id is not null
            and tp.champion_team_id = (select champion_team_id from public.tournament_results where id = 1)
           then 15 else 0 end as champion_pts,
      case when tp.golden_boot_player is not null
            and lower(tp.golden_boot_player) = lower((select golden_boot_player from public.tournament_results where id = 1))
           then 10 else 0 end as golden_boot_pts,
      case when tp.golden_glove_player is not null
            and lower(tp.golden_glove_player) = lower((select golden_glove_player from public.tournament_results where id = 1))
           then 10 else 0 end as golden_glove_pts,
      -- Dark horse: picked team not in top-20 AND reached the quarter-finals or beyond.
      case when dh.id is not null and dh.in_top20 = false and exists (
             select 1 from public.fixtures fx
             where fx.stage in ('quarter_final','semi_final','third_place','final')
               and (fx.team_home = dh.name or fx.team_away = dh.name)
           ) then 10 else 0 end as dark_horse_pts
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

-- Authenticated users (incl. admin "re-score" button) may trigger a recompute.
-- It only ever reflects current truth, so this is safe and idempotent.
grant execute on function public.recompute_scores() to authenticated;

-- ─── Leaderboard view: all players ranked, defaulting to 0 if no scores yet ──
create or replace view public.leaderboard as
  select
    p.id as player_id,
    p.name,
    coalesce(s.total_points, 0) as total_points,
    coalesce(s.breakdown, '{}'::jsonb) as breakdown,
    rank() over (order by coalesce(s.total_points, 0) desc) as rank
  from public.players p
  left join public.scores s on s.player_id = p.id;

grant select on public.leaderboard to authenticated;
