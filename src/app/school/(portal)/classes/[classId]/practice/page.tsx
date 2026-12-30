/*
 * Starting a practice in class: the skill the class misses most, how long, and Start. A class that is in
 * one already goes to it.
 */
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { classForMember, requireSchoolContext } from "@/lib/school/access";
import { openPractice } from "@/lib/school/practice";
import { isWatched } from "@/lib/school/practice-rules";
import { loadClasses } from "@/lib/school/roster";
import { PracticeStart } from "../../../../_portal/PracticeStart";
import { DOMAIN_LIST, suggestionsFor, why } from "../../../../_portal/load";
import { isUuid } from "../../../../_portal/uuid";

export const metadata: Metadata = { title: "Practice" };
export const dynamic = "force-dynamic";

export default async function PracticePage({
  params,
  searchParams,
}: {
  params: Promise<{ classId: string }>;
  searchParams: Promise<{ skill?: string }>;
}) {
  const ctx = await requireSchoolContext();
  const [{ classId }, { skill }] = await Promise.all([params, searchParams]);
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
  const first = suggested.find((x) => x.id === asked?.id) ??
    asked ??
    suggested[0] ?? { id: all[0].id, name: all[0].name };
  return (
    <PracticeStart
      classId={cls.id}
      className={cls.name}
      empty={view.students.length === 0}
      first={{ why: null, ...first }}
      suggested={suggested}
      domains={DOMAIN_LIST}
    />
  );
}
