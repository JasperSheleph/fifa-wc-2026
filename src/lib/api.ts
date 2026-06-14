import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Fixture,
  LeaderboardRow,
  MatchPrediction,
  MatchResult,
  SquadPlayer,
  Team,
  TournamentPrediction,
} from "../types";

export async function fetchFixtures(sb: SupabaseClient): Promise<Fixture[]> {
  const { data, error } = await sb.from("fixtures").select("*").order("kickoff_utc");
  if (error) throw error;
  return (data ?? []) as Fixture[];
}

export async function fetchMyPredictions(
  sb: SupabaseClient,
  uid: string,
): Promise<Map<string, MatchPrediction>> {
  const { data, error } = await sb.from("match_predictions").select("*").eq("player_id", uid);
  if (error) throw error;
  return new Map((data ?? []).map((p: MatchPrediction) => [p.fixture_id, p]));
}

// All visible predictions (RLS returns own always + others' for locked fixtures).
export async function fetchAllVisiblePredictions(sb: SupabaseClient): Promise<MatchPrediction[]> {
  const { data, error } = await sb.from("match_predictions").select("*");
  if (error) throw error;
  return (data ?? []) as MatchPrediction[];
}

export async function fetchResults(sb: SupabaseClient): Promise<Map<string, MatchResult>> {
  const { data, error } = await sb.from("match_results").select("*");
  if (error) throw error;
  return new Map((data ?? []).map((r: MatchResult) => [r.fixture_id, r]));
}

export async function fetchTeams(sb: SupabaseClient): Promise<Team[]> {
  const { data, error } = await sb.from("teams").select("*").order("name");
  if (error) throw error;
  return (data ?? []) as Team[];
}

export async function fetchPlayerNames(sb: SupabaseClient): Promise<Map<string, string>> {
  const { data, error } = await sb.from("players_public").select("id, name");
  if (error) throw error;
  return new Map((data ?? []).map((p: { id: string; name: string }) => [p.id, p.name]));
}

// Map<teamName, SquadPlayer[]> for scorer dropdowns.
export async function fetchSquadsByTeam(sb: SupabaseClient): Promise<Map<string, SquadPlayer[]>> {
  const [teamsRes, squadRes] = await Promise.all([
    sb.from("teams").select("id, name"),
    sb.from("squad_players").select("id, team_id, player_name, position").order("player_name"),
  ]);
  if (teamsRes.error) throw teamsRes.error;
  if (squadRes.error) throw squadRes.error;
  const nameById = new Map((teamsRes.data ?? []).map((t: { id: string; name: string }) => [t.id, t.name]));
  const byTeam = new Map<string, SquadPlayer[]>();
  for (const sp of (squadRes.data ?? []) as SquadPlayer[]) {
    const teamName = nameById.get(sp.team_id);
    if (!teamName) continue;
    if (!byTeam.has(teamName)) byTeam.set(teamName, []);
    byTeam.get(teamName)!.push(sp);
  }
  return byTeam;
}

export async function fetchLeaderboard(sb: SupabaseClient): Promise<LeaderboardRow[]> {
  const { data, error } = await sb
    .from("leaderboard")
    .select("*")
    .order("total_points", { ascending: false });
  if (error) throw error;
  return (data ?? []) as LeaderboardRow[];
}

export async function fetchMyTournament(
  sb: SupabaseClient,
  uid: string,
): Promise<TournamentPrediction | null> {
  const { data, error } = await sb
    .from("tournament_predictions")
    .select("*")
    .eq("player_id", uid)
    .maybeSingle();
  if (error) throw error;
  return (data as TournamentPrediction) ?? null;
}
