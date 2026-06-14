import { useCountdown } from "../hooks/useCountdown";
import { formatCountdown } from "../lib/time";

export function CountdownBadge({ target, bufferMin = 0 }: { target: string; bufferMin?: number }) {
  const c = useCountdown(target, bufferMin);
  const urgent = !c.done && c.totalMs < 60 * 60 * 1000; // < 1h
  return (
    <span
      className={`pill ${
        c.done
          ? "bg-white/5 text-slate-400"
          : urgent
            ? "bg-rose-500/15 text-rose-300 animate-pulse-soft"
            : "bg-accent/15 text-accent"
      }`}
    >
      {c.done ? "🔒 Locked" : `⏱ ${formatCountdown(c)}`}
    </span>
  );
}
