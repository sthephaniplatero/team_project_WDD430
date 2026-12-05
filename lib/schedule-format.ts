/**
 * Plain-language summaries of a professional's weekly schedule, for the profile editor
 * and its live preview. Pure, so it is unit-tested.
 *
 * Relative imports (not "@/...") so Vitest can load this file without extra config.
 */
import { to12Hour } from "./time-format";

const SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Weeks read Monday → Sunday, even though day numbers start on Sunday (0). */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** [1,2,3,4,5] → "Mon–Fri"; [1,3,5] → "Mon, Wed, Fri"; all seven → "Every day". */
export function formatWorkingDays(days: readonly number[]): string {
  const chosen = new Set(days);
  if (chosen.size === 0) return "No working days";
  if (chosen.size === 7) return "Every day";

  // Group consecutive days (Monday → Sunday order) into runs.
  const runs: number[][] = [];
  for (const day of WEEK_ORDER) {
    if (!chosen.has(day)) continue;
    const last = runs[runs.length - 1];
    if (last && WEEK_ORDER.indexOf(last[last.length - 1]) === WEEK_ORDER.indexOf(day) - 1) last.push(day);
    else runs.push([day]);
  }

  return runs
    .map((run) =>
      run.length >= 3
        ? `${SHORT[run[0]]}–${SHORT[run[run.length - 1]]}`
        : run.map((day) => SHORT[day]).join(", "),
    )
    .join(", ");
}

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Minutes from "HH:mm" to "HH:mm" on the same day, or null if either is invalid or the range is empty. */
export function minutesBetween(start: string, end: string): number | null {
  const a = TIME.exec(start);
  const b = TIME.exec(end);
  if (!a || !b) return null;
  const minutes = Number(b[1]) * 60 + Number(b[2]) - (Number(a[1]) * 60 + Number(a[2]));
  return minutes > 0 ? minutes : null;
}

/** "9:00 AM – 5:00 PM", or "—" while a time is invalid. */
export function formatHoursRange(start: string, end: string): string {
  return TIME.test(start) && TIME.test(end) ? `${to12Hour(start)} – ${to12Hour(end)}` : "—";
}
