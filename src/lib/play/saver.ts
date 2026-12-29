// Streak savers, used by hand (founder, round 2, 2026-11-22: the morning after a missed day the
// student is asked whether to spend one). Pure.
//
// The streak (src/lib/student/streak.ts) forgives one missed day in seven by itself, so a student who
// holds a saver is asked only when it would really keep a longer streak: it is never spent on a day that
// was free. A saved day counts as kept, and bridges the coin multiplier's gap too.
import { streaks } from "@/lib/student/streak";
import { addDays } from "./reviews";

/** The day a saver would keep (yesterday), or null when there is nothing to save. `kept` are the
 *  days that count for the streak (a finished task, or already saved). A task finished today does not take the offer
 *  away: yesterday can still be saved for the whole of the day after it. */
export function dayToSave(kept: readonly string[], today: string): string | null {
  const yesterday = addDays(today, -1);
  if (kept.includes(yesterday)) return null;
  const without = streaks(kept, today).current;
  // the saved day itself adds one
  return streaks([...kept, yesterday], today).current > without + 1 ? yesterday : null;
}
