import "server-only";
import { readAllCounted } from "@/lib/db/read-all";
import { adb } from "./db";

/** A school's teachers and administrators, by users.id, each with their role there. They have the role "tutor" too, and are not ours to give a class, a
 *  workshop or a private student. Throws when it cannot be read: a list with them in it would look right. */
export async function schoolStaff(): Promise<Map<string, string>> {
  const staff = await readAllCounted<{ user_id: string; role: string }>((from, to, count) =>
    adb()
      .from("school_members")
      .select("user_id, role", count)
      .order("school_id")
      .order("user_id")
      .range(from, to)
  );
  return new Map(staff.map((s) => [s.user_id, s.role]));
}

/** Everyone at a school that is open, each with their role there: what they are called. A closed school has no teachers
 *  and no administrators, though schoolStaff() still keeps them off the lists of our own tutors. */
export async function openSchoolRoles(userIds?: readonly string[]): Promise<Map<string, string>> {
  type School = { closed_at: string | null };
  const staff = await readAllCounted<{
    user_id: string;
    role: string;
    school: School | School[] | null;
  }>((from, to, count) => {
    const all = adb()
      .from("school_members")
      .select("user_id, role, school:schools!school_members_school_id_fkey (closed_at)", count);
    return (userIds ? all.in("user_id", [...userIds]) : all)
      .order("created_at")
      .order("school_id")
      .order("user_id")
      .range(from, to);
  });
  const roles = new Map<string, string>();
  // the first open one is the one their portal opens (lib/school/access.ts)
  for (const s of staff)
    if (!roles.has(s.user_id) && [s.school].flat().some((x) => x && !x.closed_at))
      roles.set(s.user_id, s.role);
  return roles;
}

/** What someone is called for their role at a school. */
export const schoolWord = (role: string) => (role === "admin" ? "School administrator" : "Teacher");
