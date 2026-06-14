import { useEffect, useState } from "react";
import { useSession } from "../store/session";
import { fetchLeaderboard } from "../lib/api";
import { LeaderboardTable } from "../components/LeaderboardTable";
import type { LeaderboardRow } from "../types";

export function Leaderboard() {
  const { session, supabase } = useSession();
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
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">🏆 Leaderboard</h1>
      <p className="text-sm text-slate-400">
        Tap a row for the points breakdown. Updates after each sync.
      </p>
      {loading ? (
        <p className="py-10 text-center text-slate-500">Loading…</p>
      ) : (
        <LeaderboardTable rows={rows} meId={session!.uid} />
      )}
    </div>
  );
}
