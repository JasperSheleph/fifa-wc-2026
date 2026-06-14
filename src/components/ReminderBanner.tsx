import { useNow } from "../hooks/useNow";
import { IST_OFFSET_MINUTES, REMINDER_HOUR_IST, REMINDER_MINUTE_IST } from "../lib/config";
import type { Fixture } from "../types";
import { isKickoffLocked } from "../lib/time";

// A nudge (NOT a lock): from 8:30 PM IST onward, if there are still-open matches,
// show a banner. Dismissable for the session.
export function ReminderBanner({ fixtures }: { fixtures: Fixture[] }) {
  useNow(30_000);
  const istNow = new Date(Date.now() + IST_OFFSET_MINUTES * 60_000);
  const afterReminder =
    istNow.getUTCHours() > REMINDER_HOUR_IST ||
    (istNow.getUTCHours() === REMINDER_HOUR_IST && istNow.getUTCMinutes() >= REMINDER_MINUTE_IST);

  if (!afterReminder) return null;

  const open = fixtures.filter((f) => !f.excluded && !isKickoffLocked(f.kickoff_utc));
  if (open.length === 0) return null;

  return (
    <div className="card mb-4 flex items-center gap-3 border-accent/30 bg-accent/10 p-3">
      <span className="text-xl">🔔</span>
      <div className="text-sm">
        <span className="font-semibold text-accent">{open.length} match{open.length > 1 ? "es" : ""} still open</span>
        <span className="text-slate-300"> — lock in your picks before kickoff!</span>
      </div>
    </div>
  );
}
