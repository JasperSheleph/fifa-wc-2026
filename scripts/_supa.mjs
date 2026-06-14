// Shared service-role Supabase client for admin/seed scripts.
// Run scripts with `node --env-file=.env scripts/<name>.mjs` (Node 20.6+).
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error(
    "Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY.\n" +
      "Copy .env.example to .env and fill in your project values, then run with:\n" +
      "  node --env-file=.env scripts/<name>.mjs",
  );
  process.exit(1);
}

export const supabase = createClient(url, key, { auth: { persistSession: false } });
