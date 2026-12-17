import "server-only";
/*
 * What the portal needs to show a Cohort or Private student their way in: their seat (its cohort,
 * when it was paid, the score given at registration), the placement exam, and their score reports.
 * Read once on the server with the rest of the portal (src/lib/portal/load.ts). Never fails the
 * portal: what cannot be read counts as not there yet.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { PLACEMENT_FORM } from "@/lib/exams/placement";
import { seatPlacementDue } from "@/lib/exams/placement-due";
import { loadOfficialStart } from "@/lib/guarantee/official-start";
import type { EntryState } from "./rules";
import { reportsFor } from "./store";

export async function loadEntry(
  db: SupabaseClient,
  student: { clerkId: string; firstName: string | null },
  plan: "cohort" | "private",
  today: string
): Promise<EntryState> {
  const [seats, sitting] = await Promise.all([
    db
      .from("seat_reservations")
      .select("id, program_id, paid_at, start_score")
      .eq("clerk_user_id", student.clerkId)
      .in("status", ["paid", "placed"])
      .order("paid_at", { ascending: false })
      .then(
        (r) =>
          (r.data ?? []) as {
            id: string;
            program_id: string | null;
            paid_at: string | null;
            start_score: number | null;
          }[],
        () => []
      ),
    db
      .from("exam_sittings")
      .select("completed_at")
      .eq("student_id", student.clerkId)
      .eq("form", PLACEMENT_FORM)
      .maybeSingle()
      .then(
        (r) => r.data as { completed_at: string | null } | null,
        () => null
      ),
  ]);
  const [reports, official] = await Promise.all([
    reportsFor({
      studentClerkId: student.clerkId,
      reservationId: null,
      seatIds: seats.map((s) => s.id),
      firstName: student.firstName,
      lastName: null,
      declaredTotal: null,
      uploadedBy: student.clerkId,
    }).catch(() => []),
    loadOfficialStart(db, student.clerkId),
  ]);
  const seat = seats[0] ?? null;
  return {
    // the guarantee's own start (official-start.ts), or a report the family sent that waits for our
    // check; a report ruled fake leaves the way in open
    // a read that failed claims nothing, so it never asks for the exam either
    done: official.start !== null || official.inReview || official.unknown,
    hasScore: seats.some((s) => s.start_score !== null),
    placementDue:
      plan === "cohort" && seat
        ? (seatPlacementDue(seat.program_id, seat.paid_at, today)?.due ?? null)
        : null,
    placementOpen: sitting !== null && !sitting.completed_at,
    reports,
  };
}
