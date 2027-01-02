/*
 * A class report on one sheet: for a principal, a department meeting or a parents' night. This week's
 * practice, the class on every skill, each student, and the homework. Opens to print or save as PDF;
 * only the school's staff can open it. It is paper, so it keeps its own print styles, but it speaks
 * the portals' language: the four level names, their three greens, and the kit's number formats.
 * A closed class shows its results as they stood when it closed: nothing its students did after.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { portalFontVars } from "@/components/portal/fonts";
import { KarmanLogo } from "@/components/shared/KarmanLogo";
import { count, outOf, pct } from "@/components/portal-kit/format";
import { LEVELS } from "@/app/dashboard/student/_portal/skills72";
import { classForMember, closedClasses, requireSchoolContext } from "@/lib/school/access";
import { classMap } from "@/lib/school/insights";
import { plainTitle } from "@/lib/school/piece";
import { loadClasses } from "@/lib/school/roster";
import { formatLongDate } from "@/lib/school/terms";
import { PrintBar } from "../../_portal/PrintBar";
import { ReportTable } from "../../_portal/ReportTable";
import { classLevel } from "../../_portal/classLevel";
import { classTitle } from "../../_portal/classTitle";
import { ago, short, today } from "../../_portal/dates";
import { isUuid } from "../../_portal/uuid";
import r from "../../_portal/report.module.css";
import { SKILLS72 } from "@/lib/skills/ids72";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ classId: string }>;
}): Promise<Metadata> {
  const name = await classTitle(params);
  return { title: name ? `${name} report` : "Class report" };
}
export const dynamic = "force-dynamic";

export default async function ReportPage({ params }: { params: Promise<{ classId: string }> }) {
  const ctx = await requireSchoolContext();
  const { classId } = await params;
  if (!isUuid(classId)) notFound();
  const cls =
    (await classForMember(ctx, classId)) ??
    (await closedClasses(ctx)).find((c) => c.id === classId);
  if (!cls) notFound();
  const now = new Date();
  const read = await loadClasses(ctx.school.id, [cls], now);
  const end = cls.closedAt ? Date.parse(cls.closedAt) : null;
  const inTime = (at: string | null) => !!at && (!end || Date.parse(at) <= end);
  const students = [...read.classes[0].students].sort((a, b) => a.name.localeCompare(b.name));
  const assignments = read.classes[0].assignments.map((a) => ({
    ...a,
    done: students.filter((p) => inTime(p.done[a.id] ?? null)).length,
  }));
  const n = students.length;
  const went = students.filter((p) => p.week.answered > 0).length;
  const questions = students.reduce((x, p) => x + p.week.answered, 0);
  const right = students.reduce((x, p) => x + p.week.right, 0);
  const day = today(now);
  const pastDue = assignments.filter((a) => a.due_on < day);
  // of everyone each piece was for: some went to a few students only
  const asked = pastDue.reduce((x, a) => x + a.of, 0);
  const hwShare = asked ? pastDue.reduce((x, a) => x + a.done, 0) / asked : null;
  const map = classMap(students);
  return (
    <div className={`${portalFontVars} ${r.paper}`}>
      <PrintBar
        back={end ? "/school/classes" : `/school/classes/${cls.id}`}
        to={end ? "Classes" : "the class"}
      />
      <article className={r.sheet}>
        <header className={r.top}>
          <div>
            <KarmanLogo tone="light" className={r.word} />
            <h1>{cls.name}</h1>
            <p>
              {ctx.school.name}
              {cls.teacherName ? `, ${cls.teacherName}` : ""}
            </p>
          </div>
          <p>{end ? `Closed ${formatLongDate(today(new Date(end)))}` : formatLongDate(day)}</p>
        </header>

        {n === 0 && <p>{end ? "No students were in this class." : "No students yet."}</p>}

        {!end && n > 0 && (
          <section className={r.glance} aria-label="This week">
            <div>
              <b>{count(n)}</b>
              <span>Students</span>
            </div>
            <div>
              <b>{outOf(went, n)}</b>
              <span>Practiced this week</span>
            </div>
            <div>
              <b>{count(questions)}</b>
              <span>Questions this week</span>
            </div>
            <div>
              <b>{questions ? pct(right / questions) : "None"}</b>
              <span>Right this week</span>
            </div>
            <div>
              <b>{hwShare === null ? "None due" : pct(hwShare)}</b>
              <span>Past homework finished</span>
            </div>
          </section>
        )}

        {!end && n > 0 && (
          <section>
            <h2>The class on the {SKILLS72.length} skills</h2>
            <div className={r.map} style={{ marginTop: 10 }}>
              {map.map((d) => (
                <div key={d.id} className={r.mapRow}>
                  <span>{d.label}</span>
                  <span className={r.cells}>
                    {d.skills.map((k) => {
                      const level = classLevel(k.counts);
                      return (
                        <i key={k.id} data-level={level} title={`${k.name}: ${LEVELS[level]}`} />
                      );
                    })}
                  </span>
                </div>
              ))}
            </div>
            <p className={`${r.foot} ${r.key}`} style={{ marginTop: 8 }}>
              {LEVELS.map((name, level) => (
                <span key={name} className={r.cells}>
                  <i data-level={level} />
                  {name}
                </span>
              ))}
            </p>
            <p className={r.foot} style={{ marginTop: 4 }}>
              Each square is a skill, at the level most of the class is at.
            </p>
          </section>
        )}

        {n > 0 && (
          <section>
            <h2>Students</h2>
            <ReportTable
              columns={[
                { label: "Name" },
                ...(end
                  ? []
                  : [
                      { label: "Last practiced", number: true },
                      { label: "This week", number: true },
                      { label: "Right", number: true },
                      { label: "Skills at Silver or above", number: true },
                    ]),
                { label: "Homework finished", number: true },
                { label: "Last full-length", number: true },
              ]}
              rows={students.map((p) => {
                const strong = p.domains.reduce(
                  (x, d) => x + d.skills.filter((k) => k.level >= 2).length,
                  0
                );
                const last = p.scored.filter((e) => inTime(e.at)).at(-1);
                const finished = Object.values(p.done).filter(inTime).length;
                const given = Object.keys(p.done).length;
                const share = p.week.answered ? p.week.right / p.week.answered : null;
                return {
                  id: p.seatId,
                  cells: [
                    { text: p.name, by: p.name },
                    ...(end
                      ? []
                      : [
                          {
                            text: ago(p.lastPracticedAt, now),
                            by: p.lastPracticedAt ? Date.parse(p.lastPracticedAt) : null,
                          },
                          { text: count(p.week.answered), by: p.week.answered },
                          { text: share === null ? "" : pct(share), by: share },
                          { text: outOf(strong, SKILLS72.length), by: strong },
                        ]),
                    {
                      text: outOf(finished, given),
                      by: given ? finished / given : null,
                      bare: given === 0,
                    },
                    { text: last ? String(last.total) : "", by: last?.total ?? null },
                  ],
                };
              })}
            />
          </section>
        )}

        {n > 0 && assignments.length > 0 && (
          <section>
            <h2>Homework</h2>
            <ReportTable
              columns={[
                { label: "Work" },
                { label: "Due", number: true },
                { label: "Finished", number: true },
              ]}
              rows={assignments.map((a) => ({
                id: a.id,
                cells: [
                  { text: plainTitle(a.title), by: plainTitle(a.title) },
                  { text: short(a.due_on, day), by: Date.parse(a.due_on) },
                  { text: outOf(a.done, a.of), by: a.of ? a.done / a.of : null },
                ],
              }))}
            />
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
