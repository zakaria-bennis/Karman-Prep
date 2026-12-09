import "server-only";
/*
 * The guarantee's official starting score: the one source every screen reads (founder, 2026-12-08:
 * "one score, one step"; a number a parent has seen never moves). The written rule (offer.ts,
 * GUARANTEE) is an official SAT score from the last six months, or Karman's placement exam; "the
 * starting score is set before the first class and stays put".
 *
 * The start is saved once, in guarantee_starts, at the first official event (migration
 * 20261208230000_guarantee_starts.sql): a placement exam finishing with a total, a "before" report
 * read with a total from an SAT within GUARANTEE.baselineMonths (it counts right away, founder
 * 2026-12-08), or an admin marking a report real. Later events, a student's correction and routine
 * admin clicks never change it; only the admin's void (with a reason) does. This file only reads.
 *
 * With no live start, the family sees "in review" when a "before" report is waiting (no numbers read
 * yet, or an SAT too old, undated or dated after it was sent, to count by itself), when an exam or a
 * report that counts is in but its start is not saved yet (the sweep or an admin saves it; never "has
 * not taken the placement exam yet" after the student took it), and when an admin
 * voided the student's start with nothing in its place: no event saves the next one by itself, only an
 * admin does (founder ruling via the orchestrator, 2026-12-08: never "has not taken the placement exam
 * yet" to a student who cannot retake it). A read that fails is "unknown": it claims nothing.
 * A seat counts as the student's once it is linked to their account, whatever its paid status.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { centralDay } from "@/lib/dates/test-day";
import { GUARANTEE } from "@/lib/marketing/offer";
import { PLACEMENT_FORM } from "@/lib/exams/placement";

export interface OfficialStart {
  /** guarantee_starts.id: what the admin's void names. */
  id: string;
  score: number;
  /** admin: a score an admin typed after reading the report by eye. */
  source: "placement" | "report" | "admin";
  /** When it became the start on our side, never the SAT's own test date. */
  at: string;
}

export interface StartState {
  start: OfficialStart | null;
  /** No live start, and an admin must act: a report the family sent is waiting, or the start was
   *  voided with nothing in its place. */
  inReview: boolean;
  /** No live start because an admin voided it: an admin sets the next one. */
  voided: boolean;
  /** Why the start is in review, so no screen tells a family something they did not do: a "before"
   *  report the family sent ("report"), a finished placement exam with no start saved yet
   *  ("placement"), or a void with nothing in its place ("voided"). A sent report wins, then the
   *  exam. Null when not in review. */
  reviewWhy: "report" | "placement" | "voided" | null;
  /** A read failed: nothing is known, and nothing may be claimed. */
  unknown: boolean;
}

export const NO_START: StartState = {
  start: null,
  inReview: false,
  voided: false,
  reviewWhy: null,
  unknown: false,
};
export const UNKNOWN_START: StartState = {
  start: null,
  inReview: false,
  voided: false,
  reviewWhy: null,
  unknown: true,
};

export interface ReportFact {
  kind: string;
  read_total: number | null;
  read_test_date: string | null;
  created_at: string;
  review_verdict: string | null;
}

/** A report with no start saved behind it is waiting for an admin when it would not start the
 *  guarantee by itself: no numbers read yet, or an SAT undated or older than the written months
 *  (the same rule as report_starts_on_send in the migration). A fake one is not waiting. */
export function reportWaiting(r: ReportFact): boolean {
  if (r.kind !== "before" || r.review_verdict === "fake") return false;
  if (r.read_total === null || r.read_test_date === null) return true;
  const sent = centralDay(new Date(r.created_at));
  if (r.read_test_date > sent) return true;
  const [y, m, d] = sent.split("-").map(Number);
  // months back on the calendar, the last day of a shorter month standing in, as Postgres counts
  const first = new Date(Date.UTC(y!, m! - 1 - GUARANTEE.baselineMonths, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d!, last));
  return r.read_test_date < first.toISOString().slice(0, 10);
}

/** A "before" report that counts by itself the moment it is read (report_starts_on_send). */
function reportCounts(r: ReportFact): boolean {
  return (
    r.kind === "before" &&
    r.review_verdict !== "fake" &&
    r.read_total !== null &&
    r.read_total >= 400 &&
    r.read_total <= 1600 &&
    !reportWaiting(r)
  );
}

interface SavedStart {
  id: string;
  student_clerk_id: string | null;
  reservation_id: string | null;
  score: number;
  source: OfficialStart["source"];
  set_at: string;
  voided_at: string | null;
}

/**
 * The saved start for each student, in three reads however many students there are: the student's
 * seats, every start by account or seat (live or voided), and, for students with none live, their
 * waiting reports. A failed read makes every student "unknown", never "none".
 */
export async function loadOfficialStarts(
  db: SupabaseClient,
  clerkIds: readonly string[]
): Promise<Map<string, StartState>> {
  const out = new Map<string, StartState>();
  const ids = [...new Set(clerkIds.filter(Boolean))];
  if (!ids.length) return out;
  const unknown = () => new Map(ids.map((id) => [id, UNKNOWN_START]));
  const seats = await db
    .from("seat_reservations")
    .select("id, clerk_user_id")
    .in("clerk_user_id", ids);
  if (seats.error) return unknown();
  const seatRows = (seats.data ?? []) as { id: string; clerk_user_id: string }[];
  const seatOwner = new Map(seatRows.map((s) => [s.id, s.clerk_user_id]));
  const by = (column: string, list: readonly string[]) =>
    list.length ? [`${column}.in.(${list.join(",")})`] : [];
  const keys = [...by("student_clerk_id", ids), ...by("reservation_id", [...seatOwner.keys()])];
  const saved = await db
    .from("guarantee_starts")
    .select("id, student_clerk_id, reservation_id, score, source, set_at, voided_at")
    .or(keys.join(","));
  if (saved.error) return unknown();
  const ownerOf = (r: { student_clerk_id: string | null; reservation_id: string | null }) =>
    r.student_clerk_id ?? (r.reservation_id ? seatOwner.get(r.reservation_id) : undefined);
  const startOf = new Map<string, OfficialStart>();
  const hadOne = new Set<string>();
  for (const r of ((saved.data ?? []) as SavedStart[]).sort((a, b) =>
    a.set_at.localeCompare(b.set_at)
  )) {
    const owner = ownerOf(r);
    if (!owner) continue;
    if (r.voided_at) hadOne.add(owner);
    else if (!startOf.has(owner))
      startOf.set(owner, { id: r.id, score: r.score, source: r.source, at: r.set_at });
  }
  const without = ids.filter((id) => !startOf.has(id));
  const sent = new Set<string>();
  const sat = new Set<string>();
  if (without.length) {
    const seatsOf = [...seatOwner].filter(([, o]) => without.includes(o)).map(([s]) => s);
    const reports = await db
      .from("score_reports")
      .select(
        "student_clerk_id, reservation_id, kind, read_total, read_test_date, created_at, review_verdict"
      )
      .eq("kind", "before")
      .or([...by("student_clerk_id", without), ...by("reservation_id", seatsOf)].join(","));
    if (reports.error) return unknown();
    for (const r of (reports.data ?? []) as (ReportFact & {
      student_clerk_id: string | null;
      reservation_id: string | null;
    })[]) {
      const owner = ownerOf(r);
      // waiting for an admin, or counted with its start not saved yet: in review either way
      if (owner && (reportWaiting(r) || reportCounts(r))) sent.add(owner);
    }
    // a finished placement exam with no start saved behind it: in review, never "not taken yet"
    const sittings = await db
      .from("exam_sittings")
      .select("student_id")
      .eq("form", PLACEMENT_FORM)
      .not("completed_at", "is", null)
      .in("student_id", without);
    if (sittings.error) return unknown();
    for (const s of (sittings.data ?? []) as { student_id: string }[]) sat.add(s.student_id);
  }
  for (const id of ids) {
    const start = startOf.get(id) ?? null;
    const voided = !start && hadOne.has(id);
    const reviewWhy = start
      ? null
      : sent.has(id)
        ? ("report" as const)
        : sat.has(id)
          ? ("placement" as const)
          : voided
            ? ("voided" as const)
            : null;
    out.set(id, { start, inReview: reviewWhy !== null, voided, reviewWhy, unknown: false });
  }
  return out;
}

/** A student's start in one word for admin lists: a failed read (or no answer at all) is "unknown",
 *  never "none"; a void with nothing in its place is "voided", as the person page says. */
export function startStanding(
  state: StartState | undefined
): "unknown" | "in" | "review" | "voided" | "none" {
  if (!state || state.unknown) return "unknown";
  if (state.start) return "in";
  if (state.reviewWhy === "voided") return "voided";
  return state.inReview ? "review" : "none";
}

export async function loadOfficialStart(db: SupabaseClient, clerkId: string): Promise<StartState> {
  return (await loadOfficialStarts(db, [clerkId])).get(clerkId) ?? UNKNOWN_START;
}
