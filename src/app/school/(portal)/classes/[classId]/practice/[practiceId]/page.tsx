/*
 * One practice: while the class is in it, who has not started, who is in it and who is done; once it is
 * over, its questions by accuracy.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { classForMember, requireSchoolContext } from "@/lib/school/access";
import { placesIn, practiceOf, questionsOf } from "@/lib/school/practice";
import { isWatched, practiceEnds } from "@/lib/school/practice-rules";
import { PracticeResults } from "../../../../../_portal/PracticeResults";
import { PracticeWatch } from "../../../../../_portal/PracticeWatch";
import { plainTitle } from "../../../../../_portal/load";
import { isUuid } from "../../../../../_portal/uuid";

export const metadata: Metadata = { title: "Practice" };
export const dynamic = "force-dynamic";

export default async function OnePracticePage({
  params,
}: {
  params: Promise<{ classId: string; practiceId: string }>;
}) {
  const ctx = await requireSchoolContext();
  const { classId, practiceId } = await params;
  if (!isUuid(classId) || !isUuid(practiceId)) notFound();
  const cls = await classForMember(ctx, classId);
  const p = cls && (await practiceOf(cls.id, practiceId));
  if (!cls || !p) notFound();
  const now = Date.now();
  const about = {
    classId: cls.id,
    className: cls.name,
    practiceId: p.id,
    title: plainTitle(p.title),
  };
  if (isWatched(p, now))
    return <PracticeWatch {...about} first={await placesIn(p)} left={practiceEnds(p)! - now} />;
  const questions = (await questionsOf(p)).map(({ id, no, asked, right, line, question }) => ({
    id,
    no,
    asked,
    right,
    line,
    math: question.subject === "math",
  }));
  return <PracticeResults {...about} questions={questions} />;
}
