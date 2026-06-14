import { useEffect, useState } from "react";
import { useSession } from "../store/session";
import { fetchMyTournament, fetchTeams } from "../lib/api";
import { useCountdown } from "../hooks/useCountdown";
import { formatCountdown } from "../lib/time";
import { TOURNAMENT_PICKS_LOCK_UTC, POINTS } from "../lib/config";
import type { Team, TournamentPrediction } from "../types";

export function TournamentPicks() {
  const { session, supabase } = useSession();
  const [teams, setTeams] = useState<Team[]>([]);
  const [pred, setPred] = useState<TournamentPrediction | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const lock = useCountdown(TOURNAMENT_PICKS_LOCK_UTC);
  const locked = lock.done;

  useEffect(() => {
    (async () => {
      const [t, p] = await Promise.all([
        fetchTeams(supabase),
        fetchMyTournament(supabase, session!.uid),
      ]);
      setTeams(t);
      setPred(
        p ?? {
          player_id: session!.uid,
          champion_team_id: null,
          golden_boot_player: null,
          golden_glove_player: null,
          dark_horse_team_id: null,
        },
      );
      setLoading(false);
    })();
  }, [supabase, session]);

  async function save() {
    if (!pred) return;
    setSaving(true);
    setMsg(null);
    const { error } = await supabase.from("tournament_predictions").upsert(
      { ...pred, player_id: session!.uid, updated_at: new Date().toISOString() },
      { onConflict: "player_id" },
    );
    setSaving(false);
    setMsg(error ? (error.message.includes("policy") ? "Picks are locked." : error.message) : "Saved ✓");
    if (!error) setTimeout(() => setMsg(null), 1500);
  }

  if (loading || !pred) return <p className="py-10 text-center text-slate-500">Loading…</p>;

  const set = (patch: Partial<TournamentPrediction>) => setPred({ ...pred, ...patch });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">⭐ Tournament Picks</h1>
        <span className={`pill ${locked ? "bg-white/5 text-slate-400" : "bg-accent/15 text-accent"}`}>
          {locked ? "🔒 Locked" : `Locks in ${formatCountdown(lock)}`}
        </span>
      </div>
      <p className="text-sm text-slate-400">
        Lock at the first Round-of-32 kickoff. Champion +{POINTS.CHAMPION}, Golden Boot +
        {POINTS.GOLDEN_BOOT}, Golden Glove +{POINTS.GOLDEN_GLOVE}, Dark Horse +{POINTS.DARK_HORSE}.
      </p>

      <Field label={`🏆 Champion (+${POINTS.CHAMPION})`}>
        <select
          className="input w-full appearance-none"
          disabled={locked}
          value={pred.champion_team_id ?? ""}
          onChange={(e) => set({ champion_team_id: e.target.value || null })}
        >
          <option value="">— Pick a team —</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </Field>

      <Field label={`👟 Golden Boot — top scorer (+${POINTS.GOLDEN_BOOT})`}>
        <input
          className="input w-full"
          disabled={locked}
          placeholder="Player name"
          value={pred.golden_boot_player ?? ""}
          onChange={(e) => set({ golden_boot_player: e.target.value || null })}
        />
      </Field>

      <Field label={`🧤 Golden Glove — best keeper (+${POINTS.GOLDEN_GLOVE})`}>
        <input
          className="input w-full"
          disabled={locked}
          placeholder="Player name"
          value={pred.golden_glove_player ?? ""}
          onChange={(e) => set({ golden_glove_player: e.target.value || null })}
        />
      </Field>

      <Field label={`🐎 Dark Horse — non-top-20 team reaching QF+ (+${POINTS.DARK_HORSE})`}>
        <select
          className="input w-full appearance-none"
          disabled={locked}
          value={pred.dark_horse_team_id ?? ""}
          onChange={(e) => set({ dark_horse_team_id: e.target.value || null })}
        >
          <option value="">— Pick a team —</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
              {t.in_top20 ? " (Top 20 — not eligible)" : ""}
            </option>
          ))}
        </select>
      </Field>

      {!locked && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">{msg}</span>
          <button className="btn-accent" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save picks"}
          </button>
        </div>
      )}
      {locked && <p className="text-center text-sm text-slate-500">{msg ?? "These picks are now locked."}</p>}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="card space-y-1.5 p-4">
      <label className="label">{label}</label>
      {children}
    </div>
  );
}
