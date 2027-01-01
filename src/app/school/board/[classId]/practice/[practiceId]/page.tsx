/*
 * A practice's questions one at a time, for the projector (PracticeBoard.tsx). While the class is still in
 * it there is nothing to go over: it goes back to the class.
 */
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { classForMember, requireSchoolContext } from "@/lib/school/access";
import { practiceOf, resultsOf } from "@/lib/school/practice";
import { plainTitle } from "@/lib/school/piece";
import { isLive, ranked } from "@/lib/school/practice-rules";
import BoardFrame from "../../../../_portal/BoardFrame";
import { PracticeBoard } from "../../../../_portal/PracticeBoard";
import { isUuid } from "../../../../_portal/uuid";

/** The practice of a class this member may see: read once for the page and its title. */
const practiceFor = cache(async (classId: string, practiceId: string) => {
  if (!isUuid(classId) || !isUuid(practiceId)) return null;
  const cls = await classForMember(await requireSchoolContext(), classId);
  const p = cls && (await practiceOf(cls.id, practiceId));
  return p ? { cls, p } : null;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ classId: string; practiceId: string }>;
}): Promise<Metadata> {
  const { classId, practiceId } = await params;
  const found = await practiceFor(classId, practiceId);
  return { title: found ? plainTitle(found.p.title) : "Practice" };
}
export const dynamic = "force-dynamic";

export default async function PracticeBoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ classId: string; practiceId: string }>;
  searchParams: Promise<{ q?: string; order?: string }>;
}) {
  const [{ classId, practiceId }, { q, order }] = await Promise.all([params, searchParams]);
  const found = await practiceFor(classId, practiceId);
  if (!found) notFound();
  const { cls, p } = found;
  const back = `/school/classes/${cls.id}/practice/${p.id}`;
  if (isLive(p, Date.now())) redirect(back);
  const { questions } = await resultsOf(p);
  if (!questions.length) redirect(back);
  const by = order === "order" ? "order" : "accuracy";
  return (
    <BoardFrame back={back} bare>
      <PracticeBoard
        practiceId={p.id}
        title={plainTitle(p.title)}
        back={back}
        questions={questions}
        first={questions.find((x) => x.id === q)?.id ?? ranked(questions, by)[0].id}
        firstOrder={by}
      />
    </BoardFrame>
  );
}
