// One full-length exam: its start page, its modules, the break and the ending. The start page is
// unreachable when the week's three exams are used or a class or session is today
// (src/lib/exams/start-rule.ts), unless the admin test switch opens it; an exam already started
// always opens, since it keeps its own time.
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { safeAuth } from "@/lib/auth/dev-auth";
import { loadQuizAccess } from "@/lib/assembler/plan-gate";
import { everyPlanData } from "@/components/site/deal/pricing-data";
import { toStudent } from "@/components/site/deal/to-student";
import { examAccess } from "@/lib/exams/access";
import { learnLater } from "@/lib/exams/learn-later";
import { ExamError, sittingState, startInfo } from "@/lib/exams/service";
import { PlayViewer } from "@/app/dashboard/student/_portal/play/playViewer";
import { ExamFlow } from "@/components/learn/exam/ExamFlow";
import { createAdminClient } from "@/lib/supabase/server";
import { loadOfficialStart } from "@/lib/guarantee/official-start";
import { examName, examPath, formOfShown, isPlacement, ledBackPath } from "@/lib/exams/placement";
import { ledBackWords } from "@/lib/exams/running";
import { daysUntil } from "@/lib/dates/test-day";

export const dynamic = "force-dynamic";

/** The exam by the name the exam list gives it. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ form: string }>;
}): Promise<Metadata> {
  const shown = Number((await params).form);
  const real = Number.isInteger(shown) && shown >= 1 && shown <= 99;
  return { title: real ? examName(formOfShown(shown)) : "Full-length exam" };
}

export default async function ExamPage({
  params,
  searchParams,
}: {
  params: Promise<{ form: string }>;
  searchParams?: Promise<{ back?: string | string[] }>;
}) {
  // the address carries the number shown (Exam 1 is the easiest); `form` is the stored exam behind it
  const shown = Number((await params).form);
  if (!Number.isInteger(shown) || shown < 1 || shown > 99) notFound();
  const form = formOfShown(shown);
  const { userId } = await safeAuth();
  if (!userId) redirect(`/sign-in?redirect_url=${examPath(form)}`);
  const now = new Date();
  // what the ending says beside the exam's own numbers: the goal, the weeks left, and whether the
  // student is on the Free plan (then their practice is the free questions, and a plan is offered)
  const db = createAdminClient();
  const [access, { data: me }, official, quiz] = await Promise.all([
    examAccess(userId),
    db
      .from("users")
      .select("id, goal_sat_score, sat_test_date")
      .eq("clerk_id", userId)
      .maybeSingle(),
    // the placement exam sets the guarantee's start unless one already counts (official-start.ts)
    isPlacement(form) ? loadOfficialStart(db, userId) : null,
    // Free's questions left; one that cannot be read never holds the exam back
    loadQuizAccess(userId).catch(() => null),
  ]);
  // whole Central days to the SAT (src/lib/dates/test-day.ts): none on the day itself
  const days = daysUntil(me?.sat_test_date, now);
  const student = {
    goal: (me?.goal_sat_score as number | null) ?? null,
    weeks: days !== null && days > 0 ? Math.ceil(days / 7) : null,
    free: access.planId === "free",
    out: quiz?.questionsLeft === 0,
    // every plan, for the "Every plan" card the ending offers a Free student
    plans: access.planId === "free" ? toStudent(everyPlanData(now)) : null,
    setsStart:
      isPlacement(form) &&
      !!official &&
      !official.unknown &&
      (official.start === null || official.start.source === "placement"),
  };
  // an exam that cannot be shown (a saved result missing a section) goes to Tests, as a missing one does
  const accountId = (me?.id as string | undefined) ?? null;
  const state = await sittingState(userId, form, accountId, now).catch((error: unknown) => {
    if (error instanceof ExamError) redirect("/learn/tests");
    throw error;
  });
  // opening the page is the usual way an exam left until its time ran out is found to have ended
  if (state) learnLater(form, state.finishedNow);
  if (state)
    return (
      <PlayViewer who={userId}>
        <ExamFlow
          form={form}
          start={null}
          initial={state.view}
          student={student}
          ledBack={(await searchParams)?.back === "1" ? ledBackWords(form) : null}
        />
      </PlayViewer>
    );
  const info = await startInfo(userId, form, access, now, accountId).catch((error: unknown) => {
    // another exam is running: back to it, on the clock it has
    if (error instanceof ExamError && error.kind === "running" && error.form)
      redirect(ledBackPath(error.form));
    if (error instanceof ExamError) return null;
    throw error;
  });
  if (!info) redirect("/learn/tests");
  return (
    <PlayViewer who={userId}>
      <ExamFlow form={form} start={info} initial={null} student={student} />
    </PlayViewer>
  );
}
