// Spec tests for the two pieces of pure logic that must be exactly right:
//  1) openfootball kickoff parsing ("HH:MM UTC±N" + date -> UTC instant)
//  2) the per-match + tournament scoring rules
//
// These mirror, line-for-line, the rules implemented in:
//   supabase/functions/_shared/openfootball.ts  (parseKickoffUtc)
//   src/lib/scoring.ts + supabase/migrations/0003_functions_views.sql
// The DB function is the runtime source of truth; this is the executable spec.
import { test } from "node:test";
import assert from "node:assert/strict";

// ─── 1. Kickoff parsing (copy of parseKickoffUtc) ────────────────────────────
function parseKickoffUtc(date, time) {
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
  return new Date(localMs - offsetMin * 60000).toISOString();
}

test("kickoff: 13:00 UTC-6 on 2026-06-11 -> 19:00 UTC", () => {
  assert.equal(parseKickoffUtc("2026-06-11", "13:00 UTC-6"), "2026-06-11T19:00:00.000Z");
});

test("kickoff: UTC-4 offset", () => {
  assert.equal(parseKickoffUtc("2026-06-28", "12:00 UTC-4"), "2026-06-28T16:00:00.000Z");
});

test("kickoff: half-hour positive offset (e.g. UTC+5:30)", () => {
  assert.equal(parseKickoffUtc("2026-07-01", "20:00 UTC+5:30"), "2026-07-01T14:30:00.000Z");
});

// IST display = UTC + 5:30. 19:00Z -> 00:30 next day IST.
function istHourMin(iso) {
  const d = new Date(new Date(iso).getTime() + (5 * 60 + 30) * 60000);
  return [d.getUTCHours(), d.getUTCMinutes()];
}
test("IST display offset", () => {
  assert.deepEqual(istHourMin("2026-06-11T19:00:00.000Z"), [0, 30]);
});

// ─── 2. Scoring (mirror of computeMatchPoints / recompute_scores) ────────────
// Point values now come from settings (admin-editable); defaults shown here.
const POINTS = { EXACT: 5, OUTCOME: 2, SCORER: 1 };

function matchPoints(pred, actual, scorers = [], pts = POINTS) {
  let result = 0;
  const exact = pred.h === actual.h && pred.a === actual.a;
  const sameOutcome = Math.sign(pred.h - pred.a) === Math.sign(actual.h - actual.a);
  if (exact) result = pts.EXACT;
  else if (sameOutcome) result = pts.OUTCOME;
  let scorer = 0;
  if (pred.scorer && scorers.map((s) => s.toLowerCase()).includes(pred.scorer.toLowerCase())) {
    scorer = pts.SCORER;
  }
  return result + scorer;
}

// "right" = at least one of outcome/score correct (drives accuracy %)
function isRight(pred, actual) {
  return matchPoints(pred, actual) >= POINTS.OUTCOME && (
    pred.h === actual.h && pred.a === actual.a
      ? true
      : Math.sign(pred.h - pred.a) === Math.sign(actual.h - actual.a)
  );
}

test("exact scoreline = 5 (and does not stack with outcome)", () => {
  assert.equal(matchPoints({ h: 2, a: 1 }, { h: 2, a: 1 }), 5);
});
test("correct outcome, wrong score = 2", () => {
  assert.equal(matchPoints({ h: 3, a: 1 }, { h: 2, a: 0 }), 2);
});
test("exact draw = 5", () => {
  assert.equal(matchPoints({ h: 2, a: 2 }, { h: 2, a: 2 }), 5);
});
test("correct draw, wrong score = 2", () => {
  assert.equal(matchPoints({ h: 1, a: 1 }, { h: 2, a: 2 }), 2);
});
test("wrong outcome = 0", () => {
  assert.equal(matchPoints({ h: 0, a: 1 }, { h: 2, a: 0 }), 0);
});
test("scorer adds +1 on top of result", () => {
  assert.equal(matchPoints({ h: 2, a: 1, scorer: "Messi" }, { h: 2, a: 1 }, ["Messi"]), 6);
});
test("admin-overridden point values are respected", () => {
  const custom = { EXACT: 7, OUTCOME: 3, SCORER: 2 };
  assert.equal(matchPoints({ h: 1, a: 0 }, { h: 1, a: 0 }, [], custom), 7);
  assert.equal(matchPoints({ h: 3, a: 0 }, { h: 1, a: 0 }, [], custom), 3);
  assert.equal(matchPoints({ h: 1, a: 0, scorer: "Kane" }, { h: 1, a: 0 }, ["Kane"], custom), 9);
});
test("accuracy: exact and correct-outcome both count as 'right', misses don't", () => {
  assert.equal(isRight({ h: 2, a: 1 }, { h: 2, a: 1 }), true); // exact
  assert.equal(isRight({ h: 3, a: 1 }, { h: 2, a: 0 }), true); // outcome
  assert.equal(isRight({ h: 0, a: 1 }, { h: 2, a: 0 }), false); // wrong
});
test("scorer match is case-insensitive and works even on a missed result", () => {
  assert.equal(matchPoints({ h: 0, a: 0, scorer: "mbappé" }, { h: 1, a: 0 }, ["Mbappé"]), 1);
});

// ─── Tournament rules ────────────────────────────────────────────────────────
const T = { CHAMPION: 15, BOOT: 10, GLOVE: 10, DARK_HORSE: 10 };

function darkHorsePoints(team) {
  // non-top-20 AND reached quarter-final or beyond
  return !team.in_top20 && team.reachedQF ? T.DARK_HORSE : 0;
}
test("dark horse: non-top-20 reaching QF = 10", () => {
  assert.equal(darkHorsePoints({ in_top20: false, reachedQF: true }), 10);
});
test("dark horse: top-20 team scores 0 even if it reaches QF", () => {
  assert.equal(darkHorsePoints({ in_top20: true, reachedQF: true }), 0);
});
test("dark horse: non-top-20 not reaching QF = 0", () => {
  assert.equal(darkHorsePoints({ in_top20: false, reachedQF: false }), 0);
});
test("champion / boot / glove are 15 / 10 / 10", () => {
  assert.equal(T.CHAMPION, 15);
  assert.equal(T.BOOT, 10);
  assert.equal(T.GLOVE, 10);
});
