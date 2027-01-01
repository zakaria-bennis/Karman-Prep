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
