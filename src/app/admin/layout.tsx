// ============================================================
// /admin: the founder's portal (rebuilt 2026-11-30 in the student portal's world). Admin only:
// the real role is checked here and again by every page and every server action on its own
// (src/lib/admin/portal/guard.ts, src/lib/auth/admin-guard.ts).
// ============================================================

import { redirect } from "next/navigation";
import { safeAuth } from "@/lib/auth/dev-auth";
import { createAdminClient } from "@/lib/supabase/server";
import { badgesOf, loadWaiting } from "@/lib/admin/portal/waiting";
import AdminPortal from "./_portal/AdminPortal";
import ViewAsBanner from "@/components/admin/ViewAsBanner";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await safeAuth();
  if (!userId) redirect("/auth/sign-in");

  const { data: me } = await createAdminClient()
    .from("users")
    .select("role, first_name, email")
    .eq("clerk_id", userId)
    .maybeSingle();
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
