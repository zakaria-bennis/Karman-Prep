// ============================================================
// /onboarding/questionnaire — post-payment intake.
//
// Multi-step form: SAT schedule → Background → Availability
// (Private/Elite only) → Family → How-did-you-hear → submit.
// On submit: places into a cohort (group/small_group) or assigns
// a tutor (private/elite) and marks onboarding_completed_at so
// the dashboard layout stops redirecting here.
// ============================================================

import type { Metadata } from "next";
import { currentUser } from "@clerk/nextjs/server";
import { safeAuth } from "@/lib/auth/dev-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { KarmanLogo } from "@/components/shared/KarmanLogo";
import AuthBackdrop from "@/components/shared/AuthBackdrop";
import { createAdminClient } from "@/lib/supabase/server";
import { getActiveSubscription } from "@/lib/supabase/queries/bookings";
import { testDateChoices } from "@/lib/onboarding/sat-date-check";
import QuestionnaireClient, { type SatDateOption } from "./QuestionnaireClient";

export const metadata: Metadata = { title: "Tell us about your prep" };
export const dynamic = "force-dynamic";

export default async function OnboardingQuestionnairePage() {
  const { userId } = await safeAuth();
  if (!userId) redirect("/auth/sign-in?redirect_url=/onboarding/questionnaire");

  const sub = await getActiveSubscription(userId);
  if (!sub) {
    redirect("/billing?required=1");
  }

  const supa = createAdminClient();
  const { data: existing } = await supa
    .from("users")
    .select("onboarding_completed_at, first_name")
    .eq("clerk_id", userId)
    .maybeSingle();
  if (existing?.onboarding_completed_at) {
    // Already onboarded — bounce them to the dashboard.
    redirect("/dashboard/student");
  }

  // What the page offers comes from the same reading the server's check uses
  // (src/lib/onboarding/sat-date-check.ts), so it never offers a date the submit would refuse: the
  // SAT dates after today in Central, and the PSAT field's first and last day.
  const choices = await testDateChoices();
  const satDates: SatDateOption[] = choices.satDates
    .slice(0, 10)
    .map((iso) => ({ iso, label: formatSatDate(iso) }));

  const clerkUser = await currentUser();
  const firstName = clerkUser?.firstName ?? existing?.first_name ?? "there";

  return (
    <div className="relative flex min-h-screen flex-col items-center overflow-hidden px-4 py-10">
      <AuthBackdrop />
      <Link href="/" className="relative z-10 mb-8" aria-label="Karman home">
        <KarmanLogo tone="app" className="h-16" />
      </Link>

      <QuestionnaireClient
        firstName={firstName}
        tier={sub.tier as "small_group" | "private" | "elite"}
        satDates={satDates}
        firstDay={choices.firstDay}
        lastDay={choices.lastDay}
      />
    </div>
  );
}

function formatSatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
