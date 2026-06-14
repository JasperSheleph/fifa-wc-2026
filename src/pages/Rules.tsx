import { useSettings } from "../store/settings";
import { formatIST } from "../lib/time";
import { FadeIn } from "../components/Motion";

export function Rules() {
  const { settings } = useSettings();
  const P = settings.points;

  const matchRules = [
    { icon: "🎯", title: "Exact scoreline", pts: P.exact, desc: "Predict the precise full-time score. Replaces the outcome points — they don't stack." },
    { icon: "✅", title: "Correct outcome", pts: P.outcome, desc: "Right winner or a draw, but wrong score." },
    { icon: "⚽", title: "Goal scorer", pts: P.scorer, desc: "Your picked scorer (one per match) finds the net." },
  ];
  const tourRules = [
    { icon: "🏆", title: "Champion", pts: P.champion, desc: "Pick the World Cup winner." },
    { icon: "👟", title: "Golden Boot", pts: P.golden_boot, desc: "Top scorer of the tournament." },
    { icon: "🧤", title: "Golden Glove", pts: P.golden_glove, desc: "Best goalkeeper of the tournament." },
    { icon: "🐎", title: "Dark Horse", pts: P.dark_horse, desc: "A team NOT in the frozen FIFA Top-20 that reaches the quarter-finals or beyond." },
  ];

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">📖 Rules &amp; Scoring</h1>

      <FadeIn>
        <Section title="Per match">
          {matchRules.map((r) => <RuleRow key={r.title} {...r} />)}
        </Section>
      </FadeIn>

      <FadeIn delay={0.05}>
        <Section title="Tournament-wide">
          {tourRules.map((r) => <RuleRow key={r.title} {...r} />)}
        </Section>
      </FadeIn>

      <FadeIn delay={0.1}>
        <div className="card space-y-2 p-4 text-sm text-slate-300">
          <h2 className="font-display font-bold text-slate-100">How it works</h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>All times shown in <b>IST</b> (UTC+5:30).</li>
            <li>
              Each match <b>locks at kickoff</b>
              {settings.lock_buffer_minutes > 0 ? ` (minus ${settings.lock_buffer_minutes} min)` : ""}. After
              lock you can't add or change that pick, and everyone's picks become visible.
            </li>
            <li>If you never save a pick, it counts as a <b>miss</b> — a shown 0–0 is not submitted for you.</li>
            <li>
              Tournament picks (champion / boot / glove / dark horse) lock at the first Round-of-32 kickoff:{" "}
              <b>{formatIST(settings.tournament_picks_lock_utc)}</b>.
            </li>
            <li>Matches that kicked off before the game went live are <b>excluded</b> — greyed out, no points.</li>
            <li>Scores sync automatically every 30 minutes and the leaderboard recomputes.</li>
          </ul>
        </div>
      </FadeIn>

      {settings.rules_notes && (
        <FadeIn delay={0.15}>
          <div className="card p-4">
            <h2 className="mb-2 font-display font-bold">Notes from the admin</h2>
            <p className="whitespace-pre-line text-sm text-slate-300">{settings.rules_notes}</p>
          </div>
        </FadeIn>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-2 font-display text-lg font-bold">{title}</h2>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function RuleRow({ icon, title, pts, desc }: { icon: string; title: string; pts: number; desc: string }) {
  return (
    <div className="card flex items-start gap-3 p-3">
      <span className="text-2xl">{icon}</span>
      <div className="flex-1">
        <div className="flex items-center justify-between">
          <span className="font-semibold">{title}</span>
          <span className="pill bg-accent/15 text-accent">+{pts}</span>
        </div>
        <p className="mt-0.5 text-xs text-slate-400">{desc}</p>
      </div>
    </div>
  );
}
