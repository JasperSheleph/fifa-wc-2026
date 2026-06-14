import { useMemo, useState } from "react";
import { Flag } from "./Flag";
import type { Team } from "../types";

interface Props {
  teams: Team[];
  value: string | null; // team id
  disabled?: boolean;
  placeholder?: string;
  note?: (t: Team) => string | null; // optional per-team annotation (e.g. Top-20)
  onChange: (id: string | null) => void;
}

// Searchable team picker with flags, single selection.
export function TeamSelect({ teams, value, disabled, placeholder = "Pick a team…", note, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const selected = teams.find((t) => t.id === value) ?? null;
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? teams.filter((t) => t.name.toLowerCase().includes(s)) : teams;
  }, [teams, q]);

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center justify-between rounded-xl border border-white/10 bg-ink-800 px-3 py-2 text-left text-sm hover:border-accent/50"
      >
        <span className="flex items-center gap-2">
          {selected ? (
            <>
              <Flag team={selected.name} fifaCode={selected.fifa_code} className="h-4 w-6" />
              <span className="text-slate-100">{selected.name}</span>
            </>
          ) : (
            <span className="text-slate-500">{placeholder}</span>
          )}
        </span>
        <span className="flex items-center gap-2">
          {selected && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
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
          <input
            autoFocus
            className="input mb-2 w-full text-sm"
            placeholder="Search team…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <div className="max-h-56 space-y-0.5 overflow-y-auto">
            {filtered.map((t) => {
              const n = note?.(t);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onChange(t.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm hover:bg-white/5 ${
                    value === t.id ? "bg-accent/15 text-accent" : "text-slate-200"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Flag team={t.name} fifaCode={t.fifa_code} className="h-4 w-6" />
                    {t.name}
                  </span>
                  {n && <span className="text-[11px] text-slate-500">{n}</span>}
                </button>
              );
            })}
            {filtered.length === 0 && <p className="px-2 py-2 text-xs text-slate-500">No teams match.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
