/*
 * School: the picture for a principal, in two modules. Practiced: who practiced this week (the kit's
 * ring) beside the last eight weeks (its bars), with the latest month's practice-test average as one
 * number. Classes: each class side by side. Admins only.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { requireSchoolAdmin, visibleClasses } from "@/lib/school/access";
import { examMonths, weeklySeries } from "@/lib/school/insights";
import { loadClasses } from "@/lib/school/roster";
import { outOf, pct } from "@/components/portal-kit/format";
import { DayBars, Empty, Meter, Panel, Ring, Stat } from "@/components/portal-kit/kit";
import { Art, Chevron, Head, shareTone } from "../../_portal/bits";
import { ON_SKY } from "../../_portal/btn";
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
  const latest = months[months.length - 1];
  const share = all.length ? active / all.length : 0;

  return (
    <div className={s.page}>
      <Head
        title="School"
        actions={
          <>
            <Link className={ON_SKY} href="/school/teachers">
              <SchoolIcon name="teachers" size={20} />
              Teachers
            </Link>
            <Link className={ON_SKY} href="/school/billing">
              <SchoolIcon name="billing" size={20} />
              Billing
            </Link>
          </>
        }
      />
      <div className={s.duo}>
        <Panel title="Practiced" className={s.module}>
          {all.length ? (
            <>
              <div className={s.beside}>
                <Ring
                  value={share}
                  label={`${outOf(active, all.length)} students practiced this week`}
                  tone={shareTone(share)}
                >
                  <b>
                    {active}
                    <small> of {all.length}</small>
                  </b>
                  this week
                </Ring>
                <DayBars
                  tall
                  label="Students who practiced, each week for eight weeks"
                  bars={weeks.map((w, i) => ({
                    // a date under every other bar, so they never touch on a phone
                    name: (weeks.length - 1 - i) % 2 ? "" : short(w.start),
                    value: w.active,
                  }))}
                />
              </div>
              {latest && (
                <div className={s.moduleFoot}>
                  <Stat
                    value={latest.average}
                    label={`Practice test average, ${MONTH(latest.month)}. Not official scores.`}
                  />
                </div>
              )}
            </>
          ) : (
            <Empty art={<Art name="chart" />} title="No students yet" />
          )}
        </Panel>

        <Panel
          title="Classes"
          action={<span className={s.count}>{classes.length}</span>}
          className={s.module}
        >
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
                            ? `. ${pct(doneShare)} of past homework finished`
                            : ""}
                        </small>
                        {n > 0 && (
                          <Meter value={went / n} label={`${outOf(went, n)} practiced this week`} />
                        )}
                      </span>
                      <span className={s.rowEnd}>
                        {n > 0 ? `${outOf(went, n)} this week` : ""}
                        <Chevron />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty art={<Art name="classes" />} title="No classes yet">
              Teachers make classes from Classes. Each shows here with how many practiced.
            </Empty>
          )}
        </Panel>
      </div>
    </div>
  );
}
