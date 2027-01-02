// ============================================================
// /dev/registration: a dev-only page showing the registration flight a family sees right after paying
// (RegistrationFlight), with a made-up student and no saved seat, so its look and its steps can be checked
// on phone and desktop without a payment. Its questions cannot save here, nor can its upload.
// ?as=student shows the student's own version; ?last=1 opens on the last step (?score=1 there: the
// score report; without it: the placement exam, due for the first cohort). ?deposit=1: a seat
// held with the deposit, which opens later. Production builds return 404
// (NODE_ENV is fixed at build time).
// ============================================================

import { notFound } from "next/navigation";
import type { Metadata } from "next";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import RegistrationFlight from "@/components/site/reserve/RegistrationFlight";
import "@/app/(site)/site-styles";
import "@/app/onboarding/intake.css";
import "@/app/onboarding/seat-entry.css";
import "@/app/onboarding/wide.css";
import { placementDue } from "@/lib/exams/placement-due";
import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { opensOn } from "@/lib/plans/cohort-opening";
import { opensWhen } from "@/lib/plans/opening-words";

export const metadata: Metadata = {
  title: "Registration flight (dev)",
  robots: { index: false, follow: false },
};

export default async function RegistrationDevPage({
  searchParams,
}: {
  searchParams: Promise<{ as?: string; last?: string; score?: string; deposit?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await searchParams;
  return (
    <SitePage kind="lit" bare drive="steps" className={litFonts}>
      <RegistrationFlight
        token="00000000-0000-4000-8000-000000000000"
        parentToken="00000000-0000-4000-8000-000000000001"
        name="Amira"
        filledBy={q.as === "student" ? "student" : "parent"}
        registered={q.last === "1"}
        known={{ score: q.score === "1" ? "1180" : "", goal: "1400" }}
        due={placementDue(MARCH_PROGRAM.startDate, new Date().toISOString().slice(0, 10)).due}
        opens={
          q.deposit === "1"
            ? opensWhen({ at: opensOn(NEXT_PROGRAMS[0].startDate)?.toISOString() ?? null })
            : null
        }
      />
    </SitePage>
  );
}
