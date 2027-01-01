import "server-only";
/*
 * Who is sold nothing because someone else gives them Karman: one rule, for the student and their parent.
 * A school's class:
 *   the student   for as long as they sit there, also once the school's time is over (founder, 2026-12-30)
 *   their parent  while the school's time runs, then the usual offers come back (founder, 2026-12-31: "No,
 *                 nothing for sale")
 *   A closed school, or one that removed the student, hides nothing.
 * An outside tutor's code (founder, 2026-12-31: "I feel like it's kind of wrong to steal clients from our
 * affiliates"): the student and their parent, for as long as the code is what gives the student Pro. The offers come
 * back once the tutor's plan stops, or the student is off the code.
 *   One exception, for the student alone (founder, 2026-12-31: "Everyone, tutor's students too"): a locked workshop,
 *   tapped, names the plans that have workshops (locks.ts, workshopsWords).
 * What can't be read hides the offers. The public website still sells to anyone.
 */
import { getPlan } from "@/lib/plans";
import { proFromTutor, type ResolvedPlan } from "@/lib/plans/plan-data";
import { requestPlanSource } from "@/lib/plans/request-source";
import type { Giver } from "@/lib/portal/locks";
import { SEAT_COLUMNS, inOpenSchool, termsOf, type SeatRow } from "./homework";
import { timeRuns } from "./ending";
import { untypedAdmin } from "./db";

interface Given {
  /** The student's school seats that nobody has taken away. */
  seats: readonly SeatRow[];
  /** Their plan as it is now; null when it is not known. */
  plan: Pick<ResolvedPlan, "planId" | "sources"> | null;
}

/** Who gives this student Karman, so nothing is offered to `from`. Null: the usual offers. */
export function whoGives(
  { seats, plan }: Given,
  from: "student" | "parent",
  now: Date = new Date()
): Giver | null {
  const open = seats.filter(inOpenSchool);
  const school =
    from === "student"
      ? open.length > 0
      : termsOf(open).some((school) => timeRuns(school.free_until, now));
  return school ? "school" : proFromTutor(plan) ? "tutor" : null;
}

type Held = SeatRow & { student_user_id: string };
type Student = { id: string; clerk_id: string };

async function givenTo(students: readonly Student[]): Promise<Map<string, Given>> {
  if (!students.length) return new Map();
  const [{ data, error }, plans] = await Promise.all([
    untypedAdmin()
      .from("school_seats")
      .select(`student_user_id, ${SEAT_COLUMNS}`)
      .in(
        "student_user_id",
        students.map((s) => s.id)
      )
      .is("removed_at", null),
    Promise.all(students.map((s) => getPlan(s.clerk_id, requestPlanSource()))),
  ]);
  if (error) throw new Error(`school seats: ${error.message}`);
  const seats = (data ?? []) as unknown as Held[];
  return new Map(
    students.map((s, i) => [
      s.id,
      { seats: seats.filter((seat) => seat.student_user_id === s.id), plan: plans[i] },
    ])
  );
}

/** Of these students (users.id), the ones whose parent is offered nothing now, each with who gives them Karman.
 *  Throws when it can't be read. */
export async function hiddenFromParents(
  studentIds: readonly string[],
  now: Date = new Date()
): Promise<Map<string, Giver>> {
  if (!studentIds.length) return new Map();
  const { data, error } = await untypedAdmin()
    .from("users")
    .select("id, clerk_id")
    .in("id", studentIds);
  if (error) throw new Error(`students: ${error.message}`);
  const given = await givenTo((data ?? []) as Student[]);
  return new Map(
    studentIds.flatMap((id) => {
      const held = given.get(id);
      const giver = held ? whoGives(held, "parent", now) : null;
      return giver ? [[id, giver] as const] : [];
    })
  );
}

/** Who gives this student (their Clerk id) Karman, so they are offered nothing. */
export async function hiddenFromStudent(clerkId: string): Promise<Giver | null> {
  try {
    const { data, error } = await untypedAdmin()
      .from("users")
      .select("id, clerk_id")
      .eq("clerk_id", clerkId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    const student = data as Student;
    const held = (await givenTo([student])).get(student.id);
    return held ? whoGives(held, "student") : null;
  } catch (error) {
    console.error("[school] offers:", error instanceof Error ? error.message : error);
    return "school";
  }
}
