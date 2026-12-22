/*
 * The weekly workshop (founder, 2026-12-22): Sundays at 5 pm Central, one hour, from January 3, 2027, for
 * Pro, Cohort and Private students. The daily job keeps the next four on the calendar (live_events), one
 * row a Sunday, and never touches a row that is already there: once it exists its topic, host, link or
 * calling it off belong to whoever set them in the admin.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, zonedDate, zonedMidnight, type ZonedDate } from "@/lib/admin/money/time";

export const FIRST_WORKSHOP: ZonedDate = { y: 2027, m: 1, d: 3 };
const HOUR = 3_600_000;
const START_HOUR = 17;
export const WEEKS_AHEAD = 4;

/** What each Sunday is about, in turn, from the first. The first is the founder's; the other four are the
 *  ones the Library was designed with, until the founder names others. */
export const WORKSHOP_TOPICS = [
  "The grammar rules the SAT asks most",
  "Quadratics, from graph to equation",
  "Transitions that fit",
  "Ratios, rates and units",
  "Reading graphs in passages",
] as const;

export interface WeeklyWorkshop {
  /** One Sunday, one row: "weekly-2027-01-03". */
  key: string;
  title: string;
  startsAt: string;
  endsAt: string;
}

/** The next Sundays' workshops, soonest first, not counting one already over. */
export function weeklyWorkshops(now: number, count = WEEKS_AHEAD): WeeklyWorkshop[] {
  const out: WeeklyWorkshop[] = [];
  const firstMs = Date.UTC(FIRST_WORKSHOP.y, FIRST_WORKSHOP.m - 1, FIRST_WORKSHOP.d);
  const today = zonedDate(now);
  const weeksIn = (Date.UTC(today.y, today.m - 1, today.d) - firstMs) / (7 * 24 * HOUR);
  for (let week = Math.max(0, Math.floor(weeksIn)); out.length < count; week++) {
    const day = addDays(FIRST_WORKSHOP, week * 7);
    const next = addDays(day, 1);
    // counted back from midnight: a clock change happens in the early morning, never after 5 pm
    const starts = zonedMidnight(next.y, next.m, next.d) - (24 - START_HOUR) * HOUR;
    if (starts + HOUR <= now) continue;
    const date = [day.y, day.m, day.d].map((n) => String(n).padStart(2, "0")).join("-");
    out.push({
      key: `weekly-${date}`,
      title: WORKSHOP_TOPICS[week % WORKSHOP_TOPICS.length],
      startsAt: new Date(starts).toISOString(),
      endsAt: new Date(starts + HOUR).toISOString(),
    });
  }
  return out;
}

/** Puts the coming Sundays on the calendar; one that is there already is left exactly as it is. */
export async function keepWeeklyWorkshops(db: SupabaseClient, now = Date.now()): Promise<void> {
  const { error } = await db.from("live_events").upsert(
    weeklyWorkshops(now).map((w) => ({
      series_key: w.key,
      kind: "workshop",
      title: w.title,
      starts_at: w.startsAt,
      ends_at: w.endsAt,
    })),
    { onConflict: "series_key", ignoreDuplicates: true }
  );
  if (error) throw new Error(error.message);
}
