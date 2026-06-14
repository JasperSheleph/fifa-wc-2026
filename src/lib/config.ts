/**
 * App-wide constants. Values that the scoring/locking rules depend on live here
 * so the frontend and (mirrored) backend logic agree.
 */

// Minutes before kickoff that a fixture locks. 0 = lock exactly at kickoff.
// NOTE: this is the client-side mirror of the DB `settings.lock_buffer_minutes`.
export const LOCK_BUFFER_MINUTES = 0;

// Indian Standard Time is a fixed UTC+05:30 (no DST) — the display timezone.
export const IST_OFFSET_MINUTES = 5 * 60 + 30;

// Tournament-wide picks (champion / golden boot / golden glove / dark horse)
// lock at the first Round-of-32 kickoff. Per openfootball 2026 data the first
// R32 match is 2026-06-28. Stored authoritatively in DB `settings`; this is the
// client mirror used for countdowns and optimistic UI gating.
export const TOURNAMENT_PICKS_LOCK_UTC = "2026-06-28T19:00:00Z";

// Daily reminder banner fires at 20:30 IST.
export const REMINDER_HOUR_IST = 20;
export const REMINDER_MINUTE_IST = 30;

// Scoring points (must match supabase/migrations/0003+0004 + edge scoring).
// These are DEFAULTS/fallbacks; the live values come from DB `settings.points`
// via SettingsProvider and are admin-editable.
export const POINTS = {
  EXACT_SCORE: 5,
  CORRECT_OUTCOME: 2,
  SCORER: 1,
  CHAMPION: 15,
  GOLDEN_BOOT: 10,
  GOLDEN_GLOVE: 10,
  DARK_HORSE: 10,
} as const;

import type { Points } from "../types";

export const DEFAULT_POINTS: Points = {
  exact: 5,
  outcome: 2,
  scorer: 1,
  champion: 15,
  golden_boot: 10,
  golden_glove: 10,
  dark_horse: 10,
};

export const DEFAULT_ACCENT = "#c8ff2e";

// Supabase client config from Vite env. Guarded so the module can also be
// imported outside Vite (e.g. Node tests) without throwing.
const ENV = ((import.meta as unknown as { env?: Record<string, string> }).env) ?? {};
// Fallbacks keep createClient() from throwing when env isn't set yet (e.g. a
// fresh preview before Supabase is configured). Real values come from .env / CI.
export const SUPABASE_URL = (ENV.VITE_SUPABASE_URL as string) || "https://placeholder.supabase.co";
export const SUPABASE_ANON_KEY = (ENV.VITE_SUPABASE_ANON_KEY as string) || "placeholder-anon-key";
export const SUPABASE_CONFIGURED = Boolean(ENV.VITE_SUPABASE_URL && ENV.VITE_SUPABASE_ANON_KEY);

// URL of the `login` Edge Function (derived from the project URL).
export const LOGIN_FN_URL = `${SUPABASE_URL}/functions/v1/login`;
