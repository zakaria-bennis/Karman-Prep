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
 *   (rollNextSatDate) on its own: every night in the daily SAT dates job just after midnight Central
 *   (rollPassedSatDates, /api/cron/sync-sat-dates), on the student's own portal load, and when My
 *   SAT is opened. No new infrastructure.
 *
 * Which date decides when a plan ends (2026-12-16):
 * - Cohort: its own SAT (cohort-sat.ts, cohortSatFor), never the student's dates; their dates only
 *   when the Cohort's own SAT is not known, by the rule for Private hours.
 * - Private hours: never end with an SAT while any of their hours are not yet held (founder,
 *   2026-12-17: "they're going to get what they paid for"; plans/resolve.ts). Once every hour is held,
 *   the package ends when the SAT day its access follows is over: the first next date, one later one,
 *   and any later one agreed to (founder, 2026-12-28; plans/access-date.ts).
 */
import {
  centralDay,
  nearestTestDate,
  savedTestDatePassed,
  testDateOpen,
} from "@/lib/dates/test-day";
import { realSatDate } from "@/lib/dates/upcoming-sat-dates";
import { savedTestDateProblem } from "@/lib/onboarding/sat-date-check";
import { untypedAdmin } from "@/lib/school/db";
import { keepTestDate, saveSatDate } from "./save-sat-date";

/** The most dates one student may hold at once. */
export const MAX_SAT_DATES = 8;

/** The student's chosen dates still ahead or on their test day, nearest first, and the saved next. A
 *  date that was once listed a week off reads as the real one. */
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
  const chosen = [
    ...new Set(all.map(realSatDate).filter((d) => !savedTestDatePassed(d, now))),
  ].sort();
  return { chosen, next: nearestTestDate(chosen, now), saved: saved ?? null };
}

export type SatDatesSave =
  | { ok: true; chosen: string[]; next: string | null }
  | { ok: false; why: "invalid" | "passed" | "read" | "write" | "many"; problem?: string };

/**
 * Saves the full list of dates the student holds. Each must be an SAT date still ahead; the nearest
 * becomes users.sat_test_date. An empty list is "not sure yet", refused by the one writer once the
 * saved date's SAT day has begun. `tutor` (users.id) is set when their tutor makes the change, and is
 * kept on every row added or removed. Never throws.
 */
export async function saveSatDates(
  clerkId: string,
  dates: readonly string[],
  now: Date | number = Date.now(),
  tutor?: string
): Promise<SatDatesSave> {
  const source = tutor ? "tutor" : "student";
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
    const id = (me as { id: string }).id;
    const all = [...chosen, today];
    if (tutor) await keepTestDate(db, id, today, source, all, false, tutor);
    else await keepTestDate(db, id, today, source, all);
    return { ok: true, chosen: [...chosen, today].sort(), next: today };
  }
  const next = nearestTestDate(chosen, now);
  const saved = await saveSatDate(clerkId, {
    testType: "sat",
    testDate: next,
    source,
    chosen,
    ...(tutor ? { by: tutor } : {}),
  });
  if (!saved.ok) return saved;
  return { ok: true, chosen, next };
}

/** True when the saved next date gives way: its day is behind the student, or it was never an SAT. */
const gaveWay = (saved: string, now: Date | number) =>
  savedTestDatePassed(saved, now) || realSatDate(saved) !== saved;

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
  if (next && saved !== next && (!saved || gaveWay(saved, now))) {
    // a one-date save: it adds and moves "next", and removes no date, so a save made at the same
    // moment is never lost (save-sat-date.ts)
    const r = await saveSatDate(clerkId, { testType: "sat", testDate: next, source: "student" });
    if (!r.ok) console.error("[sat-dates] the next date did not move on:", r.why);
  }
  return { chosen, next };
}

/**
 * The next date for the student's own portal load, from their account's row: null when the saved one
 * stands, which is nearly always and reads nothing. Once its day is behind them, the page they are opening
 * already shows the following date they chose; it was once saved only after that page had been sent.
 * Never throws: a failed read keeps the saved date.
 */
export async function nextSatDateOnLoad(
  clerkId: string,
  row: Record<string, unknown> | null,
  now: Date | number = Date.now()
): Promise<string | null> {
  const saved = typeof row?.sat_test_date === "string" ? row.sat_test_date.slice(0, 10) : null;
  if (typeof row?.id !== "string" || !saved || !gaveWay(saved, now)) return null;
  try {
    return (await rollNextSatDate(clerkId, row.id, now)).next;
  } catch (e) {
    console.error("[sat-dates] roll on load failed:", (e as { message?: string })?.message ?? e);
    return null;
  }
}

const ROLL_CHUNK = 200;

/**
 * The nightly roll: every student holding a date still ahead whose saved next date is behind them
 * (or empty) gets the following chosen date as next. Returns how many were looked at. Throws only
 * when the first read fails, so the job's log shows it.
 */
export async function rollPassedSatDates(now: Date | number = Date.now()): Promise<number> {
  const db = untypedAdmin();
  const { data: ahead, error } = await db
    .from("student_test_dates")
    .select("user_id")
    .is("removed_at", null)
    .gte("test_date", centralDay(now));
  if (error) throw error;
  const ids = [...new Set(((ahead ?? []) as { user_id: string }[]).map((r) => r.user_id))];
  let looked = 0;
  for (let i = 0; i < ids.length; i += ROLL_CHUNK) {
    const { data: users, error: usersError } = await db
      .from("users")
      .select("id, clerk_id, sat_test_date")
      .in("id", ids.slice(i, i + ROLL_CHUNK));
    if (usersError) throw usersError;
    for (const u of (users ?? []) as {
      id: string;
      clerk_id: string | null;
      sat_test_date: string | null;
    }[]) {
      if (!u.clerk_id || (u.sat_test_date && !gaveWay(u.sat_test_date.slice(0, 10), now))) continue;
      looked++;
      await rollNextSatDate(u.clerk_id, u.id, now);
    }
  }
  return looked;
}
