// ============================================================
// /dashboard/student/* — onboarding gate.
//
// If a signed-in student on a taught plan hasn't completed the
// post-payment questionnaire (users.onboarding_completed_at IS NULL),
// bounce them to /onboarding/questionnaire. Everyone else goes straight in. They land back here once
// the submit endpoint sets the flag.
//
// Parents and tutors return to their own portals before student
// onboarding or subscription checks run. Admin previews remain available.
// ============================================================

import type { Viewport } from "next";
import { redirect } from "next/navigation";
import { accountRow, signedInStudent } from "@/lib/student/account";
import { getPlan } from "@/lib/plans/resolve";
import { isTesterPlan } from "@/lib/plans/tester";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import ViewAsBanner from "@/components/admin/ViewAsBanner";
import { startsDark } from "@/lib/portal/prefs";
import { studentSettings } from "@/lib/portal/student-settings";
import { StudentModeScript } from "./_portal/StudentModeScript";
import { quizGuardOff } from "@/lib/integrity/guard-off";
import { QuizGuardOff } from "@/components/learn/quiz-shell/guard-off";
import { AskBarOn } from "@/components/learn/quiz-shell/explain/ask-state";
import { hasFullTutor, questionAskOn } from "@/lib/question-ask/model";
import { checkWorkOn } from "@/lib/quiz/check-work/switch";
import { voiceOn } from "@/lib/voice/settings";
import { RemixOn } from "@/components/learn/remix/remix-on";
import { remixOn } from "@/lib/remix/settings";

// The portal fills the whole screen of a phone, under the status bar and round the home line, so
// that its bottom bar can keep clear of them itself (env(safe-area-inset-bottom)).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/** What every quiz inside is told: the account's guard, and what the server has switched on. */
const quizzesTold = (guardOff: boolean, voice: boolean, page: React.ReactNode) => (
  <QuizGuardOff off={guardOff}>
    <AskBarOn on={questionAskOn(process.env)} voice={voice} work={checkWorkOn(process.env)}>
      <RemixOn on={remixOn(process.env)}>{page}</RemixOn>
    </AskBarOn>
  </QuizGuardOff>
);

/** Whether this student may talk to the tutor. Their plan is read only while talking is switched on. */
const mayTalk = async (clerkId: string): Promise<boolean> =>
  voiceOn(process.env) &&
  (await getPlan(clerkId).then(
    (p) => hasFullTutor(p.planId),
    () => false
  ));

const TAUGHT_PLANS = ["cohort", "private-10", "private-20"] as const;

export default async function StudentDashboardLayout({ children }: { children: React.ReactNode }) {
  // read once and shared with the page (src/lib/student/context.ts)
  const who = await signedInStudent();
  if (!who) redirect("/auth/sign-in");
  const { clerkId: userId, isImpersonating } = who;
  // the student's own light or dark, read beside the account and shared with the page: it goes on the
  // page before the loading frame paints, so the frame and the portal agree (StudentModeScript)
  const settings = studentSettings(userId);
  // an account the quiz lets off its screenshot guard (guard-off.ts), read beside the account
  const guardOff = quizGuardOff(userId);
  const voice = mayTalk(userId);
  const row = await accountRow(userId);
  const mode = async () => <StudentModeScript dark={startsDark(null, (await settings)?.prefs)} />;
  const user = row
    ? {
        role: row.role as string | null,
        onboarding_completed_at: (row.onboarding_completed_at ?? null) as string | null,
      }
    : null;

  // a brand-new account arriving straight from sign-up: make its record now
  if (!user && !isImpersonating) await ensureUserRow(userId);

  if (user?.role === "parent") redirect("/dashboard/parent");
  if (user?.role === "tutor" || user?.role === "affiliate_tutor") redirect("/tutor");

  // When impersonating, never bounce the admin to /onboarding — they
  // already have their own admin account and the target's onboarding
  // state shouldn't redirect THEM through onboarding.
  if (isImpersonating) {
    return (
      <>
        {await mode()}
        <ViewAsBanner />
        {quizzesTold(await guardOff, await voice, children)}
      </>
    );
  }

  // No row yet (first-time visitor before sync-user fires) — let
  // the page handle that case (it'll likely redirect to /onboarding).
  // Free and Pro students go straight in (founder, 2026-11-13). Only a student on a taught plan
  // (the cohort or private tutoring) is asked for the questionnaire first.
  if (user && user.onboarding_completed_at === null) {
    const plan = await getPlan(userId);
    // A plan picked with the testing switch has no payment behind it, so no questionnaire either
    // (it would place the tester in a real class or with a real tutor).
    if (!isTesterPlan(plan) && (TAUGHT_PLANS as readonly string[]).includes(plan.planId))
      redirect("/onboarding/questionnaire");
  }

  // the admin's "view as" notice: a real admin may also look with the role cookie alone
  return (
    <>
      {await mode()}
      <ViewAsBanner />
      {quizzesTold(await guardOff, await voice, children)}
    </>
  );
}
