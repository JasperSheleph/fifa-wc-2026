import { POINTS } from "./config";
import type { Fixture, MatchPrediction, MatchResult } from "../types";

export interface MatchPointDetail {
  result: 0 | 2 | 5;
  resultLabel: "exact" | "outcome" | "miss";
  scorer: 0 | 1;
  total: number;
}

// Client-side mirror of the SQL scoring (for display only; DB is authoritative).
export function computeMatchPoints(
  pred: Pick<MatchPrediction, "pred_home" | "pred_away" | "pred_scorer_name">,
  fixture: Pick<Fixture, "score_home" | "score_away" | "status">,
  result?: MatchResult,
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

  let result_pts: 0 | 2 | 5 = 0;
  let resultLabel: MatchPointDetail["resultLabel"] = "miss";
  if (exact) {
    result_pts = POINTS.EXACT_SCORE as 5;
    resultLabel = "exact";
  } else if (sameOutcome) {
    result_pts = POINTS.CORRECT_OUTCOME as 2;
    resultLabel = "outcome";
  }

  let scorer: 0 | 1 = 0;
  const name = pred.pred_scorer_name?.trim().toLowerCase();
  if (name && result?.scorers?.some((s) => s.player_name.trim().toLowerCase() === name)) {
    scorer = POINTS.SCORER as 1;
  }

  return { result: result_pts, resultLabel, scorer, total: result_pts + scorer };
}
