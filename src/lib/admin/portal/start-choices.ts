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

type Who = { clerk?: string; seat?: string };

type Sitting = {
  id: string;
  student_id: string;
  completed_at: string | null;
  result: { total?: number } | null;
};
type Report = {
  id: string;
  student_clerk_id: string | null;
  reservation_id: string | null;
  created_at: string;
  read_total: number | null;
  student_total: number | null;
  corrected_at: string | null;
  review_verdict: string | null;
};

/** The rows of a few dozen ids at a time, all side by side: a long list is too long an address. */
const some = async <T>(
  ids: readonly string[],
  ask: (part: string[]) => Parameters<typeof rows<T>>[0]
): Promise<T[]> => {
  const parts: string[][] = [];
  for (let i = 0; i < ids.length; i += 40) parts.push(ids.slice(i, i + 40));
  return (await Promise.all(parts.map((part) => rows<T>(ask(part))))).flat();
};

/** Each student's own finished placement exams and "before" reports (the student's numbers once
 *  corrected), those filed under any of their seats included, never one ruled fake. For a student who
 *  exists only as a seat, the seat's reports. All the students in one go, in the order they were given. */
export async function startChoicesForAll(whos: readonly Who[]): Promise<StartChoice[][]> {
  const db = adb();
  const clerks = [...new Set(whos.flatMap((w) => (w.clerk ? [w.clerk] : [])))];
  const REPORT =
    "id, student_clerk_id, reservation_id, created_at, read_total, student_total, corrected_at, review_verdict";
  const reportsBy = (column: "student_clerk_id" | "reservation_id", ids: readonly string[]) =>
    some<Report>(ids, (part) =>
      db.from("score_reports").select(REPORT).in(column, part).eq("kind", "before")
    );
  const seatsRead = some<{ id: string; clerk_user_id: string }>(clerks, (part) =>
    db.from("seat_reservations").select("id, clerk_user_id").in("clerk_user_id", part)
  );
  const [seats, sittings, ofAccounts, ofSeats] = await Promise.all([
    seatsRead,
    some<Sitting>(clerks, (part) =>
      db
        .from("exam_sittings")
        .select("id, student_id, completed_at, result")
        .in("student_id", part)
        .eq("form", PLACEMENT_FORM)
        .not("completed_at", "is", null)
    ),
    reportsBy("student_clerk_id", clerks),
    seatsRead.then((held) =>
      reportsBy("reservation_id", [
        ...new Set([...held.map((s) => s.id), ...whos.flatMap((w) => (w.seat ? [w.seat] : []))]),
      ])
    ),
  ]);
  const reports = [...new Map([...ofAccounts, ...ofSeats].map((r) => [r.id, r])).values()];
  return whos.map((who) => {
    const own = new Set(seats.filter((s) => s.clerk_user_id === who.clerk).map((s) => s.id));
    if (who.seat) own.add(who.seat);
    return [
      ...sittings.flatMap((s) =>
        s.student_id === who.clerk && typeof s.result?.total === "number" && s.completed_at
          ? [{ source: "placement" as const, id: s.id, score: s.result.total, at: s.completed_at }]
          : []
      ),
      ...reports.flatMap((r) => {
        const theirs =
          (!!who.clerk && r.student_clerk_id === who.clerk) ||
          (!!r.reservation_id && own.has(r.reservation_id));
        const score = r.corrected_at ? r.student_total : r.read_total;
        return theirs && score !== null && r.review_verdict !== "fake"
          ? [{ source: "report" as const, id: r.id, score, at: r.created_at }]
          : [];
      }),
    ].sort((a, b) => a.at.localeCompare(b.at));
  });
}

/** One student's (startChoicesForAll). */
export const startChoicesFor = async (who: Who): Promise<StartChoice[]> =>
  (await startChoicesForAll([who]))[0];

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
  const [choices, users, seats] = await Promise.all([
    startChoicesForAll(
      list.map((x) =>
        x.student_clerk_id ? { clerk: x.student_clerk_id } : { seat: x.reservation_id ?? "" }
      )
    ),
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
  return list.map((x, i) => {
    const u = users.find((v) => v.clerk_id === x.student_clerk_id);
    const seat = seats.find((v) => v.id === x.reservation_id);
    return {
      userId: u?.id ?? null,
      clerkId: x.student_clerk_id,
      seatId: x.student_clerk_id ? null : x.reservation_id,
      name: u ? fullName(u) : (seat?.student_first_name ?? "A student"),
      why: x.why,
      since: x.since,
      choices: choices[i],
    };
  });
}
