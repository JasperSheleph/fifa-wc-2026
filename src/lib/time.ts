import { IST_OFFSET_MINUTES, LOCK_BUFFER_MINUTES } from "./config";

// IST is a fixed UTC+05:30 — compute parts by shifting the UTC instant.
function istDate(iso: string | Date): Date {
  const ms = (typeof iso === "string" ? new Date(iso) : iso).getTime();
  return new Date(ms + IST_OFFSET_MINUTES * 60_000);
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "Sun 14 Jun · 7:30 PM IST"
export function formatIST(iso: string): string {
  const d = istDate(iso);
  let h = d.getUTCHours();
  const m = d.getUTCMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  const mm = m.toString().padStart(2, "0");
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} · ${h}:${mm} ${ampm} IST`;
}

// "7:30 PM"
export function timeIST(iso: string): string {
  const d = istDate(iso);
  let h = d.getUTCHours();
  const m = d.getUTCMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m.toString().padStart(2, "0")} ${ampm}`;
}

// "Sat 14 Jun" — short day label in IST (for day selectors).
export function dayLabelIST(iso: string): string {
  const d = istDate(iso);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

// IST calendar day key like "2026-06-14" — used to group "today's" matches.
export function istDayKey(iso: string): string {
  const d = istDate(iso);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function todayKeyIST(): string {
  return istDayKey(new Date().toISOString());
}

// Locked when now >= kickoff - buffer.
export function isKickoffLocked(kickoffIso: string, bufferMin = LOCK_BUFFER_MINUTES): boolean {
  return Date.now() >= new Date(kickoffIso).getTime() - bufferMin * 60_000;
}

export interface Countdown {
  done: boolean;
  days: number;
  hours: number;
  mins: number;
  secs: number;
  totalMs: number;
}

export function countdownTo(targetIso: string, bufferMin = 0): Countdown {
  const totalMs = new Date(targetIso).getTime() - bufferMin * 60_000 - Date.now();
  if (totalMs <= 0) return { done: true, days: 0, hours: 0, mins: 0, secs: 0, totalMs: 0 };
  const secs = Math.floor(totalMs / 1000);
  return {
    done: false,
    days: Math.floor(secs / 86400),
    hours: Math.floor((secs % 86400) / 3600),
    mins: Math.floor((secs % 3600) / 60),
    secs: secs % 60,
    totalMs,
  };
}

export function formatCountdown(c: Countdown): string {
  if (c.done) return "Locked";
  if (c.days > 0) return `${c.days}d ${c.hours}h ${c.mins}m`;
  if (c.hours > 0) return `${c.hours}h ${c.mins}m ${c.secs}s`;
  return `${c.mins}m ${c.secs}s`;
}
