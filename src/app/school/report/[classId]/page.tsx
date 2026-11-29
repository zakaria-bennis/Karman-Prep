/*
 * A class report on one sheet: for a principal, a department meeting or a parents' night. This week's
 * practice, the class on the 72 skills, each student, and the homework. Opens to print or save as PDF;
 * only the school's staff can open it.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { portalFontVars } from "@/components/portal/fonts";
import { classForMember, requireSchoolContext } from "@/lib/school/access";
import { classMap } from "@/lib/school/insights";
import { loadClasses } from "@/lib/school/roster";
import { formatLongDate } from "@/lib/school/terms";
import { PrintBar } from "../../_portal/PrintBar";
import { ago, due, today } from "../../_portal/dates";
import r from "../../_portal/report.module.css";

export const metadata: Metadata = { title: "Class report" };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ReportPage({ params }: { params: Promise<{ classId: string }> }) {
  const ctx = await requireSchoolContext();
  const { classId } = await params;
  if (!UUID.test(classId)) notFound();
  const cls = await classForMember(ctx, classId);
  if (!cls) notFound();
  const now = new Date();
  const read = await loadClasses(ctx.school.id, [cls], now);
  const { students, assignments } = read.classes[0];
  const n = students.length;
  const went = students.filter((p) => p.week.answered > 0).length;
  const questions = students.reduce((x, p) => x + p.week.answered, 0);
  const right = students.reduce((x, p) => x + p.week.right, 0);
  const day = today(now);
  const pastDue = assignments.filter((a) => a.due_on < day);
  const hwShare =
    pastDue.length && n
      ? Math.round((pastDue.reduce((x, a) => x + a.done, 0) / (pastDue.length * n)) * 100)
      : null;
  const map = classMap(students);
  return (
    <div className={`${portalFontVars} ${r.paper}`}>
      <PrintBar back={`/school/classes/${cls.id}`} />
      <article className={r.sheet}>
        <header className={r.top}>
          <div>
            <span className={r.word}>Karman</span>
            <h1>{cls.name}</h1>
            <p>
              {ctx.school.name}
              {cls.teacherName ? `. ${cls.teacherName}` : ""}
            </p>
          </div>
          <p>{formatLongDate(now.toISOString())}</p>
        </header>

        <section className={r.glance} aria-label="This week">
          <div>
            <b>{n}</b>
            <span>Students</span>
          </div>
          <div>
            <b>
              {went} of {n}
            </b>
            <span>Practiced this week</span>
          </div>
          <div>
            <b>{questions}</b>
            <span>Questions this week</span>
          </div>
          <div>
            <b>{questions ? `${Math.round((right / questions) * 100)}%` : "None"}</b>
            <span>Right this week</span>
          </div>
          <div>
            <b>{hwShare === null ? "None due" : `${hwShare}%`}</b>
            <span>Past homework finished</span>
          </div>
        </section>

        <section>
          <h2>The class on the 72 skills</h2>
          <div className={r.map} style={{ marginTop: 10 }}>
            {map.map((d) => (
              <div key={d.id} className={r.mapRow}>
                <span>{d.label}</span>
                <span className={r.cells}>
                  {d.skills.map((k) => (
                    <i key={k.id} data-step={Math.round(k.mean * 2)} title={k.name} />
                  ))}
                </span>
              </div>
            ))}
          </div>
          <p className={r.foot} style={{ marginTop: 8 }}>
            Each square is a skill. Darker green means more of the class is at Understanding or
            Proficient.
          </p>
        </section>

        <section>
          <h2>Students</h2>
          <div className={r.scroll}>
            <table className={r.table}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Last practiced</th>
                  <th>This week</th>
                  <th>Right</th>
                  <th>Skills at Understanding or above</th>
                  <th>Homework finished</th>
                  <th>Last full-length</th>
                </tr>
              </thead>
              <tbody>
                {students.map((p) => {
                  const strong = p.domains.reduce(
                    (x, d) => x + d.skills.filter((k) => k.level >= 2).length,
                    0
                  );
                  const last = [...p.exams]
                    .reverse()
                    .find((e) => e.completedAt && e.total !== null);
                  return (
                    <tr key={p.seatId}>
                      <td>{p.name}</td>
                      <td>{ago(p.lastPracticedAt, now)}</td>
                      <td>{p.week.answered}</td>
                      <td>
                        {p.week.answered
                          ? `${Math.round((p.week.right / p.week.answered) * 100)}%`
                          : ""}
                      </td>
                      <td>{strong} of 72</td>
                      <td>
                        {Object.values(p.done).filter(Boolean).length} of {assignments.length}
                      </td>
                      <td>{last?.total ?? ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {assignments.length > 0 && (
          <section>
            <h2>Homework</h2>
            <div className={r.scroll}>
              <table className={r.table}>
                <thead>
                  <tr>
                    <th>Work</th>
                    <th>Due</th>
                    <th>Finished</th>
                  </tr>
                </thead>
                <tbody>
                  {assignments.map((a) => (
                    <tr key={a.id}>
                      <td>{a.title}</td>
                      <td>{due(a.due_on, now).replace(/^(Was due|Due) /, "")}</td>
                      <td>
                        {a.done} of {n}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <p className={r.foot}>
          From students&apos; practice on Karman. Full-length scores are Karman practice tests, not
          official SAT scores.
        </p>
      </article>
    </div>
  );
}
