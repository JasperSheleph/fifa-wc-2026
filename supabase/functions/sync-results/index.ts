// Edge Function: sync-results
// Pulls fixtures/scores/scorers from openfootball, upserts them, then recomputes
// all scores (idempotent). Auth: either the cron shared secret (x-sync-secret)
// or an admin JWT (Authorization: Bearer ...) for the admin "force re-sync" button.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { corsHeaders, json } from "../_shared/cors.ts";
import { verifyToken } from "../_shared/jwt.ts";
import {
  extractScorers,
  mapStage,
  OPENFOOTBALL_BASE,
  type OfMatch,
  parseGroup,
  parseKickoffUtc,
} from "../_shared/openfootball.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const syncSecret = Deno.env.get("SYNC_SHARED_SECRET");
  const jwtSecret = Deno.env.get("JWT_SECRET");
  if (!url || !serviceKey || !syncSecret || !jwtSecret) {
    return json({ error: "Server not configured" }, 500);
  }

  // ─── AuthN: cron secret OR admin JWT ───
  const presented = req.headers.get("x-sync-secret");
  let authorized = !!presented && presented === syncSecret;
  if (!authorized) {
    const auth = req.headers.get("authorization") ?? "";
    const token = auth.replace(/^Bearer\s+/i, "");
    if (token) {
      const claims = await verifyToken(token, jwtSecret);
      authorized = !!claims && claims.is_admin === true;
    }
  }
  if (!authorized) return json({ error: "Unauthorized" }, 401);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const notes: string[] = [];

  // ─── Fetch source ───
  let matches: OfMatch[];
  try {
    const res = await fetch(`${OPENFOOTBALL_BASE}/worldcup.json`, {
      headers: { "User-Agent": "wc26-predictor" },
    });
    if (!res.ok) return json({ error: `openfootball fetch failed: ${res.status}` }, 502);
    const data = await res.json();
    matches = data.matches ?? [];
  } catch (e) {
    return json({ error: `openfootball fetch error: ${String(e)}` }, 502);
  }
  if (!matches.length) return json({ error: "No matches in source" }, 502);

  // ─── first_seen_at: set once on first sync; gates `excluded`. ───
  const { data: settings } = await admin
    .from("settings")
    .select("first_seen_at, lock_buffer_minutes")
    .eq("id", 1)
    .maybeSingle();
  let firstSeen = settings?.first_seen_at as string | null;
  const bufferMin = (settings?.lock_buffer_minutes as number) ?? 0;
  if (!firstSeen) {
    firstSeen = new Date().toISOString();
    await admin.from("settings").update({ first_seen_at: firstSeen }).eq("id", 1);
    notes.push(`first_seen_at initialised to ${firstSeen}; earlier matches marked excluded.`);
  }

  const now = Date.now();
  const firstSeenMs = new Date(firstSeen).getTime();
  const bufferMs = bufferMin * 60_000;

  const fixtureRows: Record<string, unknown>[] = [];
  const resultRows: Record<string, unknown>[] = [];
  let finishedCount = 0;
  let placeholderKnockouts = 0;

  matches.forEach((m, i) => {
    const matchNum = i + 1;
    const sourceKey = `2026-${matchNum}`; // index-based: stable as knockout slots resolve
    const kickoffUtc = parseKickoffUtc(m.date, m.time);
    const kickoffMs = new Date(kickoffUtc).getTime();
    const ft = m.score?.ft;
    const hasScore = Array.isArray(ft) && ft.length === 2 &&
      typeof ft[0] === "number" && typeof ft[1] === "number";

    let status = "scheduled";
    if (hasScore) status = "finished";
    else if (now >= kickoffMs) status = "live";

    const locked = now >= kickoffMs - bufferMs;
    const excluded = kickoffMs < firstSeenMs;

    // Knockout slots may still be placeholders like "Winner Group A".
    if (/winner|runner|loser|1[A-Z]|2[A-Z]/i.test(m.team1 + m.team2) &&
        mapStage(m.round) !== "group") {
      placeholderKnockouts++;
    }

    fixtureRows.push({
      match_num: matchNum,
      source_key: sourceKey,
      stage: mapStage(m.round),
      group: parseGroup(m.group),
      team_home: m.team1,
      team_away: m.team2,
      kickoff_utc: kickoffUtc,
      status,
      score_home: hasScore ? ft![0] : null,
      score_away: hasScore ? ft![1] : null,
      locked,
      excluded,
      updated_at: new Date().toISOString(),
    });

    if (hasScore) finishedCount++;
    const scorers = extractScorers(m);
    if (hasScore || scorers.length) {
      resultRows.push({ source_key: sourceKey, scorers });
    }
  });

  // ─── Upsert fixtures on source_key ───
  const { error: fxErr } = await admin
    .from("fixtures")
    .upsert(fixtureRows, { onConflict: "source_key" });
  if (fxErr) return json({ error: `fixtures upsert: ${fxErr.message}` }, 500);

  // ─── Map source_key -> fixture id for results upsert ───
  const { data: idRows, error: idErr } = await admin
    .from("fixtures")
    .select("id, source_key");
  if (idErr) return json({ error: `fixtures read: ${idErr.message}` }, 500);
  const idBySource = new Map<string, string>(
    (idRows ?? []).map((r: { id: string; source_key: string }) => [r.source_key, r.id]),
  );

  const matchResultRows = resultRows
    .map((r) => ({
      fixture_id: idBySource.get(r.source_key as string),
      scorers: r.scorers,
      updated_at: new Date().toISOString(),
    }))
    .filter((r) => r.fixture_id);

  if (matchResultRows.length) {
    const { error: mrErr } = await admin
      .from("match_results")
      .upsert(matchResultRows, { onConflict: "fixture_id" });
    if (mrErr) return json({ error: `match_results upsert: ${mrErr.message}` }, 500);
  }

  // ─── Recompute all scores (idempotent) ───
  const { error: rpcErr } = await admin.rpc("recompute_scores");
  if (rpcErr) return json({ error: `recompute_scores: ${rpcErr.message}` }, 500);

  if (placeholderKnockouts > 0) {
    notes.push(`${placeholderKnockouts} knockout fixtures still have placeholder team names.`);
  }
  if (finishedCount === 0) {
    notes.push("Source contains no finished scores yet — leaderboard will populate as results land.");
  }

  return json({
    ok: true,
    fixtures: fixtureRows.length,
    results: matchResultRows.length,
    finished: finishedCount,
    notes,
    synced_at: new Date().toISOString(),
  });
});
