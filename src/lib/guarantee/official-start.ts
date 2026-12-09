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
 * With no start saved, a "before" report that is waiting (no numbers read yet, or an SAT too old or
 * undated to count by itself) is "in review". A read that fails is "unknown": it claims nothing.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { centralDay } from "@/lib/dates/test-day";
import { GUARANTEE } from "@/lib/marketing/offer";

export interface OfficialStart {
  /** guarantee_starts.id: what the admin's void names. */
  id: string;
  score: number;
  source: "placement" | "report";
  /** When it became the start on our side, never the SAT's own test date. */
  at: string;
}

export interface StartState {
  start: OfficialStart | null;
  /** No start yet, and a report the family sent is waiting for an admin. */
  inReview: boolean;
  /** A read failed: nothing is known, and nothing may be claimed. */
  unknown: boolean;
}

export const NO_START: StartState = { start: null, inReview: false, unknown: false };
export const UNKNOWN_START: StartState = { start: null, inReview: false, unknown: true };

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
  const [y, m, d] = sent.split("-").map(Number);
  // months back on the calendar, the last day of a shorter month standing in, as Postgres counts
  const first = new Date(Date.UTC(y!, m! - 1 - GUARANTEE.baselineMonths, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d!, last));
  return r.read_test_date < first.toISOString().slice(0, 10);
}

interface SavedStart {
  id: string;
  student_clerk_id: string | null;
  reservation_id: string | null;
  score: number;
  source: "placement" | "report";
  set_at: string;
}

/**
 * The saved start for each student, in three reads however many students there are: the student's
 * paid seats, the saved starts by account or seat, and, for students with none, their waiting
 * reports. A failed read makes every student "unknown", never "none".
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
    .in("clerk_user_id", ids)
    .in("status", ["paid", "placed"]);
  if (seats.error) return unknown();
  const seatRows = (seats.data ?? []) as { id: string; clerk_user_id: string }[];
  const seatOwner = new Map(seatRows.map((s) => [s.id, s.clerk_user_id]));
  const by = (column: string, list: readonly string[]) =>
    list.length ? [`${column}.in.(${list.join(",")})`] : [];
  const keys = [...by("student_clerk_id", ids), ...by("reservation_id", [...seatOwner.keys()])];
  const saved = await db
    .from("guarantee_starts")
    .select("id, student_clerk_id, reservation_id, score, source, set_at")
    .is("voided_at", null)
    .or(keys.join(","));
  if (saved.error) return unknown();
  const ownerOf = (r: { student_clerk_id: string | null; reservation_id: string | null }) =>
    r.student_clerk_id ?? (r.reservation_id ? seatOwner.get(r.reservation_id) : undefined);
  const startOf = new Map<string, OfficialStart>();
  for (const r of ((saved.data ?? []) as SavedStart[]).sort((a, b) =>
    a.set_at.localeCompare(b.set_at)
  )) {
    const owner = ownerOf(r);
    if (owner && !startOf.has(owner))
      startOf.set(owner, { id: r.id, score: r.score, source: r.source, at: r.set_at });
  }
  const without = ids.filter((id) => !startOf.has(id));
  const waiting = new Set<string>();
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
      if (owner && reportWaiting(r)) waiting.add(owner);
    }
  }
  for (const id of ids)
    out.set(id, { start: startOf.get(id) ?? null, inReview: waiting.has(id), unknown: false });
  return out;
}

export async function loadOfficialStart(db: SupabaseClient, clerkId: string): Promise<StartState> {
  return (await loadOfficialStarts(db, [clerkId])).get(clerkId) ?? UNKNOWN_START;
}
