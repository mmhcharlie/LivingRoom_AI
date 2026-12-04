import type { WorldStatus } from "@/types";

/**
 * World time is a simulated clock stored as an ISO timestamp and always read as
 * wall-clock UTC, so "8:42 PM" means the same thing for every viewer and server.
 */

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...opts });
const DAY = fmt({ weekday: "long" });
const TIME = fmt({ hour: "numeric", minute: "2-digit" });
const DATE = fmt({ month: "long", day: "numeric" });

export function worldStatus(iso: string): WorldStatus {
  const d = new Date(iso);
  const h = d.getUTCHours();
  const partOfDay = h >= 5 && h < 12 ? "morning" : h >= 12 && h < 17 ? "afternoon" : h >= 17 && h < 22 ? "evening" : "night";
  return { dayLabel: DAY.format(d), timeLabel: TIME.format(d), dateLabel: DATE.format(d), partOfDay };
}

export function timeLabel(iso: string): string {
  return TIME.format(new Date(iso));
}

export function dateLabel(iso: string): string {
  return DATE.format(new Date(iso));
}

/** "2026-09-22" in world time — used to group timeline/journal entries by day. */
export function dayKey(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10);
}

/** "Today" / "Yesterday" / "Monday, September 21" relative to the world's current day. */
export function dayHeading(iso: string, nowIso: string): string {
  const diff = Math.round((Date.parse(dayKey(nowIso)) - Date.parse(dayKey(iso))) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return `${DAY.format(new Date(iso))}, ${DATE.format(new Date(iso))}`;
}

export function advance(iso: string, minutes: number): string {
  return new Date(Date.parse(iso) + minutes * 60_000).toISOString();
}

/** Real-world relative time for "Last visited 2 hours ago". */
export function relativeTime(iso: string | null, now = Date.now()): string {
  if (!iso) return "not yet";
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86_400) {
    const h = Math.round(s / 3600);
    return `${h} hour${h === 1 ? "" : "s"} ago`;
  }
  const d = Math.round(s / 86_400);
  if (d === 1) return "yesterday";
  if (d < 30) return `${d} days ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Parse a `datetime-local` input value ("2026-09-22T20:42") as world time. */
export function fromLocalInput(v: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) return null;
  return new Date(v.slice(0, 16) + ":00Z").toISOString();
}

export function toLocalInput(iso: string): string {
  return new Date(iso).toISOString().slice(0, 16);
}
