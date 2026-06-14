interface Props {
  label: string;
  value: number | "";
  onChange: (v: number) => void;
  disabled?: boolean;
}

// Big tappable -/+ stepper for a team's predicted goals (mobile-friendly).
export function ScoreInput({ label, value, onChange, disabled }: Props) {
  const v = value === "" ? 0 : value;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="label max-w-[7rem] truncate text-center">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled || v <= 0}
          onClick={() => onChange(Math.max(0, v - 1))}
          className="btn-ghost h-9 w-9 !px-0 text-lg"
          aria-label={`decrease ${label}`}
        >
          –
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={20}
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(Math.max(0, Math.min(20, Number(e.target.value) || 0)))}
          className="input w-14 text-center text-2xl font-display font-bold tabular-nums"
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(Math.min(20, v + 1))}
          className="btn-ghost h-9 w-9 !px-0 text-lg"
          aria-label={`increase ${label}`}
        >
          +
        </button>
      </div>
    </div>
  );
}
