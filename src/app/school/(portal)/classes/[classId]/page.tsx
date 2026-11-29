/*
 * One class, simply (founder, 2026-11-30): its students first, each with one colored status and what
 * they are stuck on; the class by the SAT's eight Domains, opening to skills on a tap; and its homework
 * as one short list. The code, the classroom screen, the report, the name and the teacher are in
 * Settings.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { classForMember, requireSchoolContext } from "@/lib/school/access";
import { classMap } from "@/lib/school/insights";
import { loadClasses } from "@/lib/school/roster";
import { loadMembers } from "@/lib/school/teachers";
import { AssignButton } from "../../../_portal/Buttons";
import { ClassSheet, JoinCard } from "../../../_portal/ClassTools";
import SkillMap from "../../../_portal/SkillMap";
import Students from "../../../_portal/Students";
import { Bar, Chevron, Empty, Head } from "../../../_portal/bits";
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
  const homework = [...open, ...past].slice(0, 5);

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
        <section className={`${s.glass} ${s.roomy}`}>
          <h2>Join code</h2>
          <JoinCard classId={cls.id} code={cls.joinCode} link={link} />
        </section>
      ) : (
        <>
          <div className={s.duo}>
            <section className={`${s.glass} ${s.module}`}>
              <h2>
                Students <span className={s.count}>{n}</span>
              </h2>
              <Students
                classId={cls.id}
                className={cls.name}
                students={cardsFor(view, now)}
                openFirst={student ?? null}
              />
            </section>
            <section className={`${s.glass} ${s.module}`}>
              <h2>Skills</h2>
              <SkillMap rows={classMap(view.students)} students={n} assign={assign} />
            </section>
          </div>

          <section className={`${s.glass} ${s.module} ${s.short}`}>
            <h2>Homework</h2>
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
                          <Bar
                            value={n ? a.done / n : 0}
                            label={`${a.done} of ${n} finished`}
                            late={late}
                          />
                        </span>
                        <span className={s.rowEnd}>
                          {a.done} of {n}
                          <Chevron />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty art="homework" title="No homework yet">
                Assign something. It reports back by itself.
              </Empty>
            )}
          </section>
        </>
      )}
    </div>
  );
}
