// Dates as a teacher says them. Server side, by the calendar day in UTC.
import { formatLongDate } from "@/lib/school/terms";

const DAY = 86_400_000;
const dayOf = (t: number) => Math.floor(t / DAY);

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
  const d = dayOf(Date.parse(`${dueOn}T00:00:00Z`)) - dayOf(now.getTime());
  if (d < 0) return `Was due ${short(dueOn)}`;
  if (d === 0) return "Due today";
  if (d === 1) return "Due tomorrow";
  if (d < 7)
    return `Due ${new Date(`${dueOn}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}`;
  return `Due ${short(dueOn)}`;
}

export const today = (now: Date = new Date()) => now.toISOString().slice(0, 10);
export const inDays = (n: number, now: Date = new Date()) =>
  new Date(now.getTime() + n * DAY).toISOString().slice(0, 10);

/** As `ago`, inside a sentence: "today", "yesterday", "3 days ago", "Oct 4", "not yet". */
export function agoIn(iso: string | null, now: Date = new Date()): string {
  const said = ago(iso, now);
  return /^(Today|Yesterday|Not yet)$/.test(said) ? said.toLowerCase() : said;
}
