/*
 * School: the picture for a principal. Seats in use, who practiced this week, practice by week,
 * full-length scores by month, and each class side by side. Admins only.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { requireSchoolAdmin, visibleClasses } from "@/lib/school/access";
import { examMonths, weeklySeries } from "@/lib/school/insights";
import { loadClasses } from "@/lib/school/roster";
import { loadMembers } from "@/lib/school/teachers";
import { Bars } from "../../_portal/Chart";
import { Bar, Chevron, Empty, Head, Stat } from "../../_portal/bits";
import { short, today } from "../../_portal/dates";
import s from "../../_portal/school.module.css";

export const metadata: Metadata = { title: "School" };

const MONTH = (m: string) =>
  new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });

export default async function OverviewPage() {
  const ctx = await requireSchoolAdmin();
  const now = new Date();
  const [classes, members] = await Promise.all([visibleClasses(ctx), loadMembers(ctx.school.id)]);
  const read = await loadClasses(ctx.school.id, classes, now);
  const people = new Map(
    read.classes.flatMap((v) => v.students.map((p) => [p.userId, p] as const))
  );
  const all = [...people.values()];
  const active = all.filter((p) => p.week.answered > 0).length;
  const weeks = weeklySeries([...read.answers.values()], now, 8);
  const months = examMonths(
    all.flatMap((p) =>
      p.exams
        .filter((e) => e.completedAt && e.total !== null)
        .map((e) => ({ completedAt: e.completedAt!, total: e.total! }))
    )
  );
  const day = today(now);
  const teachers = members.filter((m) => m.role === "teacher").length;

  return (
    <div className={s.page}>
      <Head
        title="School"
        actions={
          <>
            <Link className={s.ghost} href="/school/teachers">
              Teachers
            </Link>
            <Link className={s.ghost} href="/school/billing">
              Billing
            </Link>
          </>
        }
      />
      <section className={`${s.glass} ${s.roomy}`}>
        <div className={s.glance}>
          <Stat
            value={all.length}
            label={all.length === 1 ? "Student with a seat" : "Students with a seat"}
          />
          <Stat
            value={all.length ? Math.round((active / all.length) * 100) : 0}
            unit="%"
            label="Practiced this week"
          />
          <Stat
            value={weeks[weeks.length - 1].answered.toLocaleString("en-US")}
            label="Questions this week"
          />
          <Stat value={classes.length} label={classes.length === 1 ? "Class" : "Classes"} />
          <Stat value={members.length} label={teachers === members.length ? "Teachers" : "Staff"} />
        </div>
      </section>

      <div className={`${s.cols} ${s.even}`}>
        <section className={s.glass}>
          <h2>Students practicing</h2>
          {all.length ? (
            <Bars
              label="Students who practiced, each week for eight weeks"
              points={weeks.map((w) => ({ key: w.start, label: short(w.start), value: w.active }))}
            />
          ) : (
            <Empty art="chart" title="No students yet">
              Each week&apos;s count of students who practiced shows here.
            </Empty>
          )}
        </section>
        <section className={s.glass}>
          <h2>Full-length scores</h2>
          {months.length ? (
            <Bars
              label="Average full-length practice score by month"
              points={months
                .slice(-8)
                .map((m) => ({ key: m.month, label: MONTH(m.month), value: m.average }))}
            />
          ) : (
            <Empty art="chart" title="No full-length tests yet">
              The average score of every finished full-length practice test shows here, month by
              month.
            </Empty>
          )}
          {months.length > 0 && (
            <p className={s.note}>
              Average of {months.reduce((n, m) => n + m.exams, 0)} finished practice tests. Karman
              practice tests, not official scores.
            </p>
          )}
        </section>
      </div>

      <section className={s.glass}>
        <h2>
          Classes <span className={s.count}>{classes.length}</span>
        </h2>
        {read.classes.length ? (
          <ul className={s.rows}>
            {read.classes.map(({ cls, students, assignments }) => {
              const n = students.length;
              const went = students.filter((p) => p.week.answered > 0).length;
              const due = assignments.filter((a) => a.due_on < day);
              const doneShare =
                due.length && n ? due.reduce((x, a) => x + a.done, 0) / (due.length * n) : null;
              return (
                <li key={cls.id}>
                  <Link href={`/school/classes/${cls.id}`} className={`${s.row} ${s.plain}`}>
                    <span className={s.rowText}>
                      <b>{cls.name}</b>
                      <small className={!cls.teacherName ? s.late : undefined}>
                        {cls.teacherName ?? "No teacher"}. {n} {n === 1 ? "student" : "students"}
                        {doneShare !== null
                          ? `. ${Math.round(doneShare * 100)}% of past homework finished`
                          : ""}
                      </small>
                      {n > 0 && (
                        <Bar value={went / n} label={`${went} of ${n} practiced this week`} />
                      )}
                    </span>
                    <span className={s.rowEnd}>
                      {n > 0 ? `${went} of ${n} this week` : ""}
                      <Chevron />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty art="classes" title="No classes yet">
            Teachers make classes from Classes. Each shows here with how many practiced.
          </Empty>
        )}
      </section>
    </div>
  );
}
