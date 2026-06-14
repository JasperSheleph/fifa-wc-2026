export type Stage =
  | "group"
  | "round_of_32"
  | "round_of_16"
  | "quarter_final"
  | "semi_final"
  | "third_place"
  | "final";

export interface Fixture {
  id: string;
  match_num: number;
  source_key: string;
  stage: Stage;
  group: string | null;
  team_home: string;
  team_away: string;
  kickoff_utc: string;
  status: "scheduled" | "live" | "finished";
  score_home: number | null;
  score_away: number | null;
  locked: boolean;
  excluded: boolean;
}

export interface MatchPrediction {
  id?: string;
  player_id: string;
  fixture_id: string;
  pred_home: number;
  pred_away: number;
  pred_scorer_id: string | null;
  pred_scorer_name: string | null;
}

export interface TournamentPrediction {
  player_id: string;
  champion_team_id: string | null;
  golden_boot_player: string | null;
  golden_glove_player: string | null;
  dark_horse_team_id: string | null;
}

export interface Team {
  id: string;
  name: string;
  fifa_code: string | null;
  in_top20: boolean;
}

export interface SquadPlayer {
  id: string;
  team_id: string;
  player_name: string;
  position: string | null;
}

export interface MatchResult {
  fixture_id: string;
  scorers: Array<{ player_name: string; minute?: string; team?: string }>;
}

export interface ScoreBreakdown {
  matches: {
    points: number;
    result_points: number;
    scorer_points: number;
    exact_count: number;
    outcome_count: number;
    scorer_count: number;
  };
  tournament: {
    points: number;
    champion: number;
    golden_boot: number;
    golden_glove: number;
    dark_horse: number;
  };
}

export interface LeaderboardRow {
  player_id: string;
  name: string;
  total_points: number;
  breakdown: ScoreBreakdown;
  rank: number;
}

export interface Session {
  uid: string;
  name: string;
  is_admin: boolean;
  token: string;
}

export interface Points {
  exact: number;
  outcome: number;
  scorer: number;
  champion: number;
  golden_boot: number;
  golden_glove: number;
  dark_horse: number;
}

export interface AppSettings {
  lock_buffer_minutes: number;
  tournament_picks_lock_utc: string;
  welcome_message: string | null;
  rules_notes: string | null;
  accent_color: string;
  theme_preset: string;
  show_3d: boolean;
  points: Points;
}
