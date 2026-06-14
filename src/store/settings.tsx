import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { fetchSettings } from "../lib/api";
import { DEFAULT_ACCENT, DEFAULT_POINTS, LOCK_BUFFER_MINUTES, TOURNAMENT_PICKS_LOCK_UTC } from "../lib/config";
import { useSession } from "./session";
import type { AppSettings } from "../types";

const FALLBACK: AppSettings = {
  lock_buffer_minutes: LOCK_BUFFER_MINUTES,
  tournament_picks_lock_utc: TOURNAMENT_PICKS_LOCK_UTC,
  welcome_message: null,
  rules_notes: null,
  accent_color: DEFAULT_ACCENT,
  theme_preset: "lime",
  show_3d: true,
  points: DEFAULT_POINTS,
};

interface Ctx {
  settings: AppSettings;
  loading: boolean;
  refresh: () => Promise<void>;
}

const SettingsContext = createContext<Ctx | null>(null);

// hex (#rrggbb) -> "r g b" for the --accent-rgb CSS variable.
function hexToRgb(hex: string): string {
  const m = hex.replace("#", "");
  const n = m.length === 3 ? m.split("").map((c) => c + c).join("") : m;
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

export function applyAccent(hex: string) {
  try {
    document.documentElement.style.setProperty("--accent-rgb", hexToRgb(hex));
  } catch {
    /* noop */
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { session, supabase } = useSession();
  const [settings, setSettings] = useState<AppSettings>(FALLBACK);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!session) return;
    try {
      const s = await fetchSettings(supabase);
      setSettings(s);
      applyAccent(s.accent_color);
    } catch {
      setSettings(FALLBACK);
    } finally {
      setLoading(false);
    }
  }, [session, supabase]);

  useEffect(() => {
    if (session) refresh();
  }, [session, refresh]);

  return (
    <SettingsContext.Provider value={{ settings, loading, refresh }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
