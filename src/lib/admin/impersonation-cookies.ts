import "server-only";

// The "view as" cookies an admin uses to see the site as another person (read only: every write
// still uses the admin's real account). Shared by the admin console's View as buttons and the
// Page Studio, so both set them the same way, and both record every start and stop in
// admin_view_as_log. Callers check that the caller really is an admin.
import { cookies } from "next/headers";
import { untypedAdmin } from "@/lib/school/db";
import { STUDIO_VIEW_COOKIE } from "@/lib/admin/view-as-studio";
import { createAdminClient } from "@/lib/supabase/server";
import {
  IMPERSONATE_COOKIE,
  IMPERSONATE_USER_COOKIE,
  type AppRole,
} from "@/lib/supabase/queries/admin";

export type ViewAsRole = Exclude<AppRole, "admin">;

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 2, // 2 hours: long enough to review, short enough that you can't forget it
};

/** Writes who viewed whom (admin_view_as_log). Viewing as someone does not start unless it is
 *  recorded; stopping always goes ahead, and a failed record of it is only logged. */
export async function recordViewAs(
  adminClerkId: string,
  event: "start" | "stop",
  target: { userId?: string | null; role?: string | null }
): Promise<boolean> {
  try {
    const db = createAdminClient();
    const { data: admin } = await db
      .from("users")
      .select("id")
      .eq("clerk_id", adminClerkId)
      .maybeSingle();
    // admin_view_as_log is newer than the generated types, so it is written through the untyped client
    const { error } = await untypedAdmin()
      .from("admin_view_as_log")
      .insert({
        admin_user_id: (admin?.id as string | undefined) ?? null,
        target_user_id: target.userId ?? null,
        target_role: target.role ?? null,
        event,
      });
    if (error) console.error("[view-as] could not record", event, error.message);
    return !error;
  } catch (err) {
    console.error("[view-as] could not record", event, err);
    return false;
  }
}

/** View the site as `role`, as one account when `userId` (users.id) is given. From the Page Studio it is for the
 *  studio's own frame only (view-as-studio.ts). */
export async function setViewAs(
  role: ViewAsRole,
  userId: string | null,
  from?: "studio"
): Promise<void> {
  const store = await cookies();
  store.set(IMPERSONATE_COOKIE, role, COOKIE_OPTS);
  if (userId) store.set(IMPERSONATE_USER_COOKIE, userId, COOKIE_OPTS);
  else store.delete(IMPERSONATE_USER_COOKIE);
  if (from === "studio") store.set(STUDIO_VIEW_COOKIE, "1", COOKIE_OPTS);
  else store.delete(STUDIO_VIEW_COOKIE);
}

/** Back to the admin's own view. */
export async function clearViewAs(): Promise<void> {
  const store = await cookies();
  store.delete(IMPERSONATE_COOKIE);
  store.delete(IMPERSONATE_USER_COOKIE);
  store.delete(STUDIO_VIEW_COOKIE);
}

/** What the admin is viewing as right now (null when their own view). */
export async function readViewAs(): Promise<{ role: string; userId: string | null } | null> {
  const store = await cookies();
  const role = store.get(IMPERSONATE_COOKIE)?.value;
  if (!role) return null;
  return { role, userId: store.get(IMPERSONATE_USER_COOKIE)?.value ?? null };
}
