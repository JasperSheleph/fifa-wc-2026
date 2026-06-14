import type { SquadPlayer } from "../types";

interface Props {
  homeTeam: string;
  awayTeam: string;
  homeSquad: SquadPlayer[];
  awaySquad: SquadPlayer[];
  scorerId: string | null;
  scorerName: string | null;
  disabled?: boolean;
  onChange: (sel: { id: string | null; name: string | null }) => void;
}

// Goal-scorer pick (max 1). Uses squad dropdown when squads exist, otherwise
// falls back to a free-text input (handles openfootball squads being missing).
export function ScorerSelect({
  homeTeam,
  awayTeam,
  homeSquad,
  awaySquad,
  scorerId,
  scorerName,
  disabled,
  onChange,
}: Props) {
  const hasSquads = homeSquad.length > 0 || awaySquad.length > 0;

  if (!hasSquads) {
    return (
      <div className="flex flex-col gap-1">
        <span className="label">Goal scorer (optional)</span>
        <input
          className="input"
          placeholder="Type a player name…"
          disabled={disabled}
          value={scorerName ?? ""}
          onChange={(e) => onChange({ id: null, name: e.target.value || null })}
        />
        <span className="text-[11px] text-slate-500">Squad list unavailable — free text.</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="label">Goal scorer (optional)</span>
      <select
        className="input appearance-none"
        disabled={disabled}
        value={scorerId ?? ""}
        onChange={(e) => {
          const id = e.target.value || null;
          const found = [...homeSquad, ...awaySquad].find((p) => p.id === id);
          onChange({ id, name: found?.player_name ?? null });
        }}
      >
        <option value="">— No scorer pick —</option>
        {homeSquad.length > 0 && (
          <optgroup label={homeTeam}>
            {homeSquad.map((p) => (
              <option key={p.id} value={p.id}>
                {p.player_name}
                {p.position ? ` (${p.position})` : ""}
              </option>
            ))}
          </optgroup>
        )}
        {awaySquad.length > 0 && (
          <optgroup label={awayTeam}>
            {awaySquad.map((p) => (
              <option key={p.id} value={p.id}>
                {p.player_name}
                {p.position ? ` (${p.position})` : ""}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </div>
  );
}
