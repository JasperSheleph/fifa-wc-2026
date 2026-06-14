import { useEffect, useState } from "react";
import bcrypt from "bcryptjs";
import { useSession } from "../store/session";
import { useSettings } from "../store/settings";
import { fetchFixtures, fetchTeams, updateSettings } from "../lib/api";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../lib/config";
import { applyAccent } from "../store/settings";
import { formatIST } from "../lib/time";
import { stageShort } from "../lib/labels";
import type { Fixture, Points, Team } from "../types";

type Tab = "sync" | "customize" | "top20" | "results" | "fixtures" | "players";

export function Admin() {
  const [tab, setTab] = useState<Tab>("customize");
  const tabs: Array<[Tab, string]> = [
    ["customize", "Customize"],
    ["sync", "Sync"],
    ["top20", "Top-20"],
    ["results", "Final results"],
    ["fixtures", "Fix a match"],
    ["players", "Players"],
  ];
  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">🛠 Admin</h1>
      <div className="flex flex-wrap gap-2">
        {tabs.map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`pill ${tab === t ? "bg-accent text-ink-900" : "bg-white/5 text-slate-300"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "customize" && <CustomizePanel />}
      {tab === "sync" && <SyncPanel />}
      {tab === "top20" && <Top20Panel />}
      {tab === "results" && <ResultsPanel />}
      {tab === "fixtures" && <FixturePanel />}
      {tab === "players" && <PlayersPanel />}
    </div>
  );
}

const ACCENT_PRESETS: Array<[string, string]> = [
  ["lime", "#c8ff2e"],
  ["cyan", "#22e3ff"],
  ["magenta", "#ff3df0"],
  ["orange", "#ff8a1e"],
  ["violet", "#9b6bff"],
];

const POINT_FIELDS: Array<[keyof Points, string]> = [
  ["exact", "Exact scoreline"],
  ["outcome", "Correct outcome"],
  ["scorer", "Goal scorer"],
  ["champion", "Champion"],
  ["golden_boot", "Golden Boot"],
  ["golden_glove", "Golden Glove"],
  ["dark_horse", "Dark Horse"],
];

// ─── Customize: welcome message, points, theme, rules notes, locks, 3D ───────
function CustomizePanel() {
  const { supabase } = useSession();
  const { settings, refresh } = useSettings();
  const [welcome, setWelcome] = useState(settings.welcome_message ?? "");
  const [rules, setRules] = useState(settings.rules_notes ?? "");
  const [accent, setAccent] = useState(settings.accent_color);
  const [show3d, setShow3d] = useState(settings.show_3d);
  const [points, setPoints] = useState<Points>(settings.points);
  const [buffer, setBuffer] = useState(String(settings.lock_buffer_minutes));
  const [tourLock, setTourLock] = useState(settings.tournament_picks_lock_utc.slice(0, 16));
  const [msg, setMsg] = useState<string | null>(null);

  // live-preview the accent as the admin picks it
  useEffect(() => {
    applyAccent(accent);
  }, [accent]);

  async function saveAll(rescore = false) {
    setMsg("Saving…");
    try {
      await updateSettings(supabase, {
        welcome_message: welcome,
        rules_notes: rules,
        accent_color: accent,
        show_3d: show3d,
        points,
        lock_buffer_minutes: Number(buffer) || 0,
        tournament_picks_lock_utc: new Date(tourLock).toISOString(),
      });
      if (rescore) await supabase.rpc("recompute_scores");
      await refresh();
      setMsg(rescore ? "Saved & scores recomputed ✓" : "Saved ✓");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Save failed");
    }
  }

  return (
    <div className="space-y-3">
      <div className="card space-y-2 p-4">
        <label className="label">Welcome message (shown on Home)</label>
        <textarea className="input min-h-[140px] w-full" value={welcome} onChange={(e) => setWelcome(e.target.value)} />
      </div>

      <div className="card space-y-3 p-4">
        <label className="label">Point values</label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {POINT_FIELDS.map(([k, lbl]) => (
            <div key={k}>
              <div className="text-[11px] text-slate-400">{lbl}</div>
              <input
                type="number"
                className="input w-full"
                value={points[k]}
                onChange={(e) => setPoints({ ...points, [k]: Number(e.target.value) || 0 })}
              />
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-500">Changing points re-scores everyone.</p>
      </div>

      <div className="card space-y-2 p-4">
        <label className="label">Accent color</label>
        <div className="flex flex-wrap items-center gap-2">
          {ACCENT_PRESETS.map(([name, hex]) => (
            <button
              key={name}
              onClick={() => setAccent(hex)}
              className={`h-8 w-8 rounded-full border-2 ${accent === hex ? "border-white" : "border-transparent"}`}
              style={{ background: hex }}
              title={name}
            />
          ))}
          <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="h-8 w-12 rounded bg-transparent" />
        </div>
        <label className="mt-2 flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={show3d} onChange={(e) => setShow3d(e.target.checked)} />
          Show 3D football background
        </label>
      </div>

      <div className="card space-y-2 p-4">
        <label className="label">Rules notes (shown on Rules page)</label>
        <textarea className="input min-h-[80px] w-full" value={rules} onChange={(e) => setRules(e.target.value)} />
      </div>

      <div className="card space-y-2 p-4">
        <label className="label">Lock buffer (minutes before kickoff)</label>
        <input type="number" className="input w-full" value={buffer} onChange={(e) => setBuffer(e.target.value)} />
        <label className="label mt-2">Tournament picks lock (your local time)</label>
        <input type="datetime-local" className="input w-full" value={tourLock} onChange={(e) => setTourLock(e.target.value)} />
      </div>

      <div className="flex items-center justify-between gap-2">
        <Status msg={msg} />
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => saveAll(false)}>Save</button>
          <button className="btn-accent" onClick={() => saveAll(true)}>Save &amp; re-score</button>
        </div>
      </div>
    </div>
  );
}

function Status({ msg }: { msg: string | null }) {
  if (!msg) return null;
  return <p className="text-sm text-slate-400">{msg}</p>;
}

// ─── Force re-sync + re-score ────────────────────────────────────────────────
function SyncPanel() {
  const { session, supabase } = useSession();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function resync() {
    setBusy(true);
    setMsg("Syncing from openfootball…");
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/sync-results`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session!.token}`, apikey: SUPABASE_ANON_KEY },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Sync failed");
      setMsg(
        `Synced ${data.fixtures} fixtures, ${data.results} results (${data.finished} finished).` +
          (data.notes?.length ? ` Notes: ${data.notes.join(" ")}` : ""),
      );
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Sync failed");
    } finally {
      setBusy(false);
    }
  }

  async function rescore() {
    setBusy(true);
    setMsg("Recomputing scores…");
    const { error } = await supabase.rpc("recompute_scores");
    setBusy(false);
    setMsg(error ? error.message : "Scores recomputed ✓");
  }

  return (
    <div className="card space-y-3 p-4">
      <p className="text-sm text-slate-400">
        The cron syncs every 30 min automatically. Use these to force it now.
      </p>
      <div className="flex gap-2">
        <button className="btn-accent" onClick={resync} disabled={busy}>
          Force re-sync
        </button>
        <button className="btn-ghost" onClick={rescore} disabled={busy}>
          Re-score only
        </button>
      </div>
      <Status msg={msg} />
    </div>
  );
}

// ─── Set in_top20 from frozen FIFA snapshot ─────────────────────────────────
function Top20Panel() {
  const { supabase } = useSession();
  const [teams, setTeams] = useState<Team[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchTeams(supabase).then(setTeams);
  }, [supabase]);

  async function toggle(t: Team) {
    const next = !t.in_top20;
    setTeams((ts) => ts.map((x) => (x.id === t.id ? { ...x, in_top20: next } : x)));
    const { error } = await supabase.from("teams").update({ in_top20: next }).eq("id", t.id);
    setMsg(error ? error.message : `${t.name} → ${next ? "Top 20" : "not Top 20"}`);
  }

  const count = teams.filter((t) => t.in_top20).length;

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-400">
        Tap teams in the frozen FIFA Top-20 snapshot. Selected: <b>{count}</b>. Drives Dark Horse eligibility.
      </p>
      <Status msg={msg} />
      <div className="grid grid-cols-2 gap-2">
        {teams.map((t) => (
          <button
            key={t.id}
            onClick={() => toggle(t)}
            className={`card p-2 text-left text-sm ${t.in_top20 ? "ring-1 ring-accent/60" : ""}`}
          >
            <span className={t.in_top20 ? "text-accent" : "text-slate-300"}>
              {t.in_top20 ? "★ " : "☆ "}
              {t.name}
            </span>
          </button>
        ))}
        {teams.length === 0 && <p className="text-sm text-slate-500">No teams — run seed:static first.</p>}
      </div>
    </div>
  );
}

// ─── End-of-tournament final results (champion / boot / glove) ───────────────
function ResultsPanel() {
  const { supabase } = useSession();
  const [teams, setTeams] = useState<Team[]>([]);
  const [champion, setChampion] = useState("");
  const [boot, setBoot] = useState("");
  const [glove, setGlove] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchTeams(supabase).then(setTeams);
    supabase
      .from("tournament_results")
      .select("*")
      .eq("id", 1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setChampion(data.champion_team_id ?? "");
          setBoot(data.golden_boot_player ?? "");
          setGlove(data.golden_glove_player ?? "");
        }
      });
  }, [supabase]);

  async function save() {
    setMsg("Saving + recomputing…");
    const { error } = await supabase.from("tournament_results").upsert(
      {
        id: 1,
        champion_team_id: champion || null,
        golden_boot_player: boot || null,
        golden_glove_player: glove || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    );
    if (error) return setMsg(error.message);
    const { error: e2 } = await supabase.rpc("recompute_scores");
    setMsg(e2 ? e2.message : "Final results saved & scores recomputed ✓");
  }

  return (
    <div className="card space-y-3 p-4">
      <p className="text-sm text-slate-400">Enter at the end of the tournament. Triggers final scoring.</p>
      <label className="label">Champion</label>
      <select className="input appearance-none" value={champion} onChange={(e) => setChampion(e.target.value)}>
        <option value="">— Pick —</option>
        {teams.map((t) => (
          <option key={t.id} value={t.id}>{t.name}</option>
        ))}
      </select>
      <label className="label">Golden Boot player</label>
      <input className="input" value={boot} onChange={(e) => setBoot(e.target.value)} />
      <label className="label">Golden Glove player</label>
      <input className="input" value={glove} onChange={(e) => setGlove(e.target.value)} />
      <button className="btn-accent" onClick={save}>Save final results</button>
      <Status msg={msg} />
    </div>
  );
}

// ─── Manual match-result correction ─────────────────────────────────────────
function FixturePanel() {
  const { supabase } = useSession();
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [id, setId] = useState("");
  const [home, setHome] = useState("");
  const [away, setAway] = useState("");
  const [status, setStatus] = useState("finished");
  const [scorers, setScorers] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchFixtures(supabase).then(setFixtures);
  }, [supabase]);

  function pick(fid: string) {
    setId(fid);
    const f = fixtures.find((x) => x.id === fid);
    setHome(f?.score_home?.toString() ?? "");
    setAway(f?.score_away?.toString() ?? "");
    setStatus(f?.status ?? "finished");
    setScorers("");
  }

  async function save() {
    if (!id) return;
    setMsg("Saving…");
    const { error } = await supabase
      .from("fixtures")
      .update({
        score_home: home === "" ? null : Number(home),
        score_away: away === "" ? null : Number(away),
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (error) return setMsg(error.message);

    if (scorers.trim()) {
      const list = scorers.split(",").map((s) => ({ player_name: s.trim() })).filter((s) => s.player_name);
      const { error: e2 } = await supabase
        .from("match_results")
        .upsert({ fixture_id: id, scorers: list, updated_at: new Date().toISOString() }, { onConflict: "fixture_id" });
      if (e2) return setMsg(e2.message);
    }
    const { error: e3 } = await supabase.rpc("recompute_scores");
    setMsg(e3 ? e3.message : "Saved & recomputed ✓");
  }

  return (
    <div className="card space-y-3 p-4">
      <p className="text-sm text-slate-400">Override an auto-synced result. Recomputes scores on save.</p>
      <label className="label">Match</label>
      <select className="input appearance-none" value={id} onChange={(e) => pick(e.target.value)}>
        <option value="">— Pick a match —</option>
        {fixtures.map((f) => (
          <option key={f.id} value={f.id}>
            #{f.match_num} {f.team_home} v {f.team_away} · {stageShort(f.stage, f.group)} · {formatIST(f.kickoff_utc)}
          </option>
        ))}
      </select>
      {id && (
        <>
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label className="label">Home goals</label>
              <input className="input w-full" inputMode="numeric" value={home} onChange={(e) => setHome(e.target.value)} />
            </div>
            <div className="flex-1">
              <label className="label">Away goals</label>
              <input className="input w-full" inputMode="numeric" value={away} onChange={(e) => setAway(e.target.value)} />
            </div>
          </div>
          <label className="label">Status</label>
          <select className="input appearance-none" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="scheduled">scheduled</option>
            <option value="live">live</option>
            <option value="finished">finished</option>
          </select>
          <label className="label">Scorers (comma-separated, optional — replaces synced list)</label>
          <input className="input" value={scorers} onChange={(e) => setScorers(e.target.value)} placeholder="e.g. Messi, Mbappé" />
          <button className="btn-accent" onClick={save}>Save correction</button>
        </>
      )}
      <Status msg={msg} />
    </div>
  );
}

// ─── Add / reset players ─────────────────────────────────────────────────────
function PlayersPanel() {
  const { supabase } = useSession();
  const [players, setPlayers] = useState<Array<{ id: string; name: string; is_admin: boolean }>>([]);
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function refresh() {
    const { data } = await supabase.from("players_public").select("id, name, is_admin").order("name");
    setPlayers(data ?? []);
  }
  useEffect(() => {
    refresh();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function addPlayer() {
    if (!name.trim() || !/^\d{4}$/.test(pin)) return setMsg("Need a name and 4-digit PIN.");
    const pin_hash = bcrypt.hashSync(pin, 10);
    const { error } = await supabase.from("players").insert({ name: name.trim(), pin_hash, is_admin: isAdmin });
    if (error) return setMsg(error.message);
    setName("");
    setPin("");
    setIsAdmin(false);
    setMsg("Player added ✓");
    refresh();
  }

  async function resetPin(pid: string, pname: string) {
    const newPin = prompt(`New 4-digit PIN for ${pname}:`) ?? "";
    if (!/^\d{4}$/.test(newPin)) return setMsg("PIN must be 4 digits.");
    const pin_hash = bcrypt.hashSync(newPin, 10);
    const { error } = await supabase.from("players").update({ pin_hash }).eq("id", pid);
    setMsg(error ? error.message : `PIN reset for ${pname} ✓`);
  }

  return (
    <div className="space-y-3">
      <div className="card space-y-2 p-4">
        <label className="label">Add player</label>
        <input className="input" placeholder="Display name" value={name} onChange={(e) => setName(e.target.value)} />
        <input
          className="input"
          placeholder="4-digit PIN"
          inputMode="numeric"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
        />
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={isAdmin} onChange={(e) => setIsAdmin(e.target.checked)} /> Admin
        </label>
        <button className="btn-accent" onClick={addPlayer}>Add player</button>
        <Status msg={msg} />
      </div>
      <div className="card divide-y divide-white/5 p-2">
        {players.map((p) => (
          <div key={p.id} className="flex items-center justify-between px-2 py-2 text-sm">
            <span>
              {p.name} {p.is_admin && <span className="pill bg-accent/15 text-accent">admin</span>}
            </span>
            <button className="text-xs text-slate-400 hover:text-accent" onClick={() => resetPin(p.id, p.name)}>
              Reset PIN
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
