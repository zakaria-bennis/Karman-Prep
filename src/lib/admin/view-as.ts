// The admin's "view as" notice: what it says, read from the two "view as" cookies. Read by the banner the
// signed-in areas draw on the server (components/admin/ViewAsBanner.tsx) and by GET /api/view-as, which
// the rest of the site asks once someone is signed in (ViewAsBannerLater.tsx). Not in the root layout: a
// cookie read there drew every page, the public ones too, afresh on each visit (launch checklist,
// "Server-side caching enabled for public pages", 2026-12-10).
import "server-only";
import { cookies } from "next/headers";
import { openSchoolRoles, schoolWord } from "@/lib/admin/portal/school-staff";
import { viewAsFor } from "@/lib/auth/real-admin";
import { createAdminClient } from "@/lib/supabase/server";
import { IMPERSONATE_COOKIE, IMPERSONATE_USER_COOKIE } from "@/lib/supabase/queries/admin";

export interface ViewAs {
  /** Their account's role, or what they are at their school ("School administrator"). */
  role: string;
  /** The person's name (or email) when the admin views the site as one person, not only a role. */
  userName: string | null;
}

/** The notice, or null: no cookies, or cookies set by anyone who is not really an admin. */
export async function readViewAs(): Promise<ViewAs | null> {
  const store = await cookies();
  // the cookies count only for a real admin (they can be set by hand)
  const { role, userId } = await viewAsFor({
    role: store.get(IMPERSONATE_COOKIE)?.value ?? null,
    userId: store.get(IMPERSONATE_USER_COOKIE)?.value ?? null,
  });
  if (!role) return null;

  let userName: string | null = null;
  let atSchool: string | undefined;
  if (userId) {
    const [{ data }, schools] = await Promise.all([
      createAdminClient()
        .from("users")
        .select("first_name, last_name, email")
        .eq("id", userId)
        .maybeSingle(),
      // unread, they are called what their account is
      openSchoolRoles([userId]).catch(() => new Map<string, string>()),
    ]);
    atSchool = schools.get(userId);
    if (data) {
      const full = [data.first_name, data.last_name].filter(Boolean).join(" ").trim();
      userName = full || (data.email as string | null) || null;
    }
  }
  return { role: atSchool ? schoolWord(atSchool) : role, userName };
}
