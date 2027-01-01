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

/** What someone is called for their role at a school. */
export const schoolWord = (role: string) => (role === "admin" ? "School administrator" : "Teacher");
