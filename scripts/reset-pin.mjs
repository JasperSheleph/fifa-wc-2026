// Reset a player's 4-digit PIN (admin only).
//   node --env-file=.env scripts/reset-pin.mjs "Jasper" 4321
import bcrypt from "bcryptjs";
import { supabase } from "./_supa.mjs";

async function main() {
  const [name, pin] = process.argv.slice(2);
  if (!name || !/^\d{4}$/.test(pin ?? "")) {
    console.error('Usage: node --env-file=.env scripts/reset-pin.mjs "Name" 1234');
    process.exit(1);
  }
  const pin_hash = bcrypt.hashSync(pin, 10);
  const { data, error } = await supabase
    .from("players")
    .update({ pin_hash })
    .ilike("name", name)
    .select("name");
  if (error) throw error;
  if (!data?.length) {
    console.error(`No player named "${name}".`);
    process.exit(1);
  }
  console.log(`✓ PIN reset for ${data[0].name}.`);
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
