/*
 * School: the picture for a principal. Seats in use, who practiced this week, practice by week,
 * full-length scores by month, and each class side by side. Admins only.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { requireSchoolAdmin, visibleClasses } from "@/lib/school/access";
import { examMonths, weeklySeries } from "@/lib/school/insights";
import { loadClasses } from "@/lib/school/roster";
import { Bars } from "../../_portal/Chart";
import { BigRing } from "../../_portal/BigRing";
import { Bar, Chevron, Empty, Head } from "../../_portal/bits";
import { short, today } from "../../_portal/dates";
import { SchoolIcon } from "../../_portal/icons";
import s from "../../_portal/school.module.css";

export const metadata: Metadata = { title: "School" };

const MONTH = (m: string) =>
  new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });

export default async function OverviewPage() {
  const ctx = await requireSchoolAdmin();
  const now = new Date();
  const classes = await visibleClasses(ctx);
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

  return (
    <div className={s.page}>
      <Head
        title="School"
        actions={
          <>
            <Link className={s.ghost} href="/school/teachers">
              <SchoolIcon name="teachers" size={20} />
              Teachers
            </Link>
            <Link className={s.ghost} href="/school/billing">
              <SchoolIcon name="billing" size={20} />
              Billing
            </Link>
          </>
        }
      />
      <div className={s.trio}>
        <section className={`${s.glass} ${s.module}`}>
          <h2>Practiced</h2>
          <BigRing value={active} of={all.length} label="students this week" />
        </section>
        <section className={`${s.glass} ${s.module}`}>
          <h2>By week</h2>
          {all.length ? (
            <Bars
              label="Students who practiced, each week for eight weeks"
              points={weeks.map((w) => ({ key: w.start, label: short(w.start), value: w.active }))}
            />
          ) : (
            <Empty art="chart" title="No students yet" />
          )}
        </section>
        <section className={`${s.glass} ${s.module}`}>
          <h2>Scores</h2>
          {months.length ? (
            <>
              <Bars
                label="Average full-length practice score by month"
                points={months
                  .slice(-6)
                  .map((m) => ({ key: m.month, label: MONTH(m.month), value: m.average }))}
              />
              <p className={s.note}>Karman practice tests, not official scores.</p>
            </>
          ) : (
            <Empty art="chart" title="No tests yet">
              Full-length practice scores show here by month.
            </Empty>
          )}
        </section>
      </div>

      <section className={`${s.glass} ${s.module} ${s.short}`}>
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
