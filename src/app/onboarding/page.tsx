// ============================================================
// Onboarding page: the guided intake. It can be taken before an account exists.
// The landscape is drawn at once; the intake itself waits for what the server reads (the SAT dates from
// the sat_dates table, who is signed in), and until then the welcome's own places stand empty
// (IntakeWaiting), so nothing moves when it arrives (launch checklist, "Skeleton loaders on every
// loading state", 2026-12-10). The same Suspense covers the intake's useSearchParams.
// ============================================================

import type { Metadata } from "next";
import { resolveEffectiveClerkId, resolveEffectiveRole } from "@/lib/supabase/queries/admin";
import { upcomingSatDates } from "@/lib/dates/upcoming-sat-dates";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { openInvitePath } from "@/lib/parent/invite-open";
import { INVITE_COOKIE } from "@/lib/parent/invite-resume";
import { centralDay } from "@/lib/dates/test-day";
import { safeAuth } from "@/lib/auth/dev-auth";
import { createAdminClient } from "@/lib/supabase/server";
import { OtherWays } from "@/components/auth/OtherWays";
import SitePage from "@/components/site/SitePage";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { litFonts } from "@/components/site/home/fonts";
import OnboardingClient from "./OnboardingClient";
import { IntakeWaiting } from "./IntakeWaiting";
import { callWords } from "@/components/site/private/call-words";
import { section } from "@/lib/marketing/site-copy";
import { reserveProfile } from "@/lib/reserve/buyer";
import { everyPlanData } from "@/components/site/deal/pricing-data";
import { openPrograms } from "@/lib/reserve/programs";
import { getPlan } from "@/lib/plans";
import { linkBack } from "@/lib/onboarding/link-back";
import { parentUnused } from "@/lib/parent/back-to-student";

export const metadata: Metadata = {
  ...pageMeta(
    ROUTES.start,
    "Karman Prep: Get your study plan",
    "Answer a few questions, take a free level check, and see your estimated SAT score and your study plan."
  ),
  robots: { index: false },
};

export const dynamic = "force-dynamic";

type Asked = { as?: string; saved?: string; link?: string };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<Asked> }) {
  const account = await safeAuth()
    .then((a) => a.userId ?? null)
    .catch(() => null);
  const signedIn = account !== null;
  // A new account lands here after sign-up. If this browser opened a parent's invite first and the
  // way back was lost, /portal returns the student to it and forgets it (src/lib/parent/invite-resume.ts).
  // Asked before anything is drawn, so it is a real redirect.
  if (signedIn && (await openInvitePath((await cookies()).get(INVITE_COOKIE)?.value)))
    redirect("/portal");
  // In the home page's world, with nothing to wander off to: the landscape is flown by the steps. It is
  // the portals' endless world, so the exam it leads to carries on in the same landscape.
  return (
    <SitePage kind="lit" bare noTheme drive="steps" className={litFonts}>
      <Suspense fallback={<IntakeWaiting />}>
        <Intake searchParams={searchParams} signedIn={signedIn} mine={account} />
      </Suspense>
    </SitePage>
  );
}

/** The intake, once the server has read the SAT dates and who this is. */
async function Intake({
  searchParams,
  signedIn,
  mine,
}: {
  searchParams: Promise<Asked>;
  signedIn: boolean;
  /** The account that is signed in. */
  mine: string | null;
}) {
  const { as, saved, link } = await searchParams;
  const now = Date.now();
  const today = centralDay(now);
  const { data } = await createAdminClient()
    .from("sat_dates")
    .select("test_date")
    .gte("test_date", today)
    .order("test_date", { ascending: true })
    .limit(10);
  // College Board's own list fills any gap in the table (September 2027 was missing from it)
  const satDates = upcomingSatDates(
    ((data ?? []) as { test_date: string }[]).map((r) => r.test_date),
    now
  );
  // Who this is, when it is already known, so "student or parent" is not asked: a parent account, or a
  // link that says so (/onboarding?as=student from a class code, a tutor's code or a parent's invite;
  // ?as=parent from a page written for parents).
  const me = signedIn
    ? await safeAuth()
        .then(async (a) => {
          if (!a.userId) return null;
          const { clerkId } = await resolveEffectiveClerkId(a.userId);
          const [role, { data: answers }, plan, unused] = await Promise.all([
            resolveEffectiveRole(clerkId),
            createAdminClient()
              .from("users")
              .select("goal_sat_score, sat_test_date")
              .eq("clerk_id", clerkId)
              .maybeSingle(),
            getPlan(clerkId).catch(() => null),
            parentUnused(clerkId).catch(() => false),
          ]);
          // a student account that has answered these questions before already said who it is
          return {
            role,
            answered: Boolean(answers?.goal_sat_score || answers?.sat_test_date),
            plan: plan?.planId ?? null,
            unused,
          };
        })
        .catch(() => null)
    : null;
  const who =
    me?.role === "parent"
      ? // one that has done nothing as a parent yet may be a student who tapped the wrong card: asked again
        me.unused
        ? null
        : "parent"
      : me?.role === "student" && me.answered
        ? "student"
        : as === "parent" || as === "student"
          ? as
          : null;
  // "Or book a free call first" opens the free-call form over this page (as on /call): a signed-in
  // visitor is not asked their name and email again
  const account = signedIn ? await reserveProfile({ record: false }).catch(() => null) : null;
  const call = {
    // "See every plan": the Pricing page's plans, and the one a student account already has
    plans: everyPlanData(new Date(now)),
    cohortSat: openPrograms(new Date(now))[0]?.satDate,
    owned: me?.role === "student" ? me.plan : null,
    title: section(36).headline,
    w: callWords(),
    today,
    me: account
      ? {
          first: account.firstName,
          last: account.fullName.slice(account.firstName.length).trim(),
          email: account.email,
        }
      : null,
  };
  return (
    <OnboardingClient
      satDates={satDates}
      signedIn={signedIn}
      me={mine}
      // back from the flow's own account step (ACCOUNT_SAVED): it says so while it goes on
      saved={saved === "1"}
      who={who}
      link={signedIn ? linkBack(link) : null}
      parentAccount={me?.unused}
      call={call}
      others={<OtherWays className="ob-fix ob-others" link="ob-quiet" />}
    />
  );
}
