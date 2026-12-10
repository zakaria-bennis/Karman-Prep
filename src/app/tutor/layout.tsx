// /tutor: Karman tutors, affiliate tutors and admins only. Everyone else goes to their own portal.
// The portal itself (./_portal) draws its own world and menu, so this layout adds nothing around it.
import { redirect } from "next/navigation";
import { safeAuth } from "@/lib/auth/dev-auth";
import { resolveEffectiveClerkId, resolveEffectiveRole } from "@/lib/supabase/queries/admin";
import ViewAsBanner from "@/components/admin/ViewAsBanner";

export default async function TutorLayout({ children }: { children: React.ReactNode }) {
  const { userId: realUserId } = await safeAuth();
  if (!realUserId) redirect("/auth/sign-in");
  const { clerkId } = await resolveEffectiveClerkId(realUserId);
  const role = await resolveEffectiveRole(clerkId);
  if (role !== "tutor" && role !== "affiliate_tutor" && role !== "admin") redirect("/portal");
  return (
    <>
      <ViewAsBanner />
      {children}
    </>
  );
}
