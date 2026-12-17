import "server-only";
/*
 * A student's several SAT dates (part D-5; founder's My SAT, mockup A, the checklist). Every date the
 * student holds is a live row in student_test_dates; users.sat_test_date stays "the next date", the
 * nearest one whose test day has not passed, so everything that reads that one field (countdown,
 * pacing, plan access, parent, tutor and school views, emails, the guarantee) goes on as before.
 *
 * Rules, all on the server:
 * - a date is offered and accepted only if it is one of College Board's SAT dates still ahead (the
 *   same check as one date, sat-date-check.ts); a passed date is never listed or accepted;
 * - the next date is always the nearest chosen one: saved through the one writer (save-sat-date.ts),
 *   so its rules hold too (no clearing once the SAT day has begun; a later date ends a kept plan);
 * - once the next date's test day is behind the student, the following chosen date becomes next
 *   (rollNextSatDate), read and written here when My SAT is opened or saved.
 */
import { nearestTestDate, savedTestDatePassed, testDateOpen } from "@/lib/dates/test-day";
import { savedTestDateProblem } from "@/lib/onboarding/sat-date-check";
import { untypedAdmin } from "@/lib/school/db";
import { keepTestDate, saveSatDate } from "./save-sat-date";

/** The most dates one student may hold at once. */
export const MAX_SAT_DATES = 8;

/** The student's chosen dates still ahead or on their test day, nearest first, and the saved next. */
export async function readSatDates(
  userId: string,
  now: Date | number = Date.now()
): Promise<{ chosen: string[]; next: string | null; saved: string | null }> {
  const db = untypedAdmin();
  const [{ data: rows, error }, { data: me, error: meError }] = await Promise.all([
    db.from("student_test_dates").select("test_date").eq("user_id", userId).is("removed_at", null),
    db.from("users").select("sat_test_date").eq("id", userId).maybeSingle(),
  ]);
  if (error) throw error;
  if (meError) throw meError;
  const saved = ((me as { sat_test_date?: string | null } | null)?.sat_test_date ?? null)?.slice(
    0,
    10
  );
  // the saved field counts too: a date saved before the table held it is still the student's
  const all = [
    ...((rows ?? []) as { test_date: string }[]).map((r) => r.test_date.slice(0, 10)),
    ...(saved ? [saved] : []),
  ];
  const chosen = [...new Set(all.filter((d) => !savedTestDatePassed(d, now)))].sort();
  return { chosen, next: nearestTestDate(chosen, now), saved: saved ?? null };
}

export type SatDatesSave =
  | { ok: true; chosen: string[]; next: string | null }
  | { ok: false; why: "invalid" | "passed" | "read" | "write" | "many"; problem?: string };

/**
 * Saves the full list of dates the student holds. Each must be an SAT date still ahead; the nearest
 * becomes users.sat_test_date. An empty list is "not sure yet", refused by the one writer once the
 * saved date's SAT day has begun. Never throws.
 */
export async function saveSatDates(
  clerkId: string,
  dates: readonly string[],
  now: Date | number = Date.now()
): Promise<SatDatesSave> {
  const db = untypedAdmin();
  const { data: me, error: meError } = await db
    .from("users")
    .select("id, sat_test_date")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (meError || !me) return { ok: false, why: "read" };
  const held = ((me as { sat_test_date?: string | null }).sat_test_date ?? null)?.slice(0, 10);
  // the next date on its own test day: still the student's, but no longer one that can be saved
  const today = held && !savedTestDatePassed(held, now) && !testDateOpen(held, now) ? held : null;
  const chosen = [...new Set(dates.map((d) => d.slice(0, 10)))].filter((d) => d !== today).sort();
  if (chosen.length > MAX_SAT_DATES) return { ok: false, why: "many" };
  for (const day of chosen) {
    let problem: string | null;
    try {
      problem = testDateOpen(day, now) ? await savedTestDateProblem("sat", day, now) : "passed";
    } catch {
      return { ok: false, why: "read" };
    }
    if (problem === "passed") return { ok: false, why: "passed" };
    if (problem) return { ok: false, why: "invalid", problem };
  }
  if (today) {
    // it stays next through its day: only the list changes, the saved date does not
    await keepTestDate(db, (me as { id: string }).id, today, "student", [...chosen, today]);
    return { ok: true, chosen: [...chosen, today].sort(), next: today };
  }
  const next = nearestTestDate(chosen, now);
  const saved = await saveSatDate(clerkId, {
    testType: "sat",
    testDate: next,
    source: "student",
    chosen,
  });
  if (!saved.ok) return saved;
  return { ok: true, chosen, next };
}

/**
 * When the saved next date's test day is behind the student and they chose a later one, that one
 * becomes next. Returns the next date as it now stands. Never throws: a failed write keeps the old.
 */
export async function rollNextSatDate(
  clerkId: string,
  userId: string,
  now: Date | number = Date.now()
): Promise<{ chosen: string[]; next: string | null }> {
  const { chosen, next, saved } = await readSatDates(userId, now);
  if (next && saved !== next && (!saved || savedTestDatePassed(saved, now))) {
    const r = await saveSatDate(clerkId, {
      testType: "sat",
      testDate: next,
      source: "student",
      chosen: chosen.filter((d) => testDateOpen(d, now)),
    });
    if (!r.ok) console.error("[sat-dates] the next date did not move on:", r.why);
  }
  return { chosen, next };
}
