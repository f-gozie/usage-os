import { strings } from "@/locales";

/** A duration in running text, to the minute: "4h 15m", "45m", "30s" (in Chinese, in words). */
export function formatDuration(secs: number): string {
  return format(secs, strings.views.duration);
}

/** A duration as a big number — the dial, stat tiles, calendar cells. Always "4h 15m". */
export function formatDurationShort(secs: number): string {
  return format(secs, strings.views.durationShort);
}

function format(secs: number, t: typeof strings.views.duration): string {
  const total = Math.max(0, Math.floor(secs));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours > 0) return t.hoursMinutes(hours, minutes);
  if (minutes > 0) return t.minutes(minutes);
  return t.seconds(total);
}

/** Local wall-clock "HH:MM" for a Unix-second timestamp. */
export function formatClock(unixSec: number): string {
  const d = new Date(unixSec * 1000);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
