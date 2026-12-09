import "server-only";
/*
 * The guarantee's official starting score: the one source every screen reads (founder, 2026-12-08:
 * "one score, one step"). The written rule (offer.ts, GUARANTEE) is an official SAT score from the
 * last six months, or for a student with no SAT score yet, Karman's placement exam; "the starting
 * score is set before the first class and stays put".
 *
 * So a start is either:
 * - a finished placement exam (exam_sittings, form 99), from the moment it was finished, or
 * - a "before" score report that counts: one whose check found nothing (from when it was sent), or
 *   one an admin cleared after a flag (from when they cleared it). A report flagged and waiting for
 *   an admin is "in review"; one an admin ruled fake never counts.
 * The earliest of these wins and never changes, so a number a parent has seen never moves. A
 * practice test, the diagnostic or the score typed when a seat was reserved is never a start.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { PLACEMENT_FORM } from "@/lib/exams/placement";

export interface OfficialStart {
  score: number;
  source: "placement" | "report";
  /** When it became the start on our side, never the SAT's own test date. */
  at: string;
}

export interface StartState {
  start: OfficialStart | null;
  /** No start yet, and a report the family sent is waiting for an admin's look. */
  inReview: boolean;
}

export const NO_START: StartState = { start: null, inReview: false };

export interface SittingFact {
  completed_at: string | null;
  result: { total?: number | null } | null;
}

export interface ReportFact {
  kind: string;
  created_at: string;
  read_total: number | null;
  student_total: number | null;
  corrected_at: string | null;
  verdict: string | null;
  review_verdict: string | null;
  reviewed_at: string | null;
}

/** How one report stands: counted from a moment, waiting for an admin, or never. */
export function reportStanding(
  r: ReportFact
): { kind: "counts"; at: string; score: number } | { kind: "review" } | { kind: "never" } {
  if (r.kind !== "before" || r.review_verdict === "fake") return { kind: "never" };
  const score = r.corrected_at !== null ? r.student_total : r.read_total;
  if (r.review_verdict === "real")
    return score !== null && r.reviewed_at
      ? { kind: "counts", at: r.reviewed_at, score }
      : { kind: "review" };
  if (r.verdict === "looks-real" && score !== null)
    return { kind: "counts", at: r.created_at, score };
  return { kind: "review" };
}

/** The start from what is on file. Pure, so every state can be tested. */
export function pickOfficialStart(
  sittings: readonly SittingFact[],
  reports: readonly ReportFact[]
): StartState {
  const found: OfficialStart[] = [];
  for (const s of sittings) {
    const total = s.result?.total;
    if (s.completed_at && typeof total === "number")
      found.push({ score: total, source: "placement", at: s.completed_at });
  }
  let review = false;
  for (const r of reports) {
    const st = reportStanding(r);
    if (st.kind === "counts") found.push({ score: st.score, source: "report", at: st.at });
    else if (st.kind === "review") review = true;
  }
  const start = found.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0] ?? null;
  return { start, inReview: start === null && review };
}

const REPORT_COLUMNS =
  "student_clerk_id, reservation_id, kind, created_at, read_total, student_total, corrected_at, verdict, review_verdict, reviewed_at";

/**
 * The start for each student, read in three queries however many students there are. Reports count
 * from the student's account and from their paid seats. What cannot be read counts as no start.
 */
export async function loadOfficialStarts(
  db: SupabaseClient,
  clerkIds: readonly string[]
): Promise<Map<string, StartState>> {
  const out = new Map<string, StartState>();
  const ids = [...new Set(clerkIds.filter(Boolean))];
  if (!ids.length) return out;
  const [sittings, seats] = await Promise.all([
    db
      .from("exam_sittings")
      .select("student_id, completed_at, result")
      .eq("form", PLACEMENT_FORM)
      .in("student_id", ids)
      .then(
        (r) => (r.error ? [] : ((r.data ?? []) as (SittingFact & { student_id: string })[])),
        () => []
      ),
    db
      .from("seat_reservations")
      .select("id, clerk_user_id")
      .in("clerk_user_id", ids)
      .in("status", ["paid", "placed"])
      .then(
        (r) => (r.error ? [] : ((r.data ?? []) as { id: string; clerk_user_id: string }[])),
        () => []
      ),
  ]);
  const seatOwner = new Map(seats.map((s) => [s.id, s.clerk_user_id]));
  const ors = [
    `student_clerk_id.in.(${ids.join(",")})`,
    ...(seats.length ? [`reservation_id.in.(${seats.map((s) => s.id).join(",")})`] : []),
  ];
  const reports = await db
    .from("score_reports")
    .select(REPORT_COLUMNS)
    .eq("kind", "before")
    .or(ors.join(","))
    .then(
      (r) =>
        r.error
          ? []
          : ((r.data ?? []) as (ReportFact & {
              student_clerk_id: string | null;
              reservation_id: string | null;
            })[]),
      () => []
    );
  for (const id of ids) {
    out.set(
      id,
      pickOfficialStart(
        sittings.filter((s) => s.student_id === id),
        reports.filter(
          (r) =>
            r.student_clerk_id === id ||
            (r.reservation_id !== null && seatOwner.get(r.reservation_id) === id)
        )
      )
    );
  }
  return out;
}

export async function loadOfficialStart(db: SupabaseClient, clerkId: string): Promise<StartState> {
  return (await loadOfficialStarts(db, [clerkId])).get(clerkId) ?? NO_START;
}
