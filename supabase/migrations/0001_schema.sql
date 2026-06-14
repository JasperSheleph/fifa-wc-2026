-- ============================================================================
-- 0001_schema.sql  —  FIFA World Cup 2026 Prediction Game
-- Core tables. Run this FIRST (before 0002_rls.sql and 0003_functions_views.sql).
-- ============================================================================

create extension if not exists "pgcrypto";  -- gen_random_uuid()

-- ─── settings ──────────────────────────────────────────────────────────────
-- Single-row table holding tunable rules. Read by RLS policies + functions.
create table if not exists public.settings (
  id                       int primary key default 1,
  lock_buffer_minutes      int not null default 0,
  -- First Round-of-32 kickoff: tournament-wide picks lock at this instant.
  tournament_picks_lock_utc timestamptz not null default '2026-06-28T19:00:00Z',
  -- Captured on the first ever sync; fixtures kicked off before this are excluded.
  first_seen_at            timestamptz,
  constraint settings_singleton check (id = 1)
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- ─── players ───────────────────────────────────────────────────────────────
create table if not exists public.players (
  id        uuid primary key default gen_random_uuid(),
  name      text not null unique,
  pin_hash  text not null,            -- bcrypt hash of the 4-digit PIN
  is_admin  boolean not null default false,
  created_at timestamptz not null default now()
);

-- ─── teams ─────────────────────────────────────────────────────────────────
create table if not exists public.teams (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null unique,
  fifa_code          text,
  fifa_rank_at_start int,
  -- Set ONCE by admin from the frozen FIFA Top-20 snapshot. Drives Dark Horse.
  in_top20           boolean not null default false
);

-- ─── squad_players ─────────────────────────────────────────────────────────
create table if not exists public.squad_players (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references public.teams(id) on delete cascade,
  player_name text not null,
  position    text,
  unique (team_id, player_name)
);

-- ─── fixtures ──────────────────────────────────────────────────────────────
create table if not exists public.fixtures (
  id          uuid primary key default gen_random_uuid(),
  match_num   int unique,                  -- 1-based chronological order
  source_key  text unique,                 -- natural key for idempotent upsert
  stage       text not null,               -- 'group' | 'round_of_32' | 'round_of_16'
                                            -- | 'quarter_final' | 'semi_final'
                                            -- | 'third_place' | 'final'
  "group"     text,                        -- e.g. 'A' (null for knockout)
  team_home   text not null,
  team_away   text not null,
  kickoff_utc timestamptz not null,
  status      text not null default 'scheduled',  -- scheduled | live | finished
  score_home  int,
  score_away  int,
  locked      boolean not null default false,
  excluded    boolean not null default false,
  updated_at  timestamptz not null default now()
);
create index if not exists fixtures_kickoff_idx on public.fixtures (kickoff_utc);

-- ─── match_predictions ─────────────────────────────────────────────────────
create table if not exists public.match_predictions (
  id            uuid primary key default gen_random_uuid(),
  player_id     uuid not null references public.players(id) on delete cascade,
  fixture_id    uuid not null references public.fixtures(id) on delete cascade,
  pred_home     int not null,
  pred_away     int not null,
  -- Goal-scorer pick. References a squad player when available; free-text name
  -- kept too so a missing-squad fallback still scores against match_results.
  pred_scorer_id   uuid references public.squad_players(id) on delete set null,
  pred_scorer_name text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (player_id, fixture_id),
  check (pred_home >= 0 and pred_away >= 0)
);

-- ─── tournament_predictions ────────────────────────────────────────────────
create table if not exists public.tournament_predictions (
  id                uuid primary key default gen_random_uuid(),
  player_id         uuid not null references public.players(id) on delete cascade,
  champion_team_id  uuid references public.teams(id) on delete set null,
  golden_boot_player text,
  golden_glove_player text,
  dark_horse_team_id uuid references public.teams(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (player_id)
);

-- ─── match_results ─────────────────────────────────────────────────────────
-- Scorers populated automatically by sync from openfootball goals1/goals2.
create table if not exists public.match_results (
  fixture_id uuid primary key references public.fixtures(id) on delete cascade,
  scorers    jsonb not null default '[]'::jsonb,  -- [{ "player_name": "...", "minute": "..", "team": ".." }]
  updated_at timestamptz not null default now()
);

-- ─── tournament_results ────────────────────────────────────────────────────
-- Entered by admin at the end of the tournament (single row).
create table if not exists public.tournament_results (
  id                  int primary key default 1,
  champion_team_id    uuid references public.teams(id),
  golden_boot_player  text,
  golden_glove_player text,
  updated_at          timestamptz not null default now(),
  constraint tournament_results_singleton check (id = 1)
);

-- ─── scores ────────────────────────────────────────────────────────────────
-- Recomputed (idempotent) on every sync and every admin result entry.
create table if not exists public.scores (
  player_id    uuid primary key references public.players(id) on delete cascade,
  total_points int not null default 0,
  breakdown    jsonb not null default '{}'::jsonb,
  updated_at   timestamptz not null default now()
);
