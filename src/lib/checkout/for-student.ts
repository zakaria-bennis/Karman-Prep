import "server-only";
/*
 * A parent buying Private hours buys them for a connected student (founder, 2026-12-02: "Students
 * can buy private hours ... at any time ... They can also top up"). The hours land on THE STUDENT's
 * account, never the parent's. One connected student: theirs. Two or more: the parent picks
 * (`forStudent`, the student's users.id), also when only one of them can have hours: a parent of three once
 * bought twice for one child, and the hours went to another without a word (2027-01-01). None: the parent connects one first, or books the call.
 */
import type { UntypedAdmin } from "@/lib/school/db";

export type ForStudent =
  | { ok: true; clerkId: string; studentId: string }
  | { ok: false; error: string; redirect: string };

/** The parent's connected students, oldest link first: users.id and Clerk id. */
export async function connectedStudents(
  db: UntypedAdmin,
  parentUserId: string
): Promise<{ id: string; clerkId: string }[]> {
  const { data, error } = await db
    .from("parent_student_links")
    .select("created_at, student:users!parent_student_links_student_user_id_fkey (id, clerk_id)")
    .eq("parent_user_id", parentUserId)
    .order("created_at", { ascending: true });
  if (error) throw new Error("The connected students could not be read");
  type U = { id: string; clerk_id: string };
  return ((data ?? []) as { student: U | U[] | null }[]).flatMap((l) => {
    const s = Array.isArray(l.student) ? l.student[0] : l.student;
    return s?.clerk_id ? [{ id: s.id, clerkId: s.clerk_id }] : [];
  });
}

/** Whose account a parent's package goes on, or where the parent goes to pick or connect one. `students`: the
 *  ones who can have hours; `connected`: how many the parent has in all. */
export function pickStudent(
  students: readonly { id: string; clerkId: string }[],
  planId: string,
  asked: string | undefined,
  connected = students.length
): ForStudent {
  const choose = {
    ok: false as const,
    error: "Pick which student the hours are for.",
    redirect: `/dashboard/parent?page=account&buy=${planId}`,
  };
  if (!students.length)
    return {
      ok: false,
      error: "Connect your student first. The hours go on their account.",
      redirect: `/dashboard/parent?buy=${planId}`,
    };
  if (asked) {
    const s = students.find((x) => x.id === asked);
    return s ? { ok: true, clerkId: s.clerkId, studentId: s.id } : choose;
  }
  if (students.length === 1 && connected === 1)
    return { ok: true, clerkId: students[0].clerkId, studentId: students[0].id };
  return choose;
}
