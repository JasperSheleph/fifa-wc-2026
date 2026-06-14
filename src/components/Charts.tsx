// Lightweight hand-rolled SVG charts (no chart library) to keep the bundle small.

export function LineChart({ data, height = 90 }: { data: number[]; height?: number }) {
  if (data.length === 0) return <p className="py-6 text-center text-xs text-slate-500">No finished matches yet.</p>;
  const w = 320;
  const h = height;
  const pad = 6;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = max - min || 1;
  const stepX = data.length > 1 ? (w - pad * 2) / (data.length - 1) : 0;
  const pts = data.map((v, i) => {
    const x = pad + i * stepX;
    const y = h - pad - ((v - min) / span) * (h - pad * 2);
    return [x, y] as const;
  });
  const path = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${path} L${pts[pts.length - 1][0].toFixed(1)},${h - pad} L${pad},${h - pad} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" preserveAspectRatio="none">
      <path d={area} fill="rgb(var(--accent-rgb) / 0.12)" />
      <path d={path} fill="none" stroke="rgb(var(--accent-rgb))" strokeWidth={2} strokeLinejoin="round" />
      {pts.length <= 30 &&
        pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2} fill="rgb(var(--accent-rgb))" />)}
    </svg>
  );
}

export function BarChart({ items }: { items: { label: string; value: number }[] }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <div className="space-y-2">
      {items.map((it) => (
        <div key={it.label} className="flex items-center gap-2">
          <span className="w-24 shrink-0 truncate text-xs text-slate-400">{it.label}</span>
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${(it.value / max) * 100}%` }}
            />
          </div>
          <span className="w-8 text-right text-xs font-semibold tabular-nums">{it.value}</span>
        </div>
      ))}
    </div>
  );
}
