// Seed teams + squad players from openfootball (one-time / re-runnable).
// Source: worldcup.squads.json (each team has name, fifa_code, group, players[]).
// Does NOT touch teams.in_top20 (admin sets that from the frozen FIFA snapshot).
import { supabase } from "./_supa.mjs";

const SQUADS_URL =
  "https://raw.githubusercontent.com/openfootball/worldcup.json/master/2026/worldcup.squads.json";

async function main() {
  console.log("Fetching squads from openfootball…");
  const res = await fetch(SQUADS_URL);
  if (!res.ok) throw new Error(`openfootball fetch failed: ${res.status}`);
  const raw = await res.json();
  // File is an object keyed "0".."47" (or an array) — normalise to a list.
  const teams = Array.isArray(raw) ? raw : Object.values(raw);
  console.log(`Got ${teams.length} teams.`);

  let teamCount = 0;
  let playerCount = 0;
  let missingSquads = 0;

  for (const t of teams) {
    if (!t?.name) continue;
    // Upsert team (preserve in_top20 by only updating name/code on conflict).
    const { data: teamRow, error: teamErr } = await supabase
      .from("teams")
      .upsert({ name: t.name, fifa_code: t.fifa_code ?? null }, { onConflict: "name" })
      .select("id")
      .single();
    if (teamErr) throw teamErr;
    teamCount++;

    const players = Array.isArray(t.players) ? t.players : [];
    if (players.length === 0) {
      missingSquads++;
      console.warn(`  ⚠ no squad for ${t.name} — scorer dropdown will fall back to free text.`);
      continue;
    }
    const rows = players
      .filter((p) => p?.name)
      .map((p) => ({ team_id: teamRow.id, player_name: p.name, position: p.pos ?? null }));
    const { error: spErr } = await supabase
      .from("squad_players")
      .upsert(rows, { onConflict: "team_id,player_name" });
    if (spErr) throw spErr;
    playerCount += rows.length;
  }

  console.log(`\nDone. Teams: ${teamCount}, squad players: ${playerCount}.`);
  if (missingSquads > 0) {
    console.log(`${missingSquads} team(s) had no squad in the source (free-text fallback in UI).`);
  }
  console.log("Next: set the FIFA Top-20 in the Admin → Top-20 tab.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
