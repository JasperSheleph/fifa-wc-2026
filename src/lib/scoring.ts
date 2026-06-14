import { DEFAULT_POINTS } from "./config";
import type { Fixture, MatchPrediction, MatchResult, Points } from "../types";

export interface MatchPointDetail {
  result: number;
  resultLabel: "exact" | "outcome" | "miss";
  scorer: number;
  total: number;
}

// Client-side mirror of the SQL scoring (for display only; DB is authoritative).
// Point values come from settings (admin-editable); defaults used as fallback.
export function computeMatchPoints(
  pred: Pick<MatchPrediction, "pred_home" | "pred_away" | "pred_scorer_name">,
  fixture: Pick<Fixture, "score_home" | "score_away" | "status">,
  result?: MatchResult,
  points: Points = DEFAULT_POINTS,
): MatchPointDetail | null {
  if (
    fixture.status !== "finished" ||
    fixture.score_home == null ||
    fixture.score_away == null
  ) {
    return null;
  }
  const exact = pred.pred_home === fixture.score_home && pred.pred_away === fixture.score_away;
  const sameOutcome =
    Math.sign(pred.pred_home - pred.pred_away) ===
    Math.sign(fixture.score_home - fixture.score_away);

  let result_pts = 0;
  let resultLabel: MatchPointDetail["resultLabel"] = "miss";
  if (exact) {
    result_pts = points.exact;
    resultLabel = "exact";
  } else if (sameOutcome) {
    result_pts = points.outcome;
    resultLabel = "outcome";
  }

  let scorer = 0;
  const name = pred.pred_scorer_name?.trim().toLowerCase();
  if (name && result?.scorers?.some((s) => s.player_name.trim().toLowerCase() === name)) {
    scorer = points.scorer;
  }

  return { result: result_pts, resultLabel, scorer, total: result_pts + scorer };
}

// "Right" prediction = at least one of (outcome, exact) correct. Used for accuracy %.
export function isPredictionRight(detail: MatchPointDetail | null): boolean {
  return !!detail && detail.result > 0;
}
