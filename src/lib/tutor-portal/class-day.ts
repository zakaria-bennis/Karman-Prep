// One class on its day: who was in it then, and what Zoom recorded of them. Members are those of the class's own time, not
// today's: whoever left since is still in it, and whoever joined after it is not. Only the class's tutor now may open it.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { roomStates } from "@/lib/attendance/room-read";
import type { Came } from "@/lib/attendance/rules";
import { createAdminClient } from "@/lib/supabase/server";
import { classesMissed } from "@/lib/guarantee/make-up";
import { isTheirs } from "@/lib/guarantee/seats";
import { leadsClass, type TutorCaller } from "./access";
import { attendanceOf } from "./attendance-of";
import { needed, neededOf } from "./paged";
import { fullNameOr } from "./person-name";
import { standOf, waits, type Stand } from "./stand";

const db = () => createAdminClient() as unknown as SupabaseClient;

export interface ClassDaySheet {
  /** Null while it is not over: nobody is found missing before. */
  stand: Stand | null;
  /** Zoom's last word of it can still come: whoever isn't marked may yet be. */
  waits: boolean;
  /** When its tutor was in the room, when that is the reader. */
  tutor: Came | null;
  members: {
    id: string;
    name: string;
    /** There, missed it, or not known. */
    here: boolean | null;
    /** An admin is checking whether they came. */
    asking: boolean;
    came: Came | null;
    /** How many of the class's days they missed. */
    absent: number;
  }[];
}

/** The day, or why this tutor cannot open it, in words. Throws when it cannot be read. */
export async function classDay(
  caller: TutorCaller,
  sessionId: string,
  now = Date.now()
): Promise<ClassDaySheet | string> {
  const d = db();
  const [s] = await needed<{
    cohort_id: string | null;
    tutor_id: string | null;
    scheduled_start: string;
    scheduled_end: string;
    status: string;
    held_at: string | null;
  }>(() =>
    d
      .from("sessions")
      .select("cohort_id, tutor_id, scheduled_start, scheduled_end, status, held_at")
      .eq("id", sessionId)
      .limit(1)
  );
  if (!s?.cohort_id || !(await leadsClass(caller, s.cohort_id)))
    return "This class isn't one of yours.";
  if (s.status === "cancelled") return "This class was canceled.";
  const cohortId = s.cohort_id;
  const over = Date.parse(s.scheduled_end) <= now;
  const [members, marked, states] = await Promise.all([
    needed<{ user_id: string; joined_at: string; left_at: string | null }>(() =>
      d.from("cohort_members").select("user_id, joined_at, left_at").eq("cohort_id", cohortId)
    ),
    attendanceOf([sessionId]),
    roomStates(
      d,
      over
        ? [
            {
              id: sessionId,
              kind: "class",
              tutorId: s.tutor_id,
              start: s.scheduled_start,
              end: s.scheduled_end,
            },
          ]
        : []
    ),
  ]);
  const state = states.get(sessionId);
  // who joined after it began was not in it (guarantee/seats.ts)
  const was = members.filter((m) =>
    isTheirs({ joinedAt: m.joined_at, leftAt: m.left_at }, s.scheduled_start)
  );
  const there = [
    ...new Set([...was.map((m) => m.user_id), ...marked.map((m) => m.student_user_id)]),
  ];
  const [people, absent] = await Promise.all([
    neededOf<{ id: string; first_name: string | null; last_name: string | null }>(there, (some) =>
      d.from("users").select("id, first_name, last_name").in("id", some)
    ),
    absences(cohortId),
  ]);
  const marks = new Map(marked.map((m) => [m.student_user_id, m.present]));
  return {
    stand: standOf({ end: s.scheduled_end, held: !!s.held_at || marked.length > 0 }, state, now),
    waits: waits(s.scheduled_end, now),
    tutor: s.tutor_id === caller.userId ? (state?.tutor ?? null) : null,
    members: people
      .map((p) => ({
        id: p.id,
        name: fullNameOr(p, "Student"),
        here: marks.get(p.id) ?? null,
        asking: state?.asking.includes(p.id) ?? false,
        came: state?.students[p.id] ?? null,
        absent: absent.get(p.id) ?? 0,
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/** How many of this class's days each student missed; one made up at a workshop no longer counts. */
async function absences(cohortId: string): Promise<Map<string, number>> {
  const days = await needed<{ id: string; scheduled_start: string }>(() =>
    db()
      .from("sessions")
      .select("id, scheduled_start")
      .eq("cohort_id", cohortId)
      .neq("status", "cancelled")
  );
  const marks = await attendanceOf(days.map((x) => x.id));
  return classesMissed(db(), marks, new Map(days.map((x) => [x.id, x.scheduled_start])));
}

type Past = {
  id: string;
  cohort_id: string;
  tutor_id: string;
  scheduled_start: string;
  scheduled_end: string;
  duration_minutes: number | null;
  status: string;
  held_at: string | null;
};

/** The days this tutor taught of classes they no longer lead, for Pay, and their marks. None when they cannot be read:
 *  the rest of the portal does not wait on them. */
export async function pastDays(
  tutorId: string,
  leads: readonly string[],
  since: string,
  nowMs: number
) {
  try {
    const all = await needed<Past & { cohort: { id: string; name: string; tier: string } | null }>(
      () =>
        db()
          .from("sessions")
          .select(
            "id, cohort_id, tutor_id, scheduled_start, scheduled_end, duration_minutes, status, held_at, cohort:cohorts (id, name, tier)"
          )
          .eq("tutor_id", tutorId)
          .not("cohort_id", "is", null)
          .gte("scheduled_start", since)
          .lte("scheduled_start", new Date(nowMs).toISOString())
          .order("scheduled_start", { ascending: false })
          .limit(500)
    );
    const days = all.filter((s) => !leads.includes(s.cohort_id));
    return {
      days,
      classes: days.flatMap((s) => (s.cohort ? [s.cohort] : [])),
      marks: await attendanceOf(days.map((s) => s.id)),
    };
  } catch (e) {
    console.error("[tutor portal] the classes taught before could not be read:", e);
    return { days: [], classes: [], marks: [] };
  }
}
