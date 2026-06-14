// Parsing helpers for openfootball/worldcup.json 2026 data.
// Match shape: { round, date:"2026-06-11", time:"13:00 UTC-6", team1, team2,
//                score:{ ft:[h,a], ht:[h,a] }, goals1:[{name,minute}], goals2:[...],
//                group:"Group A", ground }

export const OPENFOOTBALL_BASE =
  "https://raw.githubusercontent.com/openfootball/worldcup.json/master/2026";

export interface OfGoal {
  name: string;
  minute?: string | number;
}
export interface OfMatch {
  round: string;
  date: string;
  time: string;
  team1: string;
  team2: string;
  score?: { ft?: [number, number]; ht?: [number, number] };
  goals1?: OfGoal[];
  goals2?: OfGoal[];
  group?: string;
  ground?: string;
}

// "Matchday 1".."Matchday 17" -> group; named rounds -> our stage codes.
export function mapStage(round: string): string {
  const r = round.toLowerCase();
  if (r.startsWith("matchday")) return "group";
  if (r.includes("round of 32")) return "round_of_32";
  if (r.includes("round of 16")) return "round_of_16";
  if (r.includes("quarter")) return "quarter_final";
  if (r.includes("semi")) return "semi_final";
  if (r.includes("third")) return "third_place";
  if (r.includes("final")) return "final";
  return "group";
}

// "Group A" -> "A"; knockout -> null
export function parseGroup(group?: string): string | null {
  if (!group) return null;
  const m = group.match(/group\s+([A-Z])/i);
  return m ? m[1].toUpperCase() : null;
}

// Parse "13:00 UTC-6" + "2026-06-11" -> ISO UTC instant.
// Offset can be "UTC-6", "UTC+5", "UTC+5:30". local = UTC + offset => UTC = local - offset.
export function parseKickoffUtc(date: string, time: string): string {
  const [hhmm, tz] = time.trim().split(/\s+/);
  const [hh, mm] = hhmm.split(":").map((n) => parseInt(n, 10));
  let offsetMin = 0;
  const m = tz?.match(/UTC([+-])(\d{1,2})(?::(\d{2}))?/i);
  if (m) {
    const sign = m[1] === "-" ? -1 : 1;
    offsetMin = sign * (parseInt(m[2], 10) * 60 + (m[3] ? parseInt(m[3], 10) : 0));
  }
  const [y, mo, d] = date.split("-").map((n) => parseInt(n, 10));
  const localMs = Date.UTC(y, mo - 1, d, hh, mm);
  const utcMs = localMs - offsetMin * 60_000; // UTC = local - offset
  return new Date(utcMs).toISOString();
}

// Flatten goals1/goals2 into the match_results.scorers jsonb shape.
export function extractScorers(m: OfMatch): Array<{ player_name: string; minute: string; team: string }> {
  const out: Array<{ player_name: string; minute: string; team: string }> = [];
  for (const g of m.goals1 ?? []) {
    if (g?.name) out.push({ player_name: g.name, minute: String(g.minute ?? ""), team: m.team1 });
  }
  for (const g of m.goals2 ?? []) {
    if (g?.name) out.push({ player_name: g.name, minute: String(g.minute ?? ""), team: m.team2 });
  }
  return out;
}
