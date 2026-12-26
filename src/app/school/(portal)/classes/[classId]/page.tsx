/*
 * One class: who is stuck, and how the class is doing. The students down the left, whoever needs the
 * teacher first, each opening in place; on the right the class on the 72 skills, and its homework. The
 * code, the report, the name and the teacher are in Settings.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { classForMember, requireSchoolContext } from "@/lib/school/access";
import { classMap, weekDays } from "@/lib/school/insights";
import { loadClasses } from "@/lib/school/roster";
import { loadMembers } from "@/lib/school/teachers";
import { Empty, Panel } from "@/components/portal-kit/kit";
import { AssignButton, AssignRoom } from "../../../_portal/AssignRoom";
import { ClassSheet, JoinCard } from "../../../_portal/ClassTools";
import People from "../../../_portal/People";
import { Pieces } from "../../../_portal/Pieces";
import Skills from "../../../_portal/Skills";
import { Way } from "../../../_portal/Way";
import { Head } from "../../../_portal/bits";
import { ON_SKY, QUIET } from "../../../_portal/btn";
import { letterOf, today } from "../../../_portal/dates";
import { assignKit, cardsFor, joinLink, pieceOf } from "../../../_portal/load";
import { isUuid } from "../../../_portal/uuid";
import c from "../../../_portal/class.module.css";
import s from "../../../_portal/school.module.css";

export const metadata: Metadata = { title: "Class" };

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
  const cls = await classForMember(ctx, classId);
  if (!cls) notFound();
  const now = new Date();
  const [read, members] = await Promise.all([
    loadClasses(ctx.school.id, [cls], now),
    ctx.role === "admin" ? loadMembers(ctx.school.id) : Promise.resolve(null),
  ]);
  const view = read.classes[0];
  const n = view.students.length;
  const link = joinLink(cls.joinCode);
  const day = today(now);
  const open = view.assignments.filter((a) => a.due_on >= day);
  const past = view.assignments.filter((a) => a.due_on < day).reverse();
  const homework = [...open, ...past];
  const settings = (
    <ClassSheet
      classId={cls.id}
      name={cls.name}
      code={cls.joinCode}
      link={link}
      teacherUserId={cls.teacherUserId}
      teachers={members ? members.map((m) => ({ userId: m.userId, name: m.name })) : null}
      empty={n === 0}
    />
  );
  const back = { href: "/school/classes", label: "Classes" };

  if (n === 0)
    return (
      <div className={s.page}>
        <Head title={cls.name} back={back} actions={settings} />
        <Panel label="Join code" className={s.hollow}>
          <JoinCard classId={cls.id} code={cls.joinCode} link={link} />
        </Panel>
      </div>
    );

  return (
    <AssignRoom kit={assignKit(read, now)}>
      <div className={s.page}>
        <Head
          title={cls.name}
          back={back}
          actions={
            <>
              <Way className={ON_SKY} href={`/school/board/${cls.id}`}>
                Board
              </Way>
              {settings}
              <AssignButton start={{ classId: cls.id }} />
            </>
          }
        />
        <div className={c.class}>
          <Panel
            title="Students"
            action={<span className={s.count}>{n}</span>}
            className={`${s.reach} ${c.people}`}
          >
            <div className={s.scroll}>
              <People
                people={cardsFor(view, now)}
                letters={weekDays(now).map(letterOf)}
                openFirst={student ?? null}
                inClass
                first={30}
              />
            </div>
          </Panel>
          <Panel title="Skills" className={c.skills}>
            <Skills rows={classMap(view.students)} classId={cls.id} students={n} />
          </Panel>
          <Panel
            title="Homework"
            className={c.homework}
            action={
              homework.length > 4 ? (
                <Way href={`/school/homework?class=${cls.id}`} className={QUIET}>
                  All {homework.length}
                </Way>
              ) : undefined
            }
          >
            {homework.length ? (
              <Pieces pieces={homework.slice(0, 4).map((a) => pieceOf(a, view, now))} />
            ) : (
              <Empty
                title="No homework yet"
                action={<AssignButton tone="quiet" start={{ classId: cls.id }} />}
              >
                It reports back by itself. Nothing to grade.
              </Empty>
            )}
          </Panel>
        </div>
      </div>
    </AssignRoom>
  );
}
