// ============================================================
// Learn portal route layout — auth guard + learn shell.
// ============================================================

import { safeAuth } from "@/lib/auth/dev-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { FirstLayout } from "@/components/learn/quiz-shell/use-quiz-layout";
import { firstLayoutOf } from "@/lib/quiz/first-layout";
import LearnLayout from "@/components/learn/LearnLayout";
import { InSchool } from "@/components/quiz-flows/in-school";
import { QuizChoices } from "@/components/learn/QuizChoices";
import { readPrefs } from "@/lib/portal/prefs";
import { studentSettings } from "@/lib/portal/student-settings";
import { hiddenFromStudent } from "@/lib/school/offers";
import { signedInStudent } from "@/lib/student/account";
import ViewAsBanner from "@/components/admin/ViewAsBanner";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { userId } = await safeAuth();
  if (!userId) redirect("/auth/sign-in");
  const who = await signedInStudent();
  const [settings, school] = await Promise.all([
    who && studentSettings(who.clerkId),
    !!who && hiddenFromStudent(who.clerkId),
  ]);
  const { showClock, angle } = readPrefs(settings?.prefs);

  return (
    <>
      <ViewAsBanner />
      <QuizChoices
        choices={{ ...(showClock === undefined ? {} : { showClock }), ...(angle ? { angle } : {}) }}
      />
      {/* a quiz or an exam opened by its address is drawn here first, for the device that asks for it */}
      <FirstLayout layout={firstLayoutOf(await headers())}>
        <InSchool on={school}>
          <LearnLayout>{children}</LearnLayout>
        </InSchool>
      </FirstLayout>
    </>
  );
}
