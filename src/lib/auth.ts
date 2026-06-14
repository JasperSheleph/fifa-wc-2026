import { LOGIN_FN_URL, SUPABASE_ANON_KEY } from "./config";
import type { Session } from "../types";

const STORAGE_KEY = "wc26.session";

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    // Reject obviously-expired tokens (exp in the JWT payload).
    const payload = JSON.parse(atob(s.token.split(".")[1]));
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;
    return s;
  } catch {
    return null;
  }
}

export function saveSession(s: Session) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEY);
}

export async function login(name: string, pin: string): Promise<Session> {
  const res = await fetch(LOGIN_FN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify({ name, pin }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Login failed");
  const session: Session = {
    uid: data.uid,
    name: data.name,
    is_admin: data.is_admin,
    token: data.token,
  };
  saveSession(session);
  return session;
}
