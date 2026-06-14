import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "../store/session";
import {
  fetchAllVisiblePredictions,
  fetchFixtures,
  fetchPlayerNames,
  fetchResults,
  fetchSquadsByTeam,
} from "../lib/api";
import { dayLabelIST, istDayKey, todayKeyIST } from "../lib/time";
import { MatchCard, type OtherPick } from "../components/MatchCard";
import { DayCarousel } from "../components/DayCarousel";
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
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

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
        if (p.player_id === session!.uid) mineMap.set(p.fixture_id, p);
        else {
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

  // Group fixtures by IST day.
  const { dayKeys, byDay } = useMemo(() => {
    const map = new Map<string, Fixture[]>();
    for (const f of [...fixtures].sort((a, b) => a.kickoff_utc.localeCompare(b.kickoff_utc))) {
      const k = istDayKey(f.kickoff_utc);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(f);
    }
    return { dayKeys: [...map.keys()], byDay: map };
  }, [fixtures]);

  // Default selected day: today, else next upcoming, else first.
  useEffect(() => {
    if (selectedDay || dayKeys.length === 0) return;
    const today = todayKeyIST();
    const upcoming = dayKeys.find((k) => k >= today);
    setSelectedDay(dayKeys.includes(today) ? today : upcoming ?? dayKeys[0]);
  }, [dayKeys, selectedDay]);

  if (loading) return <p className="py-10 text-center text-slate-500">Loading matches…</p>;
  if (err) return <p className="py-10 text-center text-rose-400">{err}</p>;

  const today = todayKeyIST();
  const dayMatches = selectedDay ? byDay.get(selectedDay) ?? [] : [];

  return (
    <div className="space-y-5">
      <ReminderBanner fixtures={fixtures} />

      <h1 className="font-display text-2xl font-bold">⚽ Matches</h1>

      {/* day selector */}
      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {dayKeys.map((k) => {
          const first = byDay.get(k)![0];
          const isToday = k === today;
          return (
            <button
              key={k}
              onClick={() => setSelectedDay(k)}
              className={`shrink-0 rounded-xl px-3 py-2 text-center text-xs font-semibold transition-colors ${
                selectedDay === k ? "bg-accent text-ink-900" : "bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              <div>{isToday ? "Today" : dayLabelIST(first.kickoff_utc)}</div>
              <div className="text-[10px] opacity-70">{byDay.get(k)!.length} match{byDay.get(k)!.length > 1 ? "es" : ""}</div>
            </button>
          );
        })}
      </div>

      {/* selected day's matches — horizontal carousel */}
      {dayMatches.length > 0 ? (
        <DayCarousel>
          {dayMatches.map((f) => (
            <MatchCard
              key={f.id}
              fixture={f}
              myPred={mine.get(f.id)}
              result={results.get(f.id)}
              squads={squads}
              others={othersByFixture.get(f.id)}
              onSaved={load}
            />
          ))}
        </DayCarousel>
      ) : (
        <p className="py-10 text-center text-sm text-slate-500">No matches on this day.</p>
      )}
    </div>
  );
}
