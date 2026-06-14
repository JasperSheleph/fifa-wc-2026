import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config";

// We don't use Supabase Auth's session machinery — the `login` Edge Function
// mints our JWT. We inject it as the Authorization header so PostgREST + RLS
// see role=authenticated with sub=<player id>.
let client: SupabaseClient | null = null;
let currentToken: string | null = null;

export function getSupabase(token: string | null): SupabaseClient {
  if (client && token === currentToken) return client;
  currentToken = token;
  client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: token ? { headers: { Authorization: `Bearer ${token}` } } : {},
  });
  return client;
}
