import { useCallback, useEffect, useState } from "react";
import { useSession } from "../store/session";
import {
  fetchAllVisiblePredictions,
  fetchFixtures,
  fetchPlayerNames,
  fetchResults,
  fetchSquadsByTeam,
} from "../lib/api";
import { isKickoffLocked, istDayKey, todayKeyIST } from "../lib/time";
import { MatchCard, type OtherPick } from "../components/MatchCard";
import { ReminderBanner } from "../components/ReminderBanner";
import type { Fixture, MatchPrediction, MatchResult, SquadPlayer } from "../types";

export function Matches() {
  const { session, supabase } = useSession();
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [mine, setMine] = useState<Map<string, MatchPrediction>>(new Map());
  const [results, setResults] = useState<Map<string, MatchResult>>(new Map());
  const [squads, setSquads] = useState<Map<string, SquadPlayer[]>>(new Map());
  const [othersByFixture, setOthersByFixture] = useState<Map<string, OtherPick[]>>(new Map());
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [fx, results, squads, allPreds, names] = await Promise.all([
        fetchFixtures(supabase),
        fetchResults(supabase),
        fetchSquadsByTeam(supabase),
        fetchAllVisiblePredictions(supabase),
        fetchPlayerNames(supabase),
      ]);
      setFixtures(fx);
      setResults(results);
      setSquads(squads);

      const mineMap = new Map<string, MatchPrediction>();
      const others = new Map<string, OtherPick[]>();
      for (const p of allPreds) {
        if (p.player_id === session!.uid) {
          mineMap.set(p.fixture_id, p);
        } else {
          if (!others.has(p.fixture_id)) others.set(p.fixture_id, []);
          others.get(p.fixture_id)!.push({
            name: names.get(p.player_id) ?? "Player",
            pred_home: p.pred_home,
            pred_away: p.pred_away,
            pred_scorer_name: p.pred_scorer_name,
          });
        }
      }
      setMine(mineMap);
      setOthersByFixture(others);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [supabase, session]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <p className="py-10 text-center text-slate-500">Loading matches…</p>;
  if (err) return <p className="py-10 text-center text-rose-400">{err}</p>;

  const today = todayKeyIST();
  const open = fixtures
    .filter((f) => !f.excluded && !isKickoffLocked(f.kickoff_utc))
    .sort((a, b) => a.kickoff_utc.localeCompare(b.kickoff_utc));
  const todays = open.filter((f) => istDayKey(f.kickoff_utc) === today);
  const upcoming = open.filter((f) => istDayKey(f.kickoff_utc) !== today);
  const done = fixtures
    .filter((f) => f.excluded || isKickoffLocked(f.kickoff_utc))
    .sort((a, b) => b.kickoff_utc.localeCompare(a.kickoff_utc));

  const renderCard = (f: Fixture) => (
    <MatchCard
      key={f.id}
      fixture={f}
      myPred={mine.get(f.id)}
      result={results.get(f.id)}
      homeSquad={squads.get(f.team_home) ?? []}
      awaySquad={squads.get(f.team_away) ?? []}
      others={othersByFixture.get(f.id)}
      onSaved={load}
    />
  );

  return (
    <div className="space-y-6">
      <ReminderBanner fixtures={fixtures} />

      {todays.length > 0 && (
        <Section title="Today" count={todays.length}>
          {todays.map(renderCard)}
        </Section>
      )}
      <Section title="Upcoming" count={upcoming.length}>
        {upcoming.length ? upcoming.map(renderCard) : <Empty>No upcoming matches open.</Empty>}
      </Section>
      <Section title="Locked &amp; results" count={done.length}>
        {done.length ? done.map(renderCard) : <Empty>Nothing locked yet.</Empty>}
      </Section>
    </div>
  );
}

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold">
        <span dangerouslySetInnerHTML={{ __html: title }} />
        <span className="pill bg-white/5 text-slate-400">{count}</span>
      </h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-4 text-center text-sm text-slate-500">{children}</p>;
}
