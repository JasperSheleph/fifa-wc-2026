import { useEffect, useMemo, useState } from "react";
import { useSession } from "../store/session";
import { useSettings } from "../store/settings";
import { fetchMyTournament, fetchSquadsByTeam, fetchTeams } from "../lib/api";
import { useCountdown } from "../hooks/useCountdown";
import { formatCountdown } from "../lib/time";
import { TeamSelect } from "../components/TeamSelect";
import { ScorerPicker, type PickerTeam } from "../components/ScorerPicker";
import type { SquadPlayer, Team, TournamentPrediction } from "../types";

export function TournamentPicks() {
  const { session, supabase } = useSession();
  const { settings } = useSettings();
  const [teams, setTeams] = useState<Team[]>([]);
  const [squads, setSquads] = useState<Map<string, SquadPlayer[]>>(new Map());
  const [pred, setPred] = useState<TournamentPrediction | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const lock = useCountdown(settings.tournament_picks_lock_utc);
  const locked = lock.done;

  useEffect(() => {
    (async () => {
      const [t, sq, p] = await Promise.all([
        fetchTeams(supabase),
        fetchSquadsByTeam(supabase),
        fetchMyTournament(supabase, session!.uid),
      ]);
      setTeams(t);
      setSquads(sq);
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

  const pickerTeams = useMemo<PickerTeam[]>(
    () => teams.map((t) => ({ name: t.name, fifaCode: t.fifa_code })),
    [teams],
  );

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
  const P = settings.points;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">⭐ Tournament Picks</h1>
        <span className={`pill ${locked ? "bg-white/5 text-slate-400" : "bg-accent/15 text-accent"}`}>
          {locked ? "🔒 Locked" : `Locks in ${formatCountdown(lock)}`}
        </span>
      </div>
      <p className="text-sm text-slate-400">
        Lock at the first Round-of-32 kickoff. Champion +{P.champion}, Golden Boot +{P.golden_boot},
        Golden Glove +{P.golden_glove}, Dark Horse +{P.dark_horse}.
      </p>

      <Field label={`🏆 Champion (+${P.champion})`}>
        <TeamSelect teams={teams} value={pred.champion_team_id} disabled={locked}
          onChange={(id) => set({ champion_team_id: id })} />
      </Field>

      <Field label={`👟 Golden Boot — top scorer (+${P.golden_boot})`}>
        <ScorerPicker
          label=""
          teams={pickerTeams}
          squadsByTeam={squads}
          selectedId={null}
          selectedName={pred.golden_boot_player}
          disabled={locked}
          onChange={({ name }) => set({ golden_boot_player: name })}
        />
      </Field>

      <Field label={`🧤 Golden Glove — best keeper (+${P.golden_glove})`}>
        <ScorerPicker
          label=""
          teams={pickerTeams}
          squadsByTeam={squads}
          selectedId={null}
          selectedName={pred.golden_glove_player}
          disabled={locked}
          onChange={({ name }) => set({ golden_glove_player: name })}
        />
      </Field>

      <Field label={`🐎 Dark Horse — non-top-20 team reaching QF+ (+${P.dark_horse})`}>
        <TeamSelect
          teams={teams}
          value={pred.dark_horse_team_id}
          disabled={locked}
          note={(t) => (t.in_top20 ? "Top 20 — not eligible" : null)}
          onChange={(id) => set({ dark_horse_team_id: id })}
        />
      </Field>

      {!locked && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">{msg}</span>
          <button className="btn-accent" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "That's my pick, let's go!"}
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
