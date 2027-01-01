import "server-only";
// The connected students of a parent account with the first name the parent typed on Reserve.
import { plainName } from "@/lib/marketing/lead-rules";
import { createAdminClient } from "@/lib/supabase/server";

/** A first name as it is compared: two ways of typing it are one. */
export const sameName = (name: string | null) =>
  plainName(name ?? "")
    .trim()
    .toLowerCase();

export interface Child {
  /** users.id */
  id: string;
  clerkId: string;
}

/** Every match: two students can share a name, and one student can have two accounts. Throws when they
 *  cannot be read. */
export async function childrenNamed(parentClerkId: string, firstName: string): Promise<Child[]> {
  const db = createAdminClient();
  const { data: me, error: meError } = await db
    .from("users")
    .select("id")
    .eq("clerk_id", parentClerkId)
    .maybeSingle();
  if (meError) throw new Error("The parent's account could not be read");
  if (!me) return [];
  const { data, error } = await db
    .from("parent_student_links")
    .select("student:users!parent_student_links_student_user_id_fkey (id, clerk_id, first_name)")
    .eq("parent_user_id", (me as { id: string }).id);
  if (error) throw new Error("The connected students could not be read");
  type U = { id: string; clerk_id: string | null; first_name: string | null };
  const want = sameName(firstName);
  return ((data ?? []) as { student: U | U[] | null }[])
    .map((l) => (Array.isArray(l.student) ? l.student[0] : l.student))
    .flatMap((s) =>
      s?.clerk_id && want && sameName(s.first_name) === want
        ? [{ id: s.id, clerkId: s.clerk_id }]
        : []
    );
}
