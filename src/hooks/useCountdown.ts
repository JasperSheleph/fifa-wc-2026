import { countdownTo, type Countdown } from "../lib/time";
import { useNow } from "./useNow";

// Live countdown to an ISO target (optionally minus a lock buffer). Ticks each second.
export function useCountdown(targetIso: string, bufferMin = 0): Countdown {
  useNow(1000);
  return countdownTo(targetIso, bufferMin);
}
