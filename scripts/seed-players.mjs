// Add players (name + 4-digit PIN -> bcrypt hash).
//
// Single player:
//   node --env-file=.env scripts/seed-players.mjs "Jasper" 1234 --admin
//   node --env-file=.env scripts/seed-players.mjs "Alex" 4321
//
// Bulk from a (gitignored) JSON file of [{ "name": "...", "pin": "1234", "is_admin": true }]:
//   node --env-file=.env scripts/seed-players.mjs --file players.local.json
import { readFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { supabase } from "./_supa.mjs";

async function addPlayer({ name, pin, is_admin = false }) {
  if (!name || !/^\d{4}$/.test(String(pin))) {
    throw new Error(`Invalid entry for "${name}": PIN must be exactly 4 digits.`);
  }
  const pin_hash = bcrypt.hashSync(String(pin), 10);
  const { error } = await supabase
    .from("players")
    .upsert({ name, pin_hash, is_admin: !!is_admin }, { onConflict: "name" });
  if (error) throw error;
  console.log(`  ✓ ${name}${is_admin ? " (admin)" : ""}`);
}

async function main() {
  const args = process.argv.slice(2);
  const fileIdx = args.indexOf("--file");

  if (fileIdx !== -1) {
    const path = args[fileIdx + 1];
    const list = JSON.parse(readFileSync(path, "utf8"));
    console.log(`Seeding ${list.length} players from ${path}…`);
    for (const p of list) await addPlayer(p);
  } else {
    const [name, pin] = args;
    const is_admin = args.includes("--admin");
    if (!name || !pin) {
      console.error('Usage: node --env-file=.env scripts/seed-players.mjs "Name" 1234 [--admin]');
      process.exit(1);
    }
    await addPlayer({ name, pin, is_admin });
  }
  console.log("Done.");
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
