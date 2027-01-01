import "server-only";
import { readAllCounted } from "@/lib/db/read-all";
import { adb } from "./db";

/** A school's teachers and administrators. They have the role "tutor" too, and are not ours to give a class, a
 *  workshop or a private student. Throws when it cannot be read: a list with them in it would look right. */
export async function schoolStaff(): Promise<Set<string>> {
  const staff = await readAllCounted<{ user_id: string }>((from, to, count) =>
    adb()
      .from("school_members")
      .select("user_id", count)
      .order("school_id")
      .order("user_id")
      .range(from, to)
  );
  return new Set(staff.map((s) => s.user_id));
}
