// Sign in, at the snowy cabin (CabinStage.tsx). Clerk still does the signing in.
import type { Metadata } from "next";
import CabinStage from "@/components/auth/CabinStage";
import { cabinFont } from "@/components/auth/cabin-font";
import { greetingsFor } from "@/components/auth/greetings";
import SitePage from "@/components/site/SitePage";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { devBypassClerkId, safeAuth } from "@/lib/auth/dev-auth";
import { safeNext } from "@/lib/auth/portal-home";
import { redirect } from "next/navigation";
import { litFonts } from "@/components/site/home/fonts";

export const metadata: Metadata = {
  ...pageMeta(
    ROUTES.signIn,
    "Karman Prep: Sign in",
    "Sign in to your Karman portal: your study plan, practice, full-length exams and progress."
  ),
  robots: { index: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ redirect_url?: string }>;
}) {
  const { redirect_url } = await searchParams;
  // The local test copy is always signed in as a test account (Settings, Test accounts, changes which):
  // straight on to where they were going, or their portal.
  if (devBypassClerkId()) redirect(safeNext(redirect_url));
  // Someone already signed in has no business here: on to where they were going, or their portal.
  // (Not on the dev server's stand-in account, which is always "signed in".)
  if (!devBypassClerkId() && (await safeAuth()).userId) redirect(safeNext(redirect_url));
  return (
    <SitePage
      kind="lit"
      valley={false}
      noTheme
      className={`${litFonts} ${cabinFont.variable} cb-page`}
    >
      <CabinStage
        mode="sign-in"
        greetings={greetingsFor("sign-in", redirect_url)}
        next={redirect_url}
      />
    </SitePage>
  );
}
