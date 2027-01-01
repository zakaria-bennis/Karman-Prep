// ============================================================
// /admin: the founder's portal (rebuilt 2026-11-30 in the student portal's world). Admin only:
// the real role is checked here and again by every page and every server action on its own
// (src/lib/admin/portal/guard.ts, src/lib/auth/admin-guard.ts).
// ============================================================

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { readAccount } from "@/lib/auth/account-read";
import { safeAuth } from "@/lib/auth/dev-auth";
import { createAdminClient } from "@/lib/supabase/server";
import { badgesOf, loadWaiting } from "@/lib/admin/portal/waiting";
import AdminPortal from "./_portal/AdminPortal";
import ViewAsBanner from "@/components/admin/ViewAsBanner";

/** Each page gives its own name alone. Absolute, or the site's own template would add "| Karman" after it. */
export const metadata: Metadata = {
  title: { absolute: "Karman admin", template: "%s | Karman admin" },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await safeAuth();
  if (!userId) redirect("/auth/sign-in");

  // a read that fails shows the error screen with Try again; it never says "not an admin"
  const me = await readAccount<{ role: string; first_name: string | null; email: string | null }>(
    () =>
      createAdminClient()
        .from("users")
        .select("role, first_name, email")
        .eq("clerk_id", userId)
        .maybeSingle()
  );
  if (me?.role !== "admin") redirect("/dashboard/student");

  const badges = badgesOf(await loadWaiting());
  // the "view as" notice outside the portal's frame, so it is fixed to the screen, not to the frame
  return (
    <>
      <ViewAsBanner />
      <AdminPortal name={me.first_name ?? null} email={me.email ?? null} badges={badges}>
        {children}
      </AdminPortal>
    </>
  );
}
