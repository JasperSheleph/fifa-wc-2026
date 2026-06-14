// Edge Function: login
// Body: { name: string, pin: string }
// Verifies name + 4-digit PIN against the bcrypt hash in players.pin_hash and,
// on success, returns a signed Supabase JWT (sub = player id, role = authenticated).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import bcrypt from "https://esm.sh/bcryptjs@2.4.3";
import { corsHeaders, json } from "../_shared/cors.ts";
import { signToken } from "../_shared/jwt.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const jwtSecret = Deno.env.get("JWT_SECRET");
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!jwtSecret || !url || !serviceKey) return json({ error: "Server not configured" }, 500);

  let body: { name?: string; pin?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const name = (body.name ?? "").trim();
  const pin = (body.pin ?? "").trim();
  if (!name || !/^\d{4}$/.test(pin)) {
    return json({ error: "Enter your name and 4-digit PIN" }, 400);
  }

  // Service-role client bypasses RLS to read the hash.
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: player } = await admin
    .from("players")
    .select("id, name, pin_hash, is_admin")
    .ilike("name", name)
    .maybeSingle();

  // Generic failure (no user enumeration). Still run a compare to reduce timing signal.
  const hash = player?.pin_hash ?? "$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinv";
  const ok = bcrypt.compareSync(pin, hash);
  if (!player || !ok) {
    return json({ error: "Incorrect name or PIN" }, 401);
  }

  const token = await signToken(
    { sub: player.id, name: player.name, is_admin: player.is_admin },
    jwtSecret,
  );
  return json({ token, uid: player.id, name: player.name, is_admin: player.is_admin });
});
