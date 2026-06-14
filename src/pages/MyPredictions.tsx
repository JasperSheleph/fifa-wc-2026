import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useSession } from "../store/session";
import { useSettings } from "../store/settings";
import { fetchFixtures, fetchLeaderboard, fetchMyPredictions, fetchResults } from "../lib/api";
import { computeMatchPoints, isPredictionRight, type MatchPointDetail } from "../lib/scoring";
import { formatIST, isKickoffLocked } from "../lib/time";
import { stageShort, STAGE_LABEL } from "../lib/labels";
import { LineChart, BarChart } from "../components/Charts";
import { FadeIn } from "../components/Motion";
import type { Fixture, LeaderboardRow, MatchPrediction, MatchResult, Stage } from "../types";

interface Row {
  fx: Fixture;
  pred: MatchPrediction;
  result?: MatchResult;
  detail: MatchPointDetail | null;
}

export function MyPredictions() {
  const { session, supabase } = useSession();
  const { settings } = useSettings();
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [mine, setMine] = useState<Map<string, MatchPrediction>>(new Map());
  const [results, setResults] = useState<Map<string, MatchResult>>(new Map());
  const [me, setMe] = useState<LeaderboardRow | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [fx, m, r, lb] = await Promise.all([
        fetchFixtures(supabase),
        fetchMyPredictions(supabase, session!.uid),
        fetchResults(supabase),
        fetchLeaderboard(supabase),
      ]);
      setFixtures(fx);
      setMine(m);
      setResults(r);
      setMe(lb.find((row) => row.player_id === session!.uid) ?? null);
      setLoading(false);
    })();
  }, [supabase, session]);

  const rows = useMemo<Row[]>(() => {
    return fixtures
      .filter((f) => mine.has(f.id))
      .sort((a, b) => a.kickoff_utc.localeCompare(b.kickoff_utc))
      .map((fx) => {
        const pred = mine.get(fx.id)!;
        const result = results.get(fx.id);
        return { fx, pred, result, detail: computeMatchPoints(pred, fx, result, settings.points) };
      });
  }, [fixtures, mine, results, settings.points]);

  const stats = useMemo(() => {
    const finished = rows.filter((r) => r.detail);
    const right = finished.filter((r) => isPredictionRight(r.detail)).length;
    const exact = finished.filter((r) => r.detail!.resultLabel === "exact").length;
    const outcome = finished.filter((r) => r.detail!.resultLabel === "outcome").length;
    const scorerHits = finished.filter((r) => r.detail!.scorer > 0).length;
    const earned = finished.reduce((s, r) => s + r.detail!.total, 0);
    // missed: locked/finished, not excluded, no prediction
    const missed = fixtures.filter(
      (f) => !f.excluded && isKickoffLocked(f.kickoff_utc, settings.lock_buffer_minutes) && !mine.has(f.id),
    ).length;
    // current streak: consecutive most-recent finished predictions that scored > 0
    let streak = 0;
    for (let i = finished.length - 1; i >= 0; i--) {
      if (finished[i].detail!.result > 0) streak++;
      else break;
    }
    const best = finished.reduce<Row | null>((b, r) => (!b || r.detail!.total > b.detail!.total ? r : b), null);
    return {
      finishedCount: finished.length,
      right,
      exact,
      outcome,
      scorerHits,
      earned,
      missed,
      streak,
      accuracy: finished.length ? Math.round((right / finished.length) * 100) : 0,
      best,
    };
  }, [rows, fixtures, mine, settings.lock_buffer_minutes]);

  // cumulative match-points over finished matches (chronological)
  const cumulative = useMemo(() => {
    let acc = 0;
    return rows.filter((r) => r.detail).map((r) => (acc += r.detail!.total));
  }, [rows]);

  // points by stage
  const byStage = useMemo(() => {
    const order: Stage[] = ["group", "round_of_32", "round_of_16", "quarter_final", "semi_final", "third_place", "final"];
    const totals = new Map<Stage, number>();
    for (const r of rows) if (r.detail) totals.set(r.fx.stage, (totals.get(r.fx.stage) ?? 0) + r.detail.total);
    return order.filter((s) => totals.has(s)).map((s) => ({ label: STAGE_LABEL[s], value: totals.get(s)! }));
  }, [rows]);

  if (loading) return <p className="py-10 text-center text-slate-500">Loading…</p>;

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">📊 My Dashboard</h1>

      {/* headline tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Total points" value={me?.total_points ?? 0} accent />
        <Tile label="Rank" value={me ? `#${me.rank}` : "—"} />
        <Tile label="Accuracy" value={`${stats.accuracy}%`} />
        <Tile label="Streak" value={`${stats.streak}🔥`} />
        <Tile label="Predictions" value={mine.size} />
        <Tile label="Missed" value={stats.missed} />
        <Tile label="Exact scores" value={stats.exact} />
        <Tile label="Scorer hits" value={stats.scorerHits} />
      </div>

      <FadeIn>
        <div className="card p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display font-bold">Points over time</h2>
            <span className="text-xs text-slate-500">{stats.earned} match pts</span>
          </div>
          <LineChart data={cumulative} />
        </div>
      </FadeIn>

      {byStage.length > 0 && (
        <FadeIn>
          <div className="card p-4">
            <h2 className="mb-3 font-display font-bold">Points by stage</h2>
            <BarChart items={byStage} />
          </div>
        </FadeIn>
      )}

      {stats.best && stats.best.detail!.total > 0 && (
        <div className="card p-4 text-sm">
          <span className="label">Best pick</span>
          <div className="mt-1 flex items-center justify-between">
            <span>
              {stats.best.fx.team_home} {stats.best.fx.score_home}–{stats.best.fx.score_away}{" "}
              {stats.best.fx.team_away}
            </span>
            <span className="font-bold text-accent">+{stats.best.detail!.total}</span>
          </div>
        </div>
      )}

      {/* full history */}
      <div>
        <h2 className="mb-3 font-display text-lg font-bold">Prediction history</h2>
        {rows.length === 0 && (
          <p className="py-6 text-center text-sm text-slate-500">No picks yet — head to Matches.</p>
        )}
        <div className="space-y-2">
          {[...rows].reverse().map(({ fx, pred, detail }) => {
            const locked = fx.excluded || isKickoffLocked(fx.kickoff_utc, settings.lock_buffer_minutes);
            return (
              <motion.div key={fx.id} className="card p-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>{stageShort(fx.stage, fx.group)}</span>
                  <span>{formatIST(fx.kickoff_utc)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="font-semibold">
                    {fx.team_home} <span className="text-slate-500">vs</span> {fx.team_away}
                  </span>
                  <span className="font-display font-bold tabular-nums">
                    {pred.pred_home}–{pred.pred_away}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    {pred.pred_scorer_name ? `Scorer: ${pred.pred_scorer_name}` : "No scorer pick"}
                    {!locked && <span className="ml-2 text-accent">· editable</span>}
                  </span>
                  {fx.status === "finished" && (
                    <span className="text-slate-400">
                      {fx.score_home}–{fx.score_away} ·{" "}
                      <span className="font-bold text-accent">+{detail?.total ?? 0}</span>
                    </span>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value, accent }: { label: string; value: number | string; accent?: boolean }) {
  return (
    <motion.div
      className="card p-3"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="text-[10px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`font-display text-2xl font-bold tabular-nums ${accent ? "text-accent" : ""}`}>{value}</div>
    </motion.div>
  );
}
