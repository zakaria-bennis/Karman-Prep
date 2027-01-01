/*
 * One practice: while the class is in it, who has not started, who is in it and who is done; once it is
 * over, its questions by accuracy and how the class did.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { classForMember, requireSchoolContext } from "@/lib/school/access";
import { sharesOf } from "@/lib/school/insights";
import { dueWords, plainTitle } from "@/lib/school/piece";
import { placesIn, practiceOf, restOf, resultsOf } from "@/lib/school/practice";
import {
  beforeOf,
  classMove,
  isWatched,
  missedMost,
  practiceEnds,
  settlesIn,
  shareOf,
  type Place,
} from "@/lib/school/practice-rules";
import { loadClasses } from "@/lib/school/roster";
import type { PracticeAnswer } from "@/lib/progress-glance/levels";
import { loadPracticeActivity } from "@/lib/progress-glance/server";
import { target72 } from "@/lib/school/skills72";
import { ownersOf } from "@/lib/skills/own-levels";
import { PracticeResults } from "../../../../../_portal/PracticeResults";
import { PracticeWatch } from "../../../../../_portal/PracticeWatch";
import { today } from "../../../../../_portal/dates";
import { suggestionsFor } from "../../../../../_portal/load";
import { isUuid } from "../../../../../_portal/uuid";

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

export default async function OnePracticePage({
  params,
}: {
  params: Promise<{ classId: string; practiceId: string }>;
}) {
  const ctx = await requireSchoolContext();
  const { classId, practiceId } = await params;
  const found = await practiceFor(classId, practiceId);
  if (!found) notFound();
  const { cls, p } = found;
  const now = Date.now();
  const about = {
    classId: cls.id,
    className: cls.name,
    practiceId: p.id,
    title: plainTitle(p.title),
  };
  if (isWatched(p, now))
    return <PracticeWatch {...about} first={await placesIn(p)} left={practiceEnds(p)! - now} />;
  const at = new Date(now);
  const [results, places, rest, read] = await Promise.all([
    resultsOf(p),
    placesIn(p),
    restOf(p),
    loadClasses(ctx.school.id, [cls], at),
  ]);
  const skillId = target72(p.target_id ?? "") ?? "";
  const questions = results.questions.map(({ id, no, asked, right, line, question }) => ({
    id,
    no,
    asked,
    right,
    line,
    math: question.subject === "math",
  }));
  // before and now, for the same students (practice-rules.ts, classMove)
  const view = read.classes[0];
  const own = new Map(view.students.map((st) => [st.seatId, read.answers.get(st.userId) ?? []]));
  // one who has left the class since is not in its roster: their earlier answers still stand beside these
  const left = results.students.filter((x) => x.asked && !own.has(x.seatId));
  const theirs = left.length
    ? await loadPracticeActivity(
        left.map((x) => x.clerkId),
        at
      )
    : null;
  for (const x of left) own.set(x.seatId, theirs!.get(x.clerkId)?.answers ?? []);
  const onSkill = (x: PracticeAnswer) =>
    ownersOf({ subSkillId: x.subSkillId ?? x.skillId, skill72: x.skill72 }).includes(skillId);
  const move = classMove(
    results.students.map((x) => ({
      ...x,
      before: beforeOf((own.get(x.seatId) ?? []).filter(onSkill), p.practice_started_at),
    }))
  );
  const lately = sharesOf(
    view.students.map((st) => read.answers.get(st.userId) ?? []),
    at
  );
  // the question on a student's screen as it ended may still come in: read again until then
  const standing = (place: Place) => places.filter((x) => x.at === place).length;
  const going = places.filter((x) => x.finishing).length;
  const settles = going ? settlesIn(p, now) : 0;
  const after = move && {
    move,
    finishing: settles > 0,
    left: places.length - standing("done"),
    here: places.some((x) => x.at !== "done" && x.here),
    waiting: standing("waiting"),
    going,
    size: places.length,
    sent: rest && dueWords(rest.dueOn, today(at)),
    again: missedMost(results.questions).map((q) => ({ no: q.no, share: shareOf(q) ?? 0 })),
    next: suggestionsFor(view, read, at, 5)
      .filter((k) => k.skillId !== skillId)
      .slice(0, 4)
      .map((k) => ({ id: k.skillId, name: k.name, share: lately.get(k.skillId) ?? null })),
  };
  return (
    <PracticeResults
      {...about}
      questions={questions}
      skillId={skillId}
      after={after}
      settles={settles}
      going={going}
    />
  );
}
