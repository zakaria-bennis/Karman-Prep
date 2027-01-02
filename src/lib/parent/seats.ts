import "server-only";
/*
 * Paid Cohort seats a parent is on whose student is not connected to them (src/lib/reserve writes
 * the table; this only reads it). Being on a seat, even as the one who paid, connects nobody
 * (review S7, 2026-12-01): until the student says yes in their Settings the parent portal shows
 * this parent the seat, its state and, to the payer, billing. Nothing of the student's work.
 *   no account yet   the student's own link, to send
 *   asked            the student has an account and has not answered yet
 *   neither          the student said no, disconnected, or let the request run out
 */
import { stillToCome } from "@/lib/reserve/later-words";
import { allPrograms, notRunning } from "@/lib/reserve/programs";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";

export interface ParentSeat {
  studentFirstName: string | null;
  /** The student's own link, the one the reservation's landing page offers. Null once the student
   *  has an account. */
  claimPath: string | null;
  /** The student has been asked to connect and has not answered. */
  asked: boolean;
  /** The reservation, only for the account that paid for it: what billing opens with. */
  billingId: string | null;
  /** The payments still to come after a deposit, to the payer. */
  toCome: string | null;
  /** Held with the deposit, so "Paid" alone would be untrue. */
  deposit: boolean;
  /** Which class the seat is in. */
  classWords: string;
}

/** "For the May 1 SAT. Classes start the week of March 1, 2027." */
export function classWords(programId: string | null): string {
  const p = allPrograms().find((x) => x.id === programId);
  if (p && notRunning(p.id)) return "";
  if (!p) return "The SAT date isn't set yet. We'll agree on it with you.";
  return `For the ${p.sat} SAT. Classes start ${p.starts}.`;
}

export function claimPath(claimToken: string): string {
  return `/reserve/claim?r=${encodeURIComponent(claimToken)}`;
}

type SeatRow = {
  id: string;
  student_first_name: string | null;
  claim_token: string;
  clerk_user_id: string | null;
  stripe_customer_id: string | null;
  payment_option: string | null;
  paid_at: string | null;
  program_id: string | null;
  details: { buyer?: unknown } | null;
};

/** The account that paid for a seat: the one that made the reservation. */
export const paidBy = (row: Pick<SeatRow, "details" | "stripe_customer_id">, clerkId: string) =>
  !!row.stripe_customer_id && row.details?.buyer === clerkId;

/** Soonest paid first. A failed read throws; the portal still opens and says so (view-server.ts). */
export async function parentSeats(
  parent: { clerkId: string; userId: string },
  /** Students already connected to this parent: their seats show on the student's own page. */
  linkedClerkIds: string[],
  supabase: UntypedAdmin = untypedAdmin(),
  now = new Date()
): Promise<ParentSeat[]> {
  const { data, error } = await supabase
    .from("seat_reservations")
    .select(
      "id, student_first_name, claim_token, clerk_user_id, stripe_customer_id, payment_option, paid_at, program_id, details"
    )
    .in("status", ["paid", "placed"])
    .contains("parent_clerk_ids", [parent.clerkId])
    .order("paid_at", { ascending: true });
  if (error) throw error;
  const rows = ((data ?? []) as SeatRow[]).filter(
    (r) => !r.clerk_user_id || !linkedClerkIds.includes(r.clerk_user_id)
  );
  const students = rows.flatMap((r) => (r.clerk_user_id ? [r.clerk_user_id] : []));
  const asked = students.length ? await askedStudents(parent.userId, students, supabase, now) : [];
  return rows.map((r) => ({
    studentFirstName: r.student_first_name?.trim() || null,
    claimPath: r.clerk_user_id ? null : claimPath(r.claim_token),
    asked: !!r.clerk_user_id && asked.includes(r.clerk_user_id),
    billingId: paidBy(r, parent.clerkId) ? r.id : null,
    toCome:
      r.payment_option === "installments" && paidBy(r, parent.clerkId)
        ? stillToCome(r.paid_at, r.program_id, now.getTime())
        : null,
    deposit: r.payment_option === "installments",
    classWords: classWords(r.program_id),
  }));
}

/** Of these students, the ones this parent waits on for an answer. Unreadable reads as none. */
async function askedStudents(
  parentUserId: string,
  studentClerkIds: string[],
  supabase: UntypedAdmin,
  now: Date
): Promise<string[]> {
  const [users, open] = await Promise.all([
    supabase.from("users").select("id, clerk_id").in("clerk_id", studentClerkIds),
    supabase
      .from("parent_invites")
      .select("student_user_id")
      .eq("claimed_by_user_id", parentUserId)
      .is("accepted_at", null)
      .is("declined_at", null)
      .is("revoked_at", null)
      .gt("expires_at", now.toISOString()),
  ]);
  if (users.error || open.error) {
    console.error("[parent] seat requests could not be read", users.error ?? open.error);
    return [];
  }
  const waiting = new Set(
    ((open.data ?? []) as { student_user_id: string }[]).map((r) => r.student_user_id)
  );
  return ((users.data ?? []) as { id: string; clerk_id: string }[])
    .filter((u) => waiting.has(u.id))
    .map((u) => u.clerk_id);
}
