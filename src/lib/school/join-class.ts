/*
 * A student joins a school class with its code, and the seat gives them Pro
 * (plan-bridge.ts). Only student accounts take a seat, and an archived class, or one whose school's
 * time has ended, takes no one. The student is always the signed-in account, resolved by the caller
 * (settings-people-actions.ts). Server only. Answers in plain words for the page, never by redirecting.
 */
import "server-only";
import { later } from "@/lib/reserve/notify";
import { grantSchoolPractice, schoolTime } from "./plan-bridge";
import { syncSeatsQuietly } from "./seat-sync";
import { untypedAdmin } from "./db";

export type JoinClassResult = { ok: true; joined: string } | { ok: false; error: string };

const NOT_NOW = "We couldn't add you just now. Try again in a moment.";
const TIME_OVER =
  "This school's time with Karman has ended, so its classes can't take new students. Check with your teacher.";

/** `code` is already normalized and checked (classCodeSchema). */
export async function joinSchoolClass(
  student: { id: string; clerkId: string; role: string | null },
  code: string
): Promise<JoinClassResult> {
  if (student.role !== "student")
    return { ok: false, error: "Only student accounts can join a class." };
  const supabase = untypedAdmin();
  const { data: cls, error: unread } = await supabase
    .from("school_classes")
    .select("id, name, school_id, archived_at, school:schools!school_classes_school_id_fkey (name)")
    .eq("join_code", code)
    .maybeSingle();
  if (unread) {
    console.error("[school] the class could not be read:", unread.message);
    return { ok: false, error: NOT_NOW };
  }
  if (!cls || cls.archived_at)
    return { ok: false, error: "No class has that code. Check it with your teacher." };
  if ((await schoolTime(cls.school_id as string)).over) return { ok: false, error: TIME_OVER };
  // the seat is written under a share lock on the class, only while it is open
  // (seat_student_in_open_class), so a join and a close at the same moment cannot leave a seat in a
  // closed class
  const { data: seated, error } = await supabase.rpc("seat_student_in_open_class", {
    p_class_id: cls.id,
    p_student_id: student.id,
  });
  if (error) {
    console.error("[school] seat insert failed:", error.message);
    return { ok: false, error: NOT_NOW };
  }
  if (seated === "closed")
    return { ok: false, error: "No class has that code. Check it with your teacher." };
  // the yearly renewal follows the real number of seats (seat-sync.ts), once the student has their answer:
  // nothing they see depends on Stripe, and their next press would wait for it
  if (seated === "seated") await later(() => syncSeatsQuietly(cls.school_id as string));
  await grantSchoolPractice({ studentClerkId: student.clerkId, schoolId: cls.school_id as string });
  const school = (Array.isArray(cls.school) ? cls.school[0] : cls.school) as {
    name?: string;
  } | null;
  return { ok: true, joined: `${cls.name as string}${school?.name ? ` at ${school.name}` : ""}` };
}
