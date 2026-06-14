import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useSession } from "../store/session";
import { useSettings } from "../store/settings";
import { fetchLeaderboard } from "../lib/api";
import { LeaderboardTable } from "../components/LeaderboardTable";
import { FadeIn } from "../components/Motion";
import type { LeaderboardRow } from "../types";

export function Home() {
  const { session, supabase } = useSession();
  const { settings } = useSettings();
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setRows(await fetchLeaderboard(supabase));
      } finally {
        setLoading(false);
      }
    })();
  }, [supabase]);

  return (
    <div className="space-y-6">
      {/* hero welcome */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="card relative overflow-hidden p-6"
      >
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-accent/10 blur-2xl" />
        <div className="relative">
          <div className="mb-1 text-xs font-semibold uppercase tracking-[0.3em] text-accent">
            Welcome to Zumaka
          </div>
          <h1 className="font-display text-3xl font-bold leading-tight">
            Hey {session?.name?.split(" ")[0] ?? "there"} 👋
          </h1>
          {settings.welcome_message && (
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-300">
              {settings.welcome_message}
            </p>
          )}
        </div>
      </motion.div>

      {/* rankings */}
      <FadeIn>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">🏆 Leaderboard</h2>
          <span className="text-xs text-slate-500">tap a row for breakdown</span>
        </div>
        {loading ? (
          <p className="py-10 text-center text-slate-500">Loading…</p>
        ) : (
          <LeaderboardTable rows={rows} meId={session!.uid} />
        )}
      </FadeIn>
    </div>
  );
}
