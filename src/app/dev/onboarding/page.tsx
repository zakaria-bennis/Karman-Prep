// ============================================================
// /dev/onboarding: the plan-finder as a visitor with no account sees it. On this Mac and in CI every page is
// signed in as a seeded account (src/lib/auth/dev-auth.ts), so /onboarding itself never shows the "student
// or parent" welcome or its account step there. Same screens, same frame; on the dev server a stand-in walks
// the account step (components/auth/use-account-flow.ts). ?as=parent answers for a student.
// tests/e2e/onboarding-fit.spec.ts measures every step here. Production builds return 404.
// ============================================================
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import SitePage from "@/components/site/SitePage";
import { everyPlanData } from "@/components/site/deal/pricing-data";
import { litFonts } from "@/components/site/home/fonts";
import { callWords } from "@/components/site/private/call-words";
import OnboardingClient from "@/app/onboarding/OnboardingClient";
import { centralDay } from "@/lib/dates/test-day";
import { upcomingSatDates } from "@/lib/dates/upcoming-sat-dates";
import { section } from "@/lib/marketing/site-copy";
import { PhoneKeys } from "@/components/auth/PhoneKeys";
import "@/app/(site)/site-styles";
import "@/app/onboarding/intake.css";
import "@/app/onboarding/class-wheel.css";
import "@/app/onboarding/account.css";
import "@/app/onboarding/phone.css";
import "@/app/onboarding/wide.css";

export const metadata: Metadata = {
  title: "Plan-finder, signed out (dev)",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function OnboardingDevPage({
  searchParams,
}: {
  searchParams: Promise<{ as?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { as } = await searchParams;
  const now = Date.now();
  return (
    <SitePage kind="lit" bare noTheme drive="steps" className={litFonts}>
      <PhoneKeys />
      <OnboardingClient
        satDates={upcomingSatDates([], now)}
        signedIn={false}
        who={as === "parent" || as === "student" ? as : null}
        call={{
          plans: everyPlanData(new Date(now)),
          owned: null,
          title: section(36).headline,
          w: callWords(),
          today: centralDay(now),
          me: null,
        }}
      />
    </SitePage>
  );
}
