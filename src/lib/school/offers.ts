import "server-only";
/*
 * Who is sold nothing because a student sits in a school's class: one rule, for the student and their parent.
 *   the student   for as long as they sit there, also once the school's time is over (founder, 2026-12-30)
 *   their parent  while the school's time runs, then the usual offers come back (founder, 2026-12-31: "No,
 *                 nothing for sale")
 * A closed school, or one that removed the student, hides nothing. Seats that can't be read hide the offers.
 */
import { SEAT_COLUMNS, inOpenSchool, termsOf, type SeatRow } from "./homework";
import { timeRuns } from "./ending";
import { untypedAdmin } from "./db";

/** `seats`: the student's seats that nobody has taken away. */
export function hidesOffers(
  seats: readonly SeatRow[],
  from: "student" | "parent",
  now: Date = new Date()
): boolean {
  const open = seats.filter(inOpenSchool);
  return from === "student"
    ? open.length > 0
    : termsOf(open).some((school) => timeRuns(school.free_until, now));
}

type Held = SeatRow & { student_user_id: string };

async function seatsBy(studentIds: readonly string[]): Promise<Held[]> {
  if (!studentIds.length) return [];
  const { data, error } = await untypedAdmin()
    .from("school_seats")
    .select(`student_user_id, ${SEAT_COLUMNS}`)
    .in("student_user_id", studentIds)
    .is("removed_at", null);
  if (error) throw new Error(`school seats: ${error.message}`);
  return (data ?? []) as unknown as Held[];
}

/** Of these students (users.id), the ones whose parent is offered nothing now. Throws when it can't be read. */
export async function hiddenFromParents(
  studentIds: readonly string[],
  now: Date = new Date()
): Promise<Set<string>> {
  const seats = await seatsBy(studentIds);
  return new Set(
    studentIds.filter((id) =>
      hidesOffers(
        seats.filter((s) => s.student_user_id === id),
        "parent",
        now
      )
    )
  );
}

/** Whether this student (their Clerk id) is offered nothing. */
export async function hiddenFromStudent(clerkId: string): Promise<boolean> {
  try {
    const { data, error } = await untypedAdmin()
      .from("users")
      .select("id")
      .eq("clerk_id", clerkId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return !!data && hidesOffers(await seatsBy([data.id as string]), "student");
  } catch (error) {
    console.error("[school] offers:", error instanceof Error ? error.message : error);
    return true;
  }
}
