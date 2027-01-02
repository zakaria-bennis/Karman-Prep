// One class on its day: who was in it then, and who was marked. Members are those of the class's own time, not
// today's: whoever left since is still in it, and whoever joined after it is not. Whoever taught it may open it too,
// when the class has another tutor since or is closed: this day only, nothing else of the class, and its marks only until
// they are made.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { classesMissed } from "@/lib/guarantee/make-up";
import { isTheirs } from "@/lib/guarantee/seats";
import { leadsClass, type TutorCaller } from "./access";
import { attendanceOf } from "./attendance-of";
import { needed, neededOf } from "./paged";
import { firstNameOr, fullNameOr } from "./person-name";

const db = () => createAdminClient() as unknown as SupabaseClient;

export interface ClassDay {
  cohortId: string;
  end: string;
  /** Somebody said it was held, or took its attendance. */
  held: boolean;
  /** users.id of everyone who was in it. */
  there: string[];
  /** users.id already marked: true here, false missed. */
  marks: Record<string, boolean>;
  /** When they were marked, for a mark older than the seat they have now: it shows they sat there before it. */
  keep: Record<string, string>;
  /** The caller leads the class now: only then may they see more of it than this day. */
  leads: boolean;
}

/** The day, or why this tutor cannot open it, in words. Throws when it cannot be read. */
export async function classDay(caller: TutorCaller, sessionId: string): Promise<ClassDay | string> {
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
  const leads = !!s?.cohort_id && (await leadsClass(caller, s.cohort_id));
  const taught = caller.role === "tutor" && s?.tutor_id === caller.userId;
  if (!s?.cohort_id || !(leads || taught)) return "This class isn't one of yours.";
  if (s.status === "cancelled") return "This class was canceled.";
  const start = Date.parse(s.scheduled_start);
  if (start > Date.now()) return "Attendance opens when the class begins.";
  const cohortId = s.cohort_id;
  const [members, marked] = await Promise.all([
    needed<{ user_id: string; joined_at: string; left_at: string | null }>(() =>
      d.from("cohort_members").select("user_id, joined_at, left_at").eq("cohort_id", cohortId)
    ),
    attendanceOf([sessionId]),
  ]);
  // who joined after it began was not in it: a mark would count it for them (guarantee/seats.ts)
  const was = members.filter((m) =>
    isTheirs({ joinedAt: m.joined_at, leftAt: m.left_at }, s.scheduled_start)
  );
  const seat = new Map(members.map((m) => [m.user_id, Date.parse(m.joined_at)]));
  return {
    cohortId,
    end: s.scheduled_end,
    held: !!s.held_at || marked.length > 0,
    there: [...new Set([...was.map((m) => m.user_id), ...marked.map((m) => m.student_user_id)])],
    marks: Object.fromEntries(marked.map((m) => [m.student_user_id, m.present])),
    keep: Object.fromEntries(
      marked.flatMap((m) =>
        m.marked_at && Date.parse(m.marked_at) < (seat.get(m.student_user_id) ?? 0)
          ? [[m.student_user_id, m.marked_at]]
          : []
      )
    ),
    leads,
  };
}

export interface ClassDaySheet {
  members: { id: string; name: string; first: string; absent: number }[];
  marks: Record<string, boolean>;
  held: boolean;
}

/** The day as the attendance sheet shows it. */
export async function classDaySheet(day: ClassDay): Promise<ClassDaySheet> {
  const d = db();
  const [people, absent] = await Promise.all([
    neededOf<{ id: string; first_name: string | null; last_name: string | null }>(
      day.there,
      (some) => d.from("users").select("id, first_name, last_name").in("id", some)
    ),
    day.leads ? absences(day.cohortId) : new Map<string, number>(),
  ]);
  return {
    members: people
      .map((p) => ({
        id: p.id,
        name: fullNameOr(p, "Student"),
        first: firstNameOr(p, "Student"),
        absent: absent.get(p.id) ?? 0,
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    marks: day.marks,
    held: day.held,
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
