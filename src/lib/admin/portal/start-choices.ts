import "server-only";
/* The guarantee starts an admin may set or put in place of a voided one, and the students waiting for
 * one (migration 20261208230000_guarantee_starts.sql). */
import { PLACEMENT_FORM } from "@/lib/exams/placement";
import { adb, fullName, rows } from "./db";

export interface StartChoice {
  source: "placement" | "report";
  id: string;
  /** The score the admin is shown, and the one the database checks again at the click. */
  score: number;
  at: string;
}

/** A student's own finished placement exams and "before" reports (the student's numbers once
 *  corrected), those filed under any of their seats included, never one ruled fake. For a student who
 *  exists only as a seat, the seat's reports. */
export async function startChoicesFor(who: {
  clerk?: string;
  seat?: string;
}): Promise<StartChoice[]> {
  const db = adb();
  const seats = who.clerk
    ? await rows<{ id: string }>(
        db.from("seat_reservations").select("id").eq("clerk_user_id", who.clerk)
      )
    : [];
  const owned = [
    ...(who.clerk ? [`student_clerk_id.eq.${who.clerk}`] : []),
    ...seats.map((x) => `reservation_id.eq.${x.id}`),
    ...(who.seat ? [`reservation_id.eq.${who.seat}`] : []),
  ];
  if (!owned.length) return [];
  const [sittings, reports] = await Promise.all([
    who.clerk
      ? rows<{ id: string; completed_at: string | null; result: { total?: number } | null }>(
          db
            .from("exam_sittings")
            .select("id, completed_at, result")
            .eq("student_id", who.clerk)
            .eq("form", PLACEMENT_FORM)
            .not("completed_at", "is", null)
        )
      : Promise.resolve([]),
    rows<{
      id: string;
      created_at: string;
      read_total: number | null;
      student_total: number | null;
      corrected_at: string | null;
      review_verdict: string | null;
    }>(
      db
        .from("score_reports")
        .select("id, created_at, read_total, student_total, corrected_at, review_verdict")
        .or(owned.join(","))
        .eq("kind", "before")
    ),
  ]);
  return [
    ...sittings.flatMap((s) =>
      typeof s.result?.total === "number" && s.completed_at
        ? [{ source: "placement" as const, id: s.id, score: s.result.total, at: s.completed_at }]
        : []
    ),
    ...reports.flatMap((r) => {
      const score = r.corrected_at ? r.student_total : r.read_total;
      return score !== null && r.review_verdict !== "fake"
        ? [{ source: "report" as const, id: r.id, score, at: r.created_at }]
        : [];
    }),
  ].sort((a, b) => a.at.localeCompare(b.at));
}

export interface StartToSet {
  /** The person page, when the student has an account. */
  userId: string | null;
  clerkId: string | null;
  seatId: string | null;
  name: string;
  why: "voided" | "real" | "missing" | "bad_total";
  since: string;
  choices: StartChoice[];
}

/** Students on a guarantee who need an admin to set their start (guarantee_needs_start), with what
 *  each could be set from. Null when it cannot be read. */
export async function loadStartsToSet(): Promise<StartToSet[] | null> {
  const db = adb();
  const { data, error } = await db.rpc("guarantee_needs_start");
  if (error || !Array.isArray(data)) return null;
  const list = data as {
    student_clerk_id: string | null;
    reservation_id: string | null;
    why: StartToSet["why"];
    since: string;
  }[];
  if (!list.length) return [];
  const clerks = list.map((x) => x.student_clerk_id).filter((c): c is string => !!c);
  const seatIds = list.map((x) => x.reservation_id).filter((c): c is string => !!c);
  const [users, seats] = await Promise.all([
    clerks.length
      ? rows<{
          id: string;
          clerk_id: string;
          first_name: string | null;
          last_name: string | null;
          email: string | null;
        }>(
          db
            .from("users")
            .select("id, clerk_id, first_name, last_name, email")
            .in("clerk_id", clerks)
        )
      : Promise.resolve([]),
    seatIds.length
      ? rows<{ id: string; student_first_name: string | null }>(
          db.from("seat_reservations").select("id, student_first_name").in("id", seatIds)
        )
      : Promise.resolve([]),
  ]);
  return Promise.all(
    list.map(async (x) => {
      const u = users.find((v) => v.clerk_id === x.student_clerk_id);
      const seat = seats.find((v) => v.id === x.reservation_id);
      return {
        userId: u?.id ?? null,
        clerkId: x.student_clerk_id,
        seatId: x.student_clerk_id ? null : x.reservation_id,
        name: u ? fullName(u) : (seat?.student_first_name ?? "A student"),
        why: x.why,
        since: x.since,
        choices: await startChoicesFor(
          x.student_clerk_id ? { clerk: x.student_clerk_id } : { seat: x.reservation_id ?? "" }
        ),
      };
    })
  );
}
