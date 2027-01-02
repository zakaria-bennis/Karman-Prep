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
import { requestPlanSource } from "@/lib/plans/request-source";
import { taughtRows } from "@/lib/student/homework";
import { isTesterPlan } from "@/lib/plans/tester";
import { isErased } from "@/lib/account/erased";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import ViewAsBanner from "@/components/admin/ViewAsBanner";
import { startsDark } from "@/lib/portal/prefs";
import { studentSettings } from "@/lib/portal/student-settings";
import { QuizTold, type Told } from "./_portal/QuizTold";
import { StudentModeScript } from "./_portal/StudentModeScript";
import { quizGuardOff } from "@/lib/integrity/guard-off";
import { partsFor } from "@/lib/ai/switches";
import { verdictsFor } from "@/lib/question-ask/doubts";
import { hasFullTutor } from "@/lib/question-ask/model";

// The portal fills the whole screen of a phone, under the status bar and round the home line, so
// that its bottom bar can keep clear of them itself (env(safe-area-inset-bottom)).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/** What the quizzes inside are told (QuizTold.tsx): whether the account is let off the screenshot guard
 *  (guard-off.ts), and the AI parts this student has (/admin/ai). Their plan is read only while talking is
 *  on, and what was decided about an answer they doubted only while the tutor is. */
async function toldTo(clerkId: string): Promise<Told> {
  const [guardOff, has] = await Promise.all([quizGuardOff(clerkId), partsFor(clerkId)]);
  const tutor = has.has("tutor");
  const [voice, verdicts] = await Promise.all([
    has.has("voice") &&
      getPlan(clerkId, requestPlanSource()).then(
        (p) => hasFullTutor(p.planId),
        () => false
      ),
    tutor ? verdictsFor(clerkId) : [],
  ]);
  return { guardOff, tutor, voice, work: has.has("work"), remix: has.has("remix"), verdicts };
}

const TAUGHT_PLANS = ["cohort", "private-10", "private-20"] as const;

export default async function StudentDashboardLayout({ children }: { children: React.ReactNode }) {
  // read once and shared with the page (src/lib/student/context.ts)
  const who = await signedInStudent();
  if (!who) redirect("/auth/sign-in");
  const { clerkId: userId, isImpersonating } = who;
  // the student's own light or dark, read with the account and shared with the page: it goes on the
  // page before the loading frame paints, so the frame and the portal agree (StudentModeScript)
  const settings = studentSettings(userId);
  // the page asks for these next: started now, they are in or nearly so when it does
  getPlan(userId, requestPlanSource()).catch(() => undefined);
  taughtRows(userId).catch(() => undefined);
  // never waited for here: the loading frame, and the page's own reads after it, start with the account
  const told = toldTo(userId);
  told.catch(() => undefined);
  const row = await accountRow(userId);
  // a deleted account has no portal
  if (!isImpersonating && isErased(row?.email as string | undefined)) redirect("/");
  const mode = async () => <StudentModeScript dark={startsDark(null, (await settings)?.prefs)} />;
  const user = row
    ? {
        role: row.role as string | null,
        onboarding_completed_at: (row.onboarding_completed_at ?? null) as string | null,
      }
    : null;

  // A new account nobody has asked yet, whatever page it signed up from: a student or a parent? One that has paid for
  // a plan here is a student's: make its record now
  if (!user && !isImpersonating) {
    if ((await getPlan(userId, requestPlanSource())).planId === "free") redirect("/onboarding");
    await ensureUserRow(userId);
  }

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
        <QuizTold told={told}>{children}</QuizTold>
      </>
    );
  }

  // Free and Pro students go straight in (founder, 2026-11-13). Only a student on a taught plan
  // (the cohort or private tutoring) is asked for the questionnaire first: a class is formed from it, so a
  // Cohort seat that has not opened yet counts too.
  if (user && user.onboarding_completed_at === null) {
    const plan = await getPlan(userId, requestPlanSource());
    // A plan picked with the testing switch has no payment behind it, so no questionnaire either
    // (it would place the tester in a real class or with a real tutor).
    const taught =
      (TAUGHT_PLANS as readonly string[]).includes(plan.planId) || Boolean(plan.cohortOpens);
    if (!isTesterPlan(plan) && taught) redirect("/onboarding/questionnaire");
  }

  // the admin's "view as" notice: a real admin may also look with the role cookie alone
  return (
    <>
      {await mode()}
      <ViewAsBanner />
      <QuizTold told={told}>{children}</QuizTold>
    </>
  );
}
