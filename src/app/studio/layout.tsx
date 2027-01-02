// /studio: the Page Studio, for the founder (admins) and the helpers he invites. Full screen, outside
// the admin shell, so the page being reviewed gets all the room. Who may see what is checked by each
// page (the studio itself, the invite page) and again by every action on its own.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeAuth } from "@/lib/auth/dev-auth";

export const metadata: Metadata = {
  title: "Page Studio",
  robots: { index: false, follow: false },
};

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await safeAuth();
  if (!userId) redirect("/auth/sign-in");
  return (
    <>
      {/* The studio shows who you're viewing as in its own bar. The cookie question is not asked here, as it is
          not on the portals (NO_CARD in ReplayConsentBanner.tsx): it lay under the studio, out of sight, and the
          keyboard went to it first. Unanswered, nothing is recorded. */}
      <style>{"[data-impersonation-banner],.kc{display:none!important}"}</style>
      {children}
    </>
  );
}
