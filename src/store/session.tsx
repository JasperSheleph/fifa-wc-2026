import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { clearSession, loadSession, saveSession } from "../lib/auth";
import { getSupabase } from "../lib/supabase";
import type { Session } from "../types";

interface Ctx {
  session: Session | null;
  supabase: SupabaseClient;
  setSession: (s: Session) => void;
  logout: () => void;
}

const SessionContext = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<Session | null>(() => loadSession());

  const setSession = useCallback((s: Session) => {
    saveSession(s);
    setSessionState(s);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setSessionState(null);
  }, []);

  const supabase = useMemo(() => getSupabase(session?.token ?? null), [session?.token]);

  const value = useMemo<Ctx>(
    () => ({ session, supabase, setSession, logout }),
    [session, supabase, setSession, logout],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Ctx {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}
