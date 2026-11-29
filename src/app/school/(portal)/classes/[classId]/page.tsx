/*
 * One class: where it stands on the 72 skills (the map, with the skill to assign next in one tap),
 * its students grouped by need, its homework and how much is finished, and its join code. Admins also
 * hand the class to a teacher here.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { classForMember, requireSchoolContext } from "@/lib/school/access";
import { classMap } from "@/lib/school/insights";
import { loadClasses } from "@/lib/school/roster";
import { loadMembers } from "@/lib/school/teachers";
import { AssignButton, QuickAssign } from "../../../_portal/Buttons";
import { ClassSettings, JoinCard } from "../../../_portal/ClassTools";
import SkillMap from "../../../_portal/SkillMap";
import Students from "../../../_portal/Students";
import { Bar, Chevron, Empty, Head } from "../../../_portal/bits";
import { due, inDays, today } from "../../../_portal/dates";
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

  return (
    <div className={s.page}>
      <Head
        title={cls.name}
        back={{ href: "/school/classes", label: "Classes" }}
        actions={
          <>
            <a className={s.ghost} href={`/school/report/${cls.id}`}>
              Report
            </a>
            <a className={s.ghost} href={`/school/board/${cls.id}`}>
              Board
            </a>
            <AssignButton {...assign} />
          </>
        }
      />

      {n === 0 ? (
        <section className={`${s.glass} ${s.roomy}`}>
          <h2>Fill the class</h2>
          <JoinCard classId={cls.id} code={cls.joinCode} link={link} />
        </section>
      ) : (
        <div className={s.cols}>
          <section className={s.glass}>
            <h2>
              Skills{" "}
              <span className={s.count}>
                {n} {n === 1 ? "student" : "students"}
              </span>
            </h2>
            <SkillMap rows={classMap(view.students)} students={n} assign={assign} />
          </section>
          <div className={s.stack}>
            <section className={s.glass}>
              <h2>Next</h2>
              {sg ? (
                <div className={s.stack}>
                  <p className={s.note}>
                    {sg.name}, in {sg.domain}. {why(sg, n)}.
                  </p>
                  <div>
                    <QuickAssign
                      classId={cls.id}
                      skillId={sg.skillId}
                      name={sg.name}
                      dueOn={inDays(7, now)}
                    />
                  </div>
                  <p className={s.note}>
                    Due in a week. Each student practices it at their own level.
                  </p>
                </div>
              ) : (
                <p className={s.note}>
                  Once students practice, the skill to assign next shows here.
                </p>
              )}
            </section>
            <section className={s.glass}>
              <h2>Join</h2>
              <JoinCard classId={cls.id} code={cls.joinCode} link={link} />
            </section>
          </div>
        </div>
      )}

      {n > 0 && (
        <section className={s.glass}>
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
      )}

      <div className={`${s.cols} ${s.even}`}>
        <section className={s.glass}>
          <h2>
            Homework <span className={s.count}>{open.length}</span>
          </h2>
          {view.assignments.length ? (
            <ul className={s.rows}>
              {[...open, ...past].map((a) => {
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
              Assign a skill, a Domain quiz or a full-length test. It shows on each student&apos;s
              Homework and reports back here by itself.
            </Empty>
          )}
        </section>
        <section className={s.glass}>
          <h2>Settings</h2>
          <ClassSettings
            classId={cls.id}
            name={cls.name}
            teacherUserId={cls.teacherUserId}
            teachers={members ? members.map((m) => ({ userId: m.userId, name: m.name })) : null}
            empty={n === 0}
          />
        </section>
      </div>
    </div>
  );
}
