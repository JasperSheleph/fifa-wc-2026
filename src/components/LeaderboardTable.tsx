import { useState } from "react";
import type { LeaderboardRow } from "../types";

const MEDALS = ["🥇", "🥈", "🥉"];

export function LeaderboardTable({ rows, meId }: { rows: LeaderboardRow[]; meId: string }) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      {rows.map((r) => {
        const isMe = r.player_id === meId;
        const open = openId === r.player_id;
        const b = r.breakdown;
        return (
          <div key={r.player_id} className={`card overflow-hidden ${isMe ? "ring-1 ring-accent/50" : ""}`}>
            <button
              className="flex w-full items-center gap-3 p-3 text-left"
              onClick={() => setOpenId(open ? null : r.player_id)}
            >
              <span className="w-8 text-center font-display text-lg font-bold">
                {r.rank <= 3 ? MEDALS[r.rank - 1] : r.rank}
              </span>
              <span className="flex-1 font-semibold">
                {r.name} {isMe && <span className="text-xs text-accent">(you)</span>}
              </span>
              <span className="font-display text-xl font-bold tabular-nums text-accent">
                {r.total_points}
              </span>
              <span className="text-slate-500">{open ? "▲" : "▼"}</span>
            </button>
            {open && b && (
              <div className="grid grid-cols-2 gap-2 border-t border-white/5 p-3 text-xs sm:grid-cols-4">
                <Stat label="Match pts" value={b.matches?.points ?? 0} />
                <Stat label="Exact scores" value={b.matches?.exact_count ?? 0} />
                <Stat label="Outcomes" value={b.matches?.outcome_count ?? 0} />
                <Stat label="Scorers" value={b.matches?.scorer_count ?? 0} />
                <Stat label="Champion" value={b.tournament?.champion ?? 0} />
                <Stat label="Golden Boot" value={b.tournament?.golden_boot ?? 0} />
                <Stat label="Golden Glove" value={b.tournament?.golden_glove ?? 0} />
                <Stat label="Dark Horse" value={b.tournament?.dark_horse ?? 0} />
              </div>
            )}
          </div>
        );
      })}
      {rows.length === 0 && (
        <p className="py-8 text-center text-sm text-slate-500">No scores yet — check back after the first results.</p>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-ink-800/60 px-2 py-1.5">
      <div className="text-[10px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className="font-display font-bold tabular-nums">{value}</div>
    </div>
  );
}
