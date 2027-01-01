/*
 * Classes: each class as the students in it, a piece of glass for each class and a round one for each
 * student, lit when they practiced this week, over the homework due next. How a class is doing is seen
 * before a word is read.
 * Admins see every class of the school with its teacher; a class with no teacher says so.
 */
import type { Metadata } from "next";
import { Empty, Panel, glass } from "@/components/portal-kit/kit";
import { outOf } from "@/components/portal-kit/format";
import { closedClasses, requireSchoolContext } from "@/lib/school/access";
import { ClosedClasses } from "../../_portal/ClosedClasses";
import { NewClass } from "../../_portal/NewClass";
import { Seats } from "../../_portal/Seats";
import { Way } from "../../_portal/Way";
import { Done, Head } from "../../_portal/bits";
import { today } from "../../_portal/dates";
import { isOver, loadMine, pieceOf, teachersFor } from "../../_portal/load";
import c from "../../_portal/classes.module.css";
import s from "../../_portal/school.module.css";

export const metadata: Metadata = { title: "Classes" };

export default async function ClassesPage() {
  const ctx = await requireSchoolContext();
  const now = new Date();
  const day = today(now);
  const [read, closed, teachers] = await Promise.all([
    loadMine(ctx, now),
    closedClasses(ctx),
    teachersFor(ctx),
  ]);
  const over = isOver(ctx, now);
  const past = <ClosedClasses classes={closed} readOnly={ctx.readOnly} over={over} />;
  const admin = ctx.role === "admin";
  if (!read.classes.length)
    return (
      <div className={s.page}>
        <Head title="Classes" />
        <Panel label="Classes" className={s.hollow}>
          <Empty
            title={closed.length ? "No open classes" : "No classes yet"}
            action={<NewClass label="New class" teachers={teachers} />}
          >
            Make one for each period. Each gets its own code.
          </Empty>
        </Panel>
        {past}
      </div>
    );
  return (
    <div className={s.page}>
      <Head title="Classes" actions={<NewClass label="New class" teachers={teachers} />} />
      <ul className={c.grid} data-few={read.classes.length < 3 || undefined}>
        {read.classes.map((view) => {
          const { cls, students, assignments } = view;
          const n = students.length;
          const went = students.filter((p) => p.week.answered > 0).length;
          // the homework due soonest, as its piece shows it
          const next = assignments.find((a) => a.due_on >= day);
          const piece = next && pieceOf(next, view, now);
          return (
            <li key={cls.id}>
              <Way href={`/school/classes/${cls.id}`} className={`${glass} ${c.card}`}>
                <span className={c.name}>
                  <b>{cls.name}</b>
                  {admin && (
                    <small data-late={!cls.teacherName || undefined}>
                      {cls.teacherName ?? "No teacher"}
                    </small>
                  )}
                </span>
                {n > 0 ? (
                  <Seats
                    people={students.map((p) => ({
                      id: p.seatId,
                      name: p.name,
                      on: p.week.answered > 0,
                    }))}
                    label={`${outOf(went, n)} practiced this week`}
                  />
                ) : (
                  !over && <span className={c.code}>{cls.joinCode}</span>
                )}
                <span className={c.foot}>
                  {n > 0 ? (
                    // the circles above are read as the same count
                    <span aria-hidden="true">
                      <b>{went}</b> of {n} practiced
                    </span>
                  ) : (
                    <span>No students yet</span>
                  )}
                </span>
                {piece && (
                  <span className={c.next} data-kind={piece.kind}>
                    <span className={s.rowText}>
                      <b>{piece.title}</b>
                      <small>{piece.line}</small>
                    </span>
                    <Done done={piece.done} of={piece.of} />
                  </span>
                )}
              </Way>
            </li>
          );
        })}
      </ul>
      {past}
    </div>
  );
}
