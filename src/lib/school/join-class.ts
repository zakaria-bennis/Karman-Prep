/*
 * A student joins a school class with its code, and the seat gives them Pro without the extras (GIVEN_PRO in
 * offer.ts) until the school's last day. Only student accounts take a seat, and an archived class, or one whose
 * school's time has ended, takes no one. The student is always the signed-in account, resolved by the caller
 * (settings-people-actions.ts). Server only. Answers in plain words for the page, never by redirecting.
 */
import "server-only";
import { SCHOOL_PLAN } from "@/lib/marketing/offer";
import { untypedAdmin } from "./db";

export type JoinClassResult =
  | { ok: true; joined: string }
  | { ok: false; error: string; /** Their first name is missing. */ nameless?: true };

const NOT_NOW = "We couldn't add you just now. Try again in a moment.";
/** Neither the class nor its school is named: whoever types the code may be a stranger to both. */
const CLOSED = "This class is closed. Check with your teacher.";
const TIME_OVER =
  "This school's Karman license has ended, and its classes are closed to new students. Contact your school's IT department.";

/** `code` is already normalized and checked (classCodeSchema). */
export async function joinSchoolClass(
  student: { id: string; role: string | null },
  code: string
): Promise<JoinClassResult> {
  if (student.role !== "student")
    return { ok: false, error: "Only a student account can join a class." };
  const supabase = untypedAdmin();
  const { data: cls, error: unread } = await supabase
    .from("school_classes")
    .select("id, name, archived_at, school:schools!school_classes_school_id_fkey (name)")
    .eq("join_code", code)
    .maybeSingle();
  if (unread) {
    console.error("[school] the class could not be read:", unread.message);
    return { ok: false, error: NOT_NOW };
  }
  if (!cls) return { ok: false, error: "No class has that code. Check it with your teacher." };
  if (cls.archived_at) return { ok: false, error: CLOSED };
  // read before it is written: a code typed again says so, and is not a second welcome. Not read, they are welcomed
  const { data: had } = await supabase
    .from("school_seats")
    .select("id")
    .eq("class_id", cls.id)
    .eq("student_user_id", student.id)
    .is("removed_at", null)
    .limit(1);
  // the seat and its Pro are written in one step, under a lock on the school and the class, so a join and a close
  // at the same moment leave no seat in a closed class and no Pro in a closed school (join_school_class)
  const { data: seated, error } = await supabase.rpc("join_school_class", {
    p_class_id: cls.id,
    p_student_id: student.id,
    p_plan_id: SCHOOL_PLAN.studentPlan,
  });
  if (error) {
    console.error("[school] seat insert failed:", error.message);
    return { ok: false, error: NOT_NOW };
  }
  if (seated === "closed") return { ok: false, error: CLOSED };
  if (seated !== "seated") return { ok: false, error: TIME_OVER };
  const school = (Array.isArray(cls.school) ? cls.school[0] : cls.school) as {
    name?: string;
  } | null;
  const joined = `${cls.name as string}${school?.name ? ` at ${school.name}` : ""}`;
  return had?.length ? { ok: false, error: `You're already in ${joined}.` } : { ok: true, joined };
}
