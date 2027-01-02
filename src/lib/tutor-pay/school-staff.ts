import { readAll } from "@/lib/db/read-all";
import { untypedAdmin } from "@/lib/school/db";

/** Whether this person (users.id) is on a school's staff: their school pays them, and Karman doesn't. Throws when it
 *  can't be read, so no money moves on a guess. */
export async function onSchoolStaff(userId: string): Promise<boolean> {
  const { data, error } = await untypedAdmin()
    .from("school_members")
    .select("user_id")
    .eq("user_id", userId)
    .limit(1);
  if (error) throw new Error(`school_unread: ${error.message}`);
  return data.length > 0;
}

/** Everyone on a school's staff (users.id). Throws when it can't be read. */
export async function allSchoolStaff(): Promise<Set<string>> {
  const rows = await readAll<{ user_id: string }>((from, to) =>
    untypedAdmin()
      .from("school_members")
      .select("user_id")
      .order("school_id")
      .order("user_id")
      .range(from, to)
  );
  return new Set(rows.map((r) => r.user_id));
}
