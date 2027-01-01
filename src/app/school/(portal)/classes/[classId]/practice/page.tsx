/*
 * Starting a practice in class: the skill the class misses most, how long, and Start. A class that is in
 * one already goes to it.
 */
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { classForMember, requireSchoolContext } from "@/lib/school/access";
import { openPractice, practiceOf, resultsOf } from "@/lib/school/practice";
import { isLive, isWatched, missedMost } from "@/lib/school/practice-rules";
import { loadClasses } from "@/lib/school/roster";
import { target72 } from "@/lib/school/skills72";
import { PracticeStart } from "../../../../_portal/PracticeStart";
import { classTitle } from "../../../../_portal/classTitle";
import { DOMAIN_LIST, suggestionsFor, why } from "../../../../_portal/load";
import { isUuid } from "../../../../_portal/uuid";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ classId: string }>;
}): Promise<Metadata> {
  const name = await classTitle(params);
  return { title: name ? `${name} practice` : "Practice" };
}
export const dynamic = "force-dynamic";

/** "Questions 4, 7 and 8 again" */
const againWords = (nos: readonly number[]): string =>
  nos.length === 1
    ? `Question ${nos[0]} again`
    : `Questions ${nos.slice(0, -1).join(", ")} and ${nos[nos.length - 1]} again`;

export default async function PracticePage({
  params,
  searchParams,
}: {
  params: Promise<{ classId: string }>;
  searchParams: Promise<{ skill?: string; again?: string }>;
}) {
  const ctx = await requireSchoolContext();
  const [{ classId }, { skill, again }] = await Promise.all([params, searchParams]);
  if (!isUuid(classId)) notFound();
  const cls = await classForMember(ctx, classId);
  if (!cls) notFound();
  const now = new Date();
  const open = await openPractice(cls.id);
  if (open && isWatched(open, now.getTime()))
    redirect(`/school/classes/${cls.id}/practice/${open.id}`);
  const read = await loadClasses(ctx.school.id, [cls], now);
  const view = read.classes[0];
  const suggested = suggestionsFor(view, read, now).map((x) => ({
    id: x.skillId,
    name: x.name,
    why: why(x, view.students.length),
  }));
  const all = DOMAIN_LIST.flatMap((d) => d.skills);
  const asked = all.find((k) => k.id === skill);
  // an earlier practice's most missed questions, to go over again
  const back = asked && again && isUuid(again) ? await practiceOf(cls.id, again) : null;
  const missed =
    back && !isLive(back, now.getTime()) && target72(back.target_id ?? "") === asked?.id
      ? missedMost((await resultsOf(back)).questions).map((q) => q.no)
      : [];
  const first = suggested.find((x) => x.id === asked?.id) ??
    asked ??
    suggested[0] ?? { id: all[0].id, name: all[0].name };
  return (
    <PracticeStart
      classId={cls.id}
      className={cls.name}
      empty={view.students.length === 0}
      first={{
        why: null,
        ...first,
        ...(missed.length ? { why: againWords(missed), again: back!.id } : {}),
      }}
      suggested={suggested}
      domains={DOMAIN_LIST}
    />
  );
}
