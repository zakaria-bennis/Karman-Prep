/*
 * One class, simply (founder, 2026-11-30): its students first, each with one colored status and what
 * they are stuck on; the class by the SAT's eight Domains as eight bars, opening to skills on a tap;
 * and its homework as four rows at most, the rest under All. The code, the classroom screen, the
 * report, the name and the teacher are in Settings.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { classForMember, requireSchoolContext } from "@/lib/school/access";
import { classMap } from "@/lib/school/insights";
import { loadClasses } from "@/lib/school/roster";
import { loadMembers } from "@/lib/school/teachers";
import { outOf } from "@/components/portal-kit/format";
import { Empty, Meter, Panel } from "@/components/portal-kit/kit";
import { AssignButton } from "../../../_portal/Buttons";
import { ClassSheet, JoinCard } from "../../../_portal/ClassTools";
import SkillMap from "../../../_portal/SkillMap";
import Students from "../../../_portal/Students";
import { Art, Chevron, Head } from "../../../_portal/bits";
import { QUIET } from "../../../_portal/btn";
import { due, today } from "../../../_portal/dates";
import {
  DOMAIN_LIST,
  EXAM_NOTE,
  cardsFor,
  joinLink,
  suggestionFor,
  why,
} from "../../../_portal/load";
import s from "../../../_portal/school.module.css";

export const metadata: Metadata = { title: "Class" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ClassPage({
  params,
  searchParams,
}: {
  params: Promise<{ classId: string }>;
  searchParams: Promise<{ student?: string }>;
}) {
  const ctx = await requireSchoolContext();
  const [{ classId }, { student }] = await Promise.all([params, searchParams]);
  if (!UUID.test(classId)) notFound();
  const cls = await classForMember(ctx, classId);
  if (!cls) notFound();
  const now = new Date();
  const [read, members] = await Promise.all([
    loadClasses(ctx.school.id, [cls], now),
    ctx.role === "admin" ? loadMembers(ctx.school.id) : Promise.resolve(null),
  ]);
  const view = read.classes[0];
  const n = view.students.length;
  const sg = suggestionFor(view, read, now);
  const assign = {
    classes: [
      {
        id: cls.id,
        name: cls.name,
        suggestion: sg ? { skillId: sg.skillId, name: sg.name, why: why(sg, n) } : null,
      },
    ],
    domains: DOMAIN_LIST,
    picked: [cls.id],
    examNote: EXAM_NOTE,
  };
  const link = joinLink(cls.joinCode);
  const day = today(now);
  const open = view.assignments.filter((a) => a.due_on >= day);
  const past = view.assignments.filter((a) => a.due_on < day).reverse();
  const every = [...open, ...past];
  const homework = every.slice(0, 4);

  return (
    <div className={s.page}>
      <Head
        title={cls.name}
        back={{ href: "/school/classes", label: "Classes" }}
        actions={
          <>
            <ClassSheet
              classId={cls.id}
              name={cls.name}
              code={cls.joinCode}
              link={link}
              teacherUserId={cls.teacherUserId}
              teachers={members ? members.map((m) => ({ userId: m.userId, name: m.name })) : null}
              empty={n === 0}
            />
            {n > 0 && <AssignButton {...assign} />}
          </>
        }
      />

      {n === 0 ? (
        <Panel title="Join code">
          <JoinCard classId={cls.id} code={cls.joinCode} link={link} />
        </Panel>
      ) : (
        <>
          <div className={s.duo}>
            <Panel
              title="Students"
              action={<span className={s.count}>{n}</span>}
              className={s.module}
            >
              <Students
                classId={cls.id}
                className={cls.name}
                students={cardsFor(view, now)}
                openFirst={student ?? null}
              />
            </Panel>
            <Panel title="Skills" className={s.module}>
              <SkillMap rows={classMap(view.students)} students={n} assign={assign} />
            </Panel>
          </div>

          <Panel
            title="Homework"
            action={
              every.length > homework.length ? (
                <Link href={`/school/homework?class=${cls.id}`} className={QUIET}>
                  All
                </Link>
              ) : undefined
            }
          >
            {homework.length ? (
              <ul className={s.rows}>
                {homework.map((a) => {
                  const late = a.due_on < day && a.done < n;
                  return (
                    <li key={a.id}>
                      <Link href={`/school/homework/${a.id}`} className={`${s.row} ${s.plain}`}>
                        <span className={s.rowText}>
                          <b>{a.title}</b>
                          <small className={late ? s.late : undefined}>{due(a.due_on, now)}</small>
                          <Meter
                            value={a.done / n}
                            label={`${outOf(a.done, n)} finished`}
                            tone={late ? "late" : undefined}
                          />
                        </span>
                        <span className={s.rowEnd}>
                          {outOf(a.done, n)}
                          <Chevron />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty art={<Art name="homework" />} title="No homework yet">
                Assign something. It reports back by itself.
              </Empty>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
