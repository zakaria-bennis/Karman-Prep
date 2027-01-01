// /studio: the Page Studio, for the founder (admins) and the helpers he invites. Full screen, outside
// the admin shell, so the page being reviewed gets all the room. Who may see what is checked by each
// page (the studio itself, the invite page) and again by every action on its own.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EarlyFaces } from "@/components/shared/EarlyFaces";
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
      <EarlyFaces faces={["hanken", "youngSerif"]} />
      {/* The studio shows who you're viewing as in its own bar. */}
      <style>{"[data-impersonation-banner]{display:none!important}"}</style>
      {children}
    </>
  );
}
