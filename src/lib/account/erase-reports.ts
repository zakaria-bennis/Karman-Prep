import "server-only";
// A person's score reports, in their own name or sent with a seat they hold (or, for its only parent, one no student
// holds yet): the files, then the rows. What the
// database deletes by itself (erase_person) goes by the student's name alone, so a seat's own go here, before it. Safe
// to run again.
import { BUCKET } from "@/lib/score-reports/store";
import type { UntypedAdmin } from "@/lib/school/db";

interface Report {
  id: string;
  storage_path: string;
  student_clerk_id: string | null;
}
const COLUMNS = "id, storage_path, student_clerk_id";
/** Postgres: another row, a decision about money, still points at this one. */
const POINTED_AT = "23503";

const stop = (what: string, error: { message: string } | null) => {
  if (error) throw new Error(`erase ${what}: ${error.message}`);
};

/** What a decision was made on stays as its scores alone. Its owner is no one, so nothing is read for them again. */
async function blank(db: UntypedAdmin, id: string) {
  const { error } = await db
    .from("score_reports")
    .update({
      student_clerk_id: "deleted",
      file_name: "deleted.pdf",
      storage_path: `deleted/${id}`,
      read_name: null,
      read_test_date: null,
      student_test_date: null,
      metadata: {},
      flags: [],
      model_note: null,
      uploaded_by: "deleted",
    })
    .eq("id", id);
  stop("report", error);
}

export async function removeReports(db: UntypedAdmin, clerkId: string): Promise<void> {
  const [own, held, parentOf, decided] = await Promise.all([
    db.from("score_reports").select(COLUMNS).eq("student_clerk_id", clerkId),
    db.from("seat_reservations").select("id").eq("clerk_user_id", clerkId),
    db
      .from("seat_reservations")
      .select("id, parent_clerk_ids")
      .contains("parent_clerk_ids", [clerkId])
      .is("clerk_user_id", null),
    db.from("pro_guarantee_claims").select("id").eq("student_clerk_id", clerkId),
  ]);
  stop("reports", own.error ?? held.error ?? parentOf.error ?? decided.error);
  const alone = ((parentOf.data ?? []) as { id: string; parent_clerk_ids: string[] }[]).filter(
    (s) => s.parent_clerk_ids.every((id) => id === clerkId)
  );
  const seats = [...((held.data ?? []) as { id: string }[]), ...alone].map((s) => s.id);
  const bySeat = seats.length
    ? await db.from("score_reports").select(COLUMNS).in("reservation_id", seats)
    : { data: [], error: null };
  stop("reports", bySeat.error);
  const all = [
    ...new Map(
      [...((own.data ?? []) as Report[]), ...((bySeat.data ?? []) as Report[])].map((r) => [
        r.id,
        r,
      ])
    ).values(),
  ];

  const paths = all.map((r) => r.storage_path).filter((p) => !/^deleted(\/|$)/.test(p));
  if (paths.length) stop("reports", (await db.storage.from(BUCKET).remove(paths)).error);

  const money = !!decided.data?.length;
  for (const r of all) {
    if (r.student_clerk_id === clerkId) {
      // erase_person deletes these with the start they set, unless money was decided on them
      if (money) await blank(db, r.id);
      continue;
    }
    const { error } = await db.from("score_reports").delete().eq("id", r.id);
    if (error?.code === POINTED_AT) await blank(db, r.id);
    else stop("report", error);
  }
  if (money || !seats.length) return;
  // the score a seat started from, kept under the seat until there was an account
  const starts = await db.from("guarantee_starts").select("id").in("reservation_id", seats);
  stop("start", starts.error);
  const ids = ((starts.data ?? []) as { id: string }[]).map((s) => s.id);
  if (!ids.length) return;
  stop("start", (await db.from("guarantee_start_events").delete().in("start_id", ids)).error);
  stop("start", (await db.from("guarantee_starts").delete().in("id", ids)).error);
}
