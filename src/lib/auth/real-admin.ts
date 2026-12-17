import "server-only";
import { safeAuth } from "@/lib/auth/dev-auth";
import { fetchUserRole } from "@/lib/supabase/queries/admin";

/** Whether the signed-in person is really an admin: their own role in users, not one they are
 *  viewing the site as. False when signed out or when the role cannot be read. */
export async function isRealAdmin(): Promise<boolean> {
  try {
    const { userId } = await safeAuth();
    return !!userId && (await fetchUserRole(userId)) === "admin";
  } catch {
    return false;
  }
}

/** The "view as" cookies, kept only for a real admin. They can be set by hand, so for anyone else
 *  they count for nothing: no banner, and no name read from someone's id (review finding P3). */
export async function viewAsFor(cookies: {
  role: string | null;
  userId: string | null;
}): Promise<{ role: string | null; userId: string | null }> {
  if (!cookies.role && !cookies.userId) return { role: null, userId: null };
  return (await isRealAdmin()) ? cookies : { role: null, userId: null };
}
