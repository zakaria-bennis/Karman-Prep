// Get started, at the snowy cabin (CabinStage.tsx). Clerk still makes the account.
// Every new account starts on the Free plan; paid plans are picked later in Billing.
import type { Metadata } from "next";
import CabinStage from "@/components/auth/CabinStage";
import { cabinFont } from "@/components/auth/cabin-font";
import { greetingsFor } from "@/components/auth/greetings";
import SitePage from "@/components/site/SitePage";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { devBypassClerkId, safeAuth } from "@/lib/auth/dev-auth";
import { safeNext } from "@/lib/auth/portal-home";
import { NEW_TEST_STUDENT, switchHref } from "@/lib/auth/test-accounts";
import { redirect } from "next/navigation";
import { litFonts } from "@/components/site/home/fonts";

export const metadata: Metadata = {
  ...pageMeta(
    ROUTES.signUp,
    "Karman Prep: Create your account",
    "Make a free Karman account: practice questions, a full-length practice test, and a study plan built from what you got wrong."
  ),
  robots: { index: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ redirect_url?: string }>;
}) {
  const { redirect_url } = await searchParams;
  // On the local test copy there is no account to make: "Get started" becomes the new test student
  // and goes on as a new account would (Settings, Test accounts, switches to anyone else).
  if (devBypassClerkId())
    redirect(
      redirect_url
        ? safeNext(redirect_url)
        : `${switchHref(NEW_TEST_STUDENT)}&to=${encodeURIComponent("/onboarding?fresh=1")}`
    );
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
        mode="sign-up"
        greetings={greetingsFor("sign-up", redirect_url)}
        next={redirect_url}
      />
    </SitePage>
  );
}
