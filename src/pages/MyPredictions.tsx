import { useEffect, useState } from "react";
import { useSession } from "../store/session";
import { fetchFixtures, fetchMyPredictions, fetchResults } from "../lib/api";
import { computeMatchPoints } from "../lib/scoring";
import { formatIST, isKickoffLocked } from "../lib/time";
import { stageShort } from "../lib/labels";
import type { Fixture, MatchPrediction, MatchResult } from "../types";

export function MyPredictions() {
  const { session, supabase } = useSession();
  const [rows, setRows] = useState<
    Array<{ fx: Fixture; pred: MatchPrediction; result?: MatchResult }>
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [fx, mine, results] = await Promise.all([
        fetchFixtures(supabase),
        fetchMyPredictions(supabase, session!.uid),
        fetchResults(supabase),
      ]);
      const list = fx
        .filter((f) => mine.has(f.id))
        .sort((a, b) => b.kickoff_utc.localeCompare(a.kickoff_utc))
        .map((f) => ({ fx: f, pred: mine.get(f.id)!, result: results.get(f.id) }));
      setRows(list);
      setLoading(false);
    })();
  }, [supabase, session]);

  if (loading) return <p className="py-10 text-center text-slate-500">Loading…</p>;

  const earned = rows.reduce((sum, r) => {
    const p = computeMatchPoints(r.pred, r.fx, r.result);
    return sum + (p?.total ?? 0);
  }, 0);

  return (
    <div className="space-y-4">
      <div className="card flex items-center justify-between p-4">
        <div>
          <div className="label">Match points earned</div>
          <div className="font-display text-3xl font-bold text-accent">{earned}</div>
        </div>
        <div className="text-right text-sm text-slate-400">
          {rows.length} prediction{rows.length === 1 ? "" : "s"} made
        </div>
      </div>

      {rows.length === 0 && (
        <p className="py-8 text-center text-sm text-slate-500">
          You haven't made any picks yet — head to Matches.
        </p>
      )}

      {rows.map(({ fx, pred, result }) => {
        const pts = computeMatchPoints(pred, fx, result);
        const locked = fx.excluded || isKickoffLocked(fx.kickoff_utc);
        return (
          <div key={fx.id} className="card p-3">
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
                  Result {fx.score_home}–{fx.score_away} ·{" "}
                  <span className="font-bold text-accent">+{pts?.total ?? 0}</span>
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
