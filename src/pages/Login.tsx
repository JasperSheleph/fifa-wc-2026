import { useState } from "react";
import { login } from "../lib/auth";
import { SUPABASE_CONFIGURED } from "../lib/config";
import { useSession } from "../store/session";

export function Login() {
  const { setSession } = useSession();
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      const s = await login(name.trim(), pin.trim());
      setSession(s);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6">
      <div className="mb-8 flex flex-col items-center text-center">
        <img src="./favicon.svg" alt="" className="mb-3 h-16 w-16 rounded-2xl shadow-neon" />
        <div className="font-display text-5xl font-bold tracking-tight text-accent">Zumaka</div>
        <p className="mt-2 text-sm text-slate-400">FIFA World Cup 2026 Predictor · by Jasper</p>
      </div>

      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-6">
        <div className="flex flex-col gap-1.5">
          <label className="label">Display name</label>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Jasper"
            autoComplete="username"
            autoCapitalize="words"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="label">4-digit PIN</label>
          <input
            className="input tracking-[0.5em] text-center text-xl"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder="••••"
            inputMode="numeric"
            type="password"
            autoComplete="current-password"
          />
        </div>
        {!SUPABASE_CONFIGURED && (
          <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
            Backend not configured yet — set <code>VITE_SUPABASE_URL</code> and{" "}
            <code>VITE_SUPABASE_ANON_KEY</code> (see README).
          </p>
        )}
        {err && <p className="text-sm text-rose-400">{err}</p>}
        <button className="btn-accent w-full" disabled={loading || !name || pin.length !== 4}>
          {loading ? "Signing in…" : "Enter the league"}
        </button>
      </form>
      <p className="mt-6 max-w-sm text-center text-xs text-slate-600">
        No account? Ask the admin (Jasper) to add your name and PIN.
      </p>
    </div>
  );
}
