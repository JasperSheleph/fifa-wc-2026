import { useMemo, useState } from "react";
import { Flag } from "./Flag";
import type { SquadPlayer } from "../types";

export interface PickerTeam {
  name: string;
  fifaCode?: string | null;
}

interface Props {
  label: string;
  teams: PickerTeam[]; // 2 for a match, all 48 for tournament
  squadsByTeam: Map<string, SquadPlayer[]>;
  selectedId: string | null;
  selectedName: string | null;
  disabled?: boolean;
  onChange: (sel: { id: string | null; name: string | null }) => void;
}

// Two-step picker: choose country → search & pick a player. Falls back to free
// text when a squad is missing. Single selection.
export function ScorerPicker({
  label,
  teams,
  squadsByTeam,
  selectedId,
  selectedName,
  disabled,
  onChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const [country, setCountry] = useState<string | null>(teams.length === 1 ? teams[0].name : null);
  const [countryQuery, setCountryQuery] = useState("");
  const [playerQuery, setPlayerQuery] = useState("");

  const manyTeams = teams.length > 4;

  const filteredTeams = useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    return q ? teams.filter((t) => t.name.toLowerCase().includes(q)) : teams;
  }, [teams, countryQuery]);

  const squad = country ? (squadsByTeam.get(country) ?? []) : [];
  const filteredPlayers = useMemo(() => {
    const q = playerQuery.trim().toLowerCase();
    return q ? squad.filter((p) => p.player_name.toLowerCase().includes(q)) : squad;
  }, [squad, playerQuery]);

  const noSquadAnywhere = teams.every((t) => (squadsByTeam.get(t.name) ?? []).length === 0);

  function choose(p: SquadPlayer) {
    onChange({ id: p.id, name: p.player_name });
    setOpen(false);
  }

  if (noSquadAnywhere) {
    return (
      <div className="flex flex-col gap-1">
        <span className="label">{label}</span>
        <input
          className="input"
          placeholder="Type a player name…"
          disabled={disabled}
          value={selectedName ?? ""}
          onChange={(e) => onChange({ id: null, name: e.target.value || null })}
        />
        <span className="text-[11px] text-slate-500">Squad list unavailable — free text.</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="label">{label}</span>

      {/* current selection / open button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center justify-between rounded-xl border border-white/10 bg-ink-800 px-3 py-2 text-left text-sm hover:border-accent/50"
      >
        <span className={selectedName ? "text-slate-100" : "text-slate-500"}>
          {selectedName ? `⚽ ${selectedName}` : "Pick a scorer…"}
        </span>
        <span className="flex items-center gap-2">
          {selectedName && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onChange({ id: null, name: null });
              }}
              className="text-slate-500 hover:text-rose-400"
            >
              ✕
            </span>
          )}
          <span className="text-slate-500">{open ? "▲" : "▼"}</span>
        </span>
      </button>

      {open && !disabled && (
        <div className="rounded-xl border border-white/10 bg-ink-800/90 p-2">
          {/* step 1: country */}
          {!country || manyTeams ? (
            <>
              {manyTeams && (
                <input
                  autoFocus
                  className="input mb-2 w-full text-sm"
                  placeholder="Search country…"
                  value={countryQuery}
                  onChange={(e) => setCountryQuery(e.target.value)}
                />
              )}
              <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto">
                {filteredTeams.map((t) => (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => {
                      setCountry(t.name);
                      setPlayerQuery("");
                    }}
                    className={`pill border border-white/10 ${
                      country === t.name ? "bg-accent text-ink-900" : "bg-white/5 text-slate-200"
                    }`}
                  >
                    <Flag team={t.name} fifaCode={t.fifaCode} className="h-3 w-4" />
                    {t.name}
                  </button>
                ))}
              </div>
            </>
          ) : null}

          {/* step 2: player */}
          {country && (
            <div className="mt-2">
              <div className="mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                  <Flag team={country} className="h-3 w-4" /> {country}
                </span>
                {teams.length > 1 && (
                  <button
                    type="button"
                    className="text-[11px] text-slate-500 hover:text-accent"
                    onClick={() => setCountry(null)}
                  >
                    change country
                  </button>
                )}
              </div>
              <input
                className="input mb-2 w-full text-sm"
                placeholder="Search player…"
                value={playerQuery}
                onChange={(e) => setPlayerQuery(e.target.value)}
              />
              <div className="max-h-44 space-y-0.5 overflow-y-auto">
                {filteredPlayers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => choose(p)}
                    className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm hover:bg-white/5 ${
                      selectedId === p.id ? "bg-accent/15 text-accent" : "text-slate-200"
                    }`}
                  >
                    <span>{p.player_name}</span>
                    {p.position && <span className="text-[11px] text-slate-500">{p.position}</span>}
                  </button>
                ))}
                {filteredPlayers.length === 0 && (
                  <p className="px-2 py-2 text-xs text-slate-500">No players match.</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
