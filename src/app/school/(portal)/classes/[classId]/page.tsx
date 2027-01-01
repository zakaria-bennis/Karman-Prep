/*
 * One class at a glance: how it is doing, and how each student is doing (founder's pick of three,
 * 2026-12-26). Every student by name, in groups, under the answer in one line (ClassGroups.tsx). The
 * code, the report, the name and the teacher are in Settings.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { closedClasses, requireSchoolContext, visibleClasses } from "@/lib/school/access";
import { areasOf, averageOf, endsOf, homeworkShown, scoreOf } from "@/lib/school/glance";
import { openPractice } from "@/lib/school/practice";
import { isLive } from "@/lib/school/practice-rules";
import { dueWords } from "@/lib/school/piece";
import { loadClasses } from "@/lib/school/roster";
import { slipOf } from "@/lib/school/teach";
import { loadMembers, toPickFrom } from "@/lib/school/teachers";
import { Panel } from "@/components/portal-kit/kit";
import { AssignButton, AssignRoom } from "../../../_portal/AssignRoom";
import { ClassGroups, type OpenStudent } from "../../../_portal/ClassGroups";
import { ClassSheet, JoinCard } from "../../../_portal/ClassTools";
import { ClosedClasses } from "../../../_portal/ClosedClasses";
import { OpenZoom } from "../../../_portal/OpenZoom";
import { Way } from "../../../_portal/Way";
import { Head } from "../../../_portal/bits";
import { ON_SKY } from "../../../_portal/btn";
import { agoIn, today } from "../../../_portal/dates";
import { assignKit, canNudge, isOver, joinLink, plainTitle } from "../../../_portal/load";
import { isUuid } from "../../../_portal/uuid";
import g from "../../../_portal/classGroups.module.css";
import s from "../../../_portal/school.module.css";

/** The class by its name, so each tab of a browser says which one it holds. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ classId: string }>;
}): Promise<Metadata> {
  const ctx = await requireSchoolContext();
  const { classId } = await params;
  const named = (list: readonly { id: string; name: string }[]) =>
    list.find((c) => c.id === classId)?.name;
  return { title: named(await visibleClasses(ctx)) ?? named(await closedClasses(ctx)) ?? "Class" };
}

export default async function ClassPage({
  params,
  searchParams,
}: {
  params: Promise<{ classId: string }>;
  searchParams: Promise<{ student?: string }>;
}) {
  const ctx = await requireSchoolContext();
  const [{ classId }, { student }] = await Promise.all([params, searchParams]);
  if (!isUuid(classId)) notFound();
  const mine = await visibleClasses(ctx);
  const cls = mine.find((c) => c.id === classId);
  const back = { href: "/school/classes", label: "Classes" };
  if (!cls) {
    // closed since a link to it was kept: its results, and the way to open it again
    const closed = (await closedClasses(ctx)).find((c) => c.id === classId);
    if (!closed) notFound();
    return (
      <div className={s.page}>
        <Head title={closed.name} back={back} />
        <ClosedClasses classes={[closed]} readOnly={ctx.readOnly} />
      </div>
    );
  }
  const now = new Date();
  const [read, members, practice] = await Promise.all([
    loadClasses(ctx.school.id, [cls], now),
    ctx.role === "admin" ? loadMembers(ctx.school.id) : Promise.resolve(null),
    openPractice(cls.id),
  ]);
  const view = read.classes[0];
  const n = view.students.length;
  const over = isOver(ctx, now);
  const link = joinLink(cls.joinCode);
  const settings = (
    <>
      <OpenZoom classes={[cls]} />
      <ClassSheet
        classId={cls.id}
        name={cls.name}
        code={cls.joinCode}
        link={link}
        teacherUserId={cls.teacherUserId}
        teachers={members && toPickFrom(members)}
        students={n}
        meeting={cls.meeting}
        over={over}
      />
    </>
  );
  if (n === 0)
    return (
      <div className={s.page}>
        <Head title={cls.name} back={back} actions={settings} />
        <Panel label="Join code" className={s.hollow}>
          <JoinCard classId={cls.id} code={cls.joinCode} link={link} over={over} />
        </Panel>
      </div>
    );

  const day = today(now);
  const work = homeworkShown(view.assignments, day);
  const students = view.students.map(
    (p): OpenStudent => ({
      seatId: p.seatId,
      name: p.name,
      firstName: p.firstName,
      score: scoreOf(p.score),
      taken: p.score.taken,
      days: p.week.days,
      answered: p.week.answered,
      homework: work.map((a) => (a.id in p.done ? !!p.done[a.id] : null)),
      slip: slipOf(read.answers.get(p.userId) ?? [], now),
      stuck: p.stuck && {
        skillId: p.stuck.skillId,
        name: p.stuck.name,
        right: p.stuck.right,
        total: p.stuck.total,
      },
      ends: endsOf(areasOf([p])),
      nudged: p.nudgedAt && !canNudge(p.nudgedAt, now) ? agoIn(p.nudgedAt, now) : null,
    })
  );
  return (
    <AssignRoom kit={assignKit(read, now, over)}>
      <div className={`${s.page} ${g.page}`}>
        <Head
          title={cls.name}
          back={back}
          actions={
            <>
              {settings}
              <Way className={ON_SKY} href={`/school/classes/${cls.id}/practice`}>
                {practice && isLive(practice, now.getTime())
                  ? "Practice is on"
                  : "Practice in class"}
              </Way>
              <AssignButton start={{ classId: cls.id }} />
            </>
          }
        />
        <ClassGroups
          classId={cls.id}
          className={cls.name}
          students={students}
          glance={{
            students,
            average: averageOf(view.students.map((p) => p.score)),
            areas: areasOf(view.students),
            work: work.map((a) => ({
              id: a.id,
              title: plainTitle(a.title),
              due: dueWords(a.due_on, day),
            })),
          }}
          openFirst={student ?? null}
          others={mine.filter((c) => c.id !== cls.id).map(({ id, name }) => ({ id, name }))}
        />
      </div>
    </AssignRoom>
  );
}
