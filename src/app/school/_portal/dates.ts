// Dates as a teacher says them, by the calendar day in Central time, the day the rest of the product
// keeps (src/lib/student/streak.ts). They were by the UTC day, which turns over at 6 pm Central: in the
// evening, homework set for "Tomorrow" read "Due today", and work due today read as late (walk,
// 2026-12-01).
import { formatLongDate } from "@/lib/school/terms";
import { dayKey } from "@/lib/student/streak";

const DAY = 86_400_000;
/** A calendar day ("2026-12-01") as a count of days, so two days can be subtracted. */
const count = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / DAY);
/** The Central calendar day a moment falls on, as a count of days. */
const dayOf = (t: number) => count(dayKey(t));

/** "Today", "Yesterday", "3 days ago", or "Oct 4"; "Not yet" when there is no date. */
export function ago(iso: string | null, now: Date = new Date()): string {
  if (!iso) return "Not yet";
  const d = dayOf(now.getTime()) - dayOf(Date.parse(iso));
  if (d <= 0) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 7) return `${d} days ago`;
  return short(iso);
}

/** "Dec 4" */
export const short = (iso: string): string =>
  formatLongDate(iso)
    .replace(/, \d{4}$/, "")
    .replace(/^(\w{3})\w*/, "$1");

/** "Due today", "Due tomorrow", "Due Fri", "Due Dec 4", "Was due Dec 1". */
export function due(dueOn: string, now: Date = new Date()): string {
  const d = count(dueOn) - dayOf(now.getTime());
  if (d < 0) return `Was due ${short(dueOn)}`;
  if (d === 0) return "Due today";
  if (d === 1) return "Due tomorrow";
  if (d < 7)
    return `Due ${new Date(`${dueOn}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}`;
  return `Due ${short(dueOn)}`;
}

/** The day's first letter, for a week drawn as seven: "M". */
export const letterOf = (day: string): string =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "narrow", timeZone: "UTC" });

export const today = (now: Date = new Date()) => dayKey(now);
export const inDays = (n: number, now: Date = new Date()) =>
  new Date((dayOf(now.getTime()) + n) * DAY).toISOString().slice(0, 10);

/** As `ago`, inside a sentence: "today", "yesterday", "3 days ago", "Oct 4", "not yet". */
export function agoIn(iso: string | null, now: Date = new Date()): string {
  const said = ago(iso, now);
  return /^(Today|Yesterday|Not yet)$/.test(said) ? said.toLowerCase() : said;
}
