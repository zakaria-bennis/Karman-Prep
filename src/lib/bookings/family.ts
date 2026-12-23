import "server-only";
// Who a session is booked, moved or canceled for, and who is asking: a student for themselves, or a parent
// for a student connected to them (founder, 2026-11-16: "a Private student, or their parent, books and moves
// sessions"). A parent follows the same rules as the student, on the student's own plan and hours.
import type { SupabaseClient } from "@supabase/supabase-js";
import { getUserUuidByClerkId } from "@/lib/supabase/queries/bookings";

export interface BookingFor {
  /** The student the session is for. */
  studentUuid: string;
  clerkId: string;
  /** Whoever is signed in. */
  callerUuid: string;
  byParent: boolean;
}

/** Whether this parent is connected to this student. A read that failed throws: never a yes or a no. */
export async function isParentOf(
  db: SupabaseClient,
  parentUuid: string,
  studentUuid: string
): Promise<boolean> {
  const { data, error } = await db
    .from("parent_student_links")
    .select("student_user_id")
    .eq("parent_user_id", parentUuid)
    .eq("student_user_id", studentUuid)
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`parent link could not be read: ${error.message}`);
  return data !== null;
}

/** A student's Clerk id, which their plan and hours are kept under. */
export async function clerkIdOf(db: SupabaseClient, studentUuid: string): Promise<string | null> {
  const { data, error } = await db
    .from("users")
    .select("clerk_id")
    .eq("id", studentUuid)
    .maybeSingle();
  if (error) throw new Error(`student could not be read: ${error.message}`);
  return (data as { clerk_id: string } | null)?.clerk_id ?? null;
}

/** The student a request is for: the one signed in or, with `studentId`, a student connected to the parent
 *  signed in. Null for anyone else. */
export async function bookingFor(
  db: SupabaseClient,
  callerClerkId: string,
  studentId?: string | null
): Promise<BookingFor | null> {
  const callerUuid = await getUserUuidByClerkId(callerClerkId);
  if (!callerUuid) return null;
  if (!studentId || studentId === callerUuid)
    return { studentUuid: callerUuid, clerkId: callerClerkId, callerUuid, byParent: false };
  if (!(await isParentOf(db, callerUuid, studentId))) return null;
  const clerkId = await clerkIdOf(db, studentId);
  return clerkId ? { studentUuid: studentId, clerkId, callerUuid, byParent: true } : null;
}
