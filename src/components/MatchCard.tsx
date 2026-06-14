import { useState } from "react";
import { motion } from "framer-motion";
import { useSession } from "../store/session";
import { useSettings } from "../store/settings";
import { isKickoffLocked, formatIST } from "../lib/time";
import { stageShort } from "../lib/labels";
import { computeMatchPoints } from "../lib/scoring";
import { CountdownBadge } from "./CountdownBadge";
import { ScoreInput } from "./ScoreInput";
import { ScorerPicker } from "./ScorerPicker";
import { Flag } from "./Flag";
import { tapScale } from "./Motion";
import type { Fixture, MatchPrediction, MatchResult, SquadPlayer } from "../types";

export interface OtherPick {
  name: string;
  pred_home: number;
  pred_away: number;
  pred_scorer_name: string | null;
}

interface Props {
  fixture: Fixture;
  myPred?: MatchPrediction;
  result?: MatchResult;
  squads: Map<string, SquadPlayer[]>;
  others?: OtherPick[];
  onSaved: () => void;
}

export function MatchCard({ fixture, myPred, result, squads, others, onSaved }: Props) {
  const { session, supabase } = useSession();
  const { settings } = useSettings();
  const locked = fixture.excluded || isKickoffLocked(fixture.kickoff_utc, settings.lock_buffer_minutes);
  const finished = fixture.status === "finished";

  // Default displayed score is 0–0, but a pick only counts once saved (myPred exists).
  const [home, setHome] = useState<number>(myPred?.pred_home ?? 0);
  const [away, setAway] = useState<number>(myPred?.pred_away ?? 0);
  const [scorerId, setScorerId] = useState<string | null>(myPred?.pred_scorer_id ?? null);
  const [scorerName, setScorerName] = useState<string | null>(myPred?.pred_scorer_name ?? null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const points = myPred
    ? computeMatchPoints(
        { pred_home: myPred.pred_home, pred_away: myPred.pred_away, pred_scorer_name: myPred.pred_scorer_name },
        fixture,
        result,
        settings.points,
      )
    : null;

  async function save() {
    setSaving(true);
    setMsg(null);
    const { error } = await supabase.from("match_predictions").upsert(
      {
        player_id: session!.uid,
        fixture_id: fixture.id,
        pred_home: home,
        pred_away: away,
        pred_scorer_id: scorerId,
        pred_scorer_name: scorerName,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "player_id,fixture_id" },
    );
    setSaving(false);
    if (error) {
      setMsg(error.message.includes("policy") ? "Match is locked." : error.message);
    } else {
      setMsg("Locked in ✓");
      onSaved();
      setTimeout(() => setMsg(null), 1500);
    }
  }

  if (fixture.excluded) {
    return (
      <div className="card p-4 opacity-50">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>{stageShort(fixture.stage, fixture.group)}</span>
          <span className="pill bg-white/5 text-slate-400">Excluded</span>
        </div>
        <div className="mt-2 flex items-center justify-center gap-2 font-display font-semibold">
          <Flag team={fixture.team_home} /> {fixture.team_home}
          <span className="text-slate-500">vs</span>
          {fixture.team_away} <Flag team={fixture.team_away} />
        </div>
        <p className="mt-1 text-center text-xs text-slate-500">
          Kicked off before the game went live — no entry, no points.
        </p>
      </div>
    );
  }

  return (
    <motion.div
      className="card p-4"
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25 }}
    >
      {/* header */}
      <div className="flex items-center justify-between">
        <span className="pill bg-white/5 text-slate-300">{stageShort(fixture.stage, fixture.group)}</span>
        <CountdownBadge target={fixture.kickoff_utc} bufferMin={settings.lock_buffer_minutes} />
      </div>

      {/* teams + score */}
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex items-center justify-end gap-2 text-right font-display text-base font-semibold">
          {fixture.team_home}
          <Flag team={fixture.team_home} className="h-5 w-7" />
        </div>
        <div className="flex items-center gap-3">
          {finished ? (
            <span className="text-2xl font-display font-bold tabular-nums text-accent">
              {fixture.score_home}–{fixture.score_away}
            </span>
          ) : (
            <span className="text-sm text-slate-500">vs</span>
          )}
        </div>
        <div className="flex items-center gap-2 text-left font-display text-base font-semibold">
          <Flag team={fixture.team_away} className="h-5 w-7" />
          {fixture.team_away}
        </div>
      </div>

      <div className="mt-1 text-center text-xs text-slate-400">{formatIST(fixture.kickoff_utc)}</div>

      {/* prediction inputs */}
      {!locked && (
        <>
          {!myPred && (
            <div className="mt-3 text-center">
              <span className="pill bg-amber-500/15 text-amber-300">⚠ Not submitted yet</span>
            </div>
          )}
          <div className="mt-3 flex items-start justify-center gap-6">
            <ScoreInput label={fixture.team_home} value={home} onChange={setHome} />
            <ScoreInput label={fixture.team_away} value={away} onChange={setAway} />
          </div>
          <div className="mt-3">
            <ScorerPicker
              label="Goal scorer (optional)"
              teams={[{ name: fixture.team_home }, { name: fixture.team_away }]}
              squadsByTeam={squads}
              selectedId={scorerId}
              selectedName={scorerName}
              onChange={({ id, name }) => {
                setScorerId(id);
                setScorerName(name);
              }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-400">{msg}</span>
            <motion.button {...tapScale} className="btn-accent" onClick={save} disabled={saving}>
              {saving ? "Saving…" : "That's my pick, let's go!"}
            </motion.button>
          </div>
        </>
      )}

      {/* my locked pick + points */}
      {locked && myPred && (
        <div className="mt-4 rounded-xl bg-ink-800/70 p-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Your pick</span>
            <span className="font-display font-bold">
              {myPred.pred_home}–{myPred.pred_away}
              {myPred.pred_scorer_name ? ` · ${myPred.pred_scorer_name}` : ""}
            </span>
          </div>
          {points && (
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              <span className={`pill ${points.result ? "bg-accent/15 text-accent" : "bg-white/5 text-slate-400"}`}>
                {points.resultLabel === "exact"
                  ? `Exact +${settings.points.exact}`
                  : points.resultLabel === "outcome"
                    ? `Outcome +${settings.points.outcome}`
                    : "Result +0"}
              </span>
              <span className={`pill ${points.scorer ? "bg-pitch/15 text-pitch" : "bg-white/5 text-slate-400"}`}>
                Scorer +{points.scorer}
              </span>
              <span className="pill bg-white/10 text-white">Total +{points.total}</span>
            </div>
          )}
        </div>
      )}

      {locked && !myPred && (
        <p className="mt-4 text-center text-xs text-slate-500">No pick submitted — locked.</p>
      )}

      {/* others' picks (visible only once locked) */}
      {locked && others && others.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-xs font-semibold text-slate-400">
            Everyone's picks ({others.length})
          </summary>
          <ul className="mt-2 space-y-1">
            {others.map((o) => (
              <li key={o.name} className="flex items-center justify-between text-xs">
                <span className="text-slate-300">{o.name}</span>
                <span className="tabular-nums text-slate-400">
                  {o.pred_home}–{o.pred_away}
                  {o.pred_scorer_name ? ` · ${o.pred_scorer_name}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {finished && result && result.scorers.length > 0 && (
        <p className="mt-2 text-center text-[11px] text-slate-500">
          ⚽ {result.scorers.map((s) => s.player_name).join(", ")}
        </p>
      )}
    </motion.div>
  );
}
