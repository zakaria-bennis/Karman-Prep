import "server-only";
import { safeAuth } from "@/lib/auth/dev-auth";
import { fetchUserRole } from "@/lib/supabase/queries/admin";

/** The signed-in student's Clerk id; an admin may play too. Anyone else is refused. */
export async function studentId(): Promise<string> {
  const { userId } = await safeAuth();
  if (!userId || !["student", "admin"].includes((await fetchUserRole(userId)) ?? ""))
    throw new Error("Student access required");
  return userId;
}
