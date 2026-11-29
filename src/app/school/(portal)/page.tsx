/*
 * Today: a teacher's ten seconds. Across their classes: how many practiced this week, who is stuck and
 * on what, who has gone quiet (with one nudge for all of them), what is due, and for each class the
 * one skill to assign next, in one tap. School admins see every class of the school.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { requireSchoolContext } from "@/lib/school/access";
import type { RosterStudent } from "@/lib/school/roster";
import { AssignButton, NewClass, NudgeButton, QuickAssign } from "../_portal/Buttons";
import { Bar, Chevron, Empty, Head, Stat, Who } from "../_portal/bits";
import { agoIn, due, inDays, today } from "../_portal/dates";
import {
  DOMAIN_LIST,
  EXAM_NOTE,
  assignClasses,
  loadMine,
  suggestionFor,
  why,
} from "../_portal/load";
import s from "../_portal/school.module.css";

export const metadata: Metadata = { title: "Today" };

export default async function TodayPage() {
  const ctx = await requireSchoolContext();
  const now = new Date();
  const read = await loadMine(ctx, now);
  const views = read.classes;

  if (!views.length)
    return (
      <div className={s.page}>
        <Head title="Today" />
        <section className={`${s.glass} ${s.roomy}`}>
          <Empty art="classes" title="Make your first class" action={<NewClass />}>
            Each class gets a join code. Students sign in with it and get their own Practice plan at
            once.
          </Empty>
        </section>
      </div>
    );

  // a student in two of my classes counts once
  const people = new Map<string, RosterStudent & { classId: string; className: string }>();
  for (const v of views)
    for (const st of v.students)
      if (!people.has(st.userId))
        people.set(st.userId, { ...st, classId: v.cls.id, className: v.cls.name });
  const all = [...people.values()];
  // classes made, nobody in them yet: the one job is getting students in
  if (!all.length)
    return (
      <div className={s.page}>
        <Head title="Today" />
        <section className={`${s.glass} ${s.roomy}`}>
          <Empty art="people" title="Fill your classes">
            Put a class&apos;s code on the board. Students sign in, type it, and they&apos;re in
            with a Practice plan of their own.
          </Empty>
          <ul className={s.rows}>
            {views.map((v) => (
              <li key={v.cls.id}>
                <Link href={`/school/board/${v.cls.id}`} className={`${s.row} ${s.plain}`}>
                  <span className={s.rowText}>
                    <b>{v.cls.name}</b>
                    <small>Show code {v.cls.joinCode} on the board</small>
                  </span>
                  <span className={s.rowEnd}>
                    {v.cls.joinCode}
                    <Chevron />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    );
  const practiced = all.filter((p) => p.week.answered > 0).length;
  const questions = all.reduce((n, p) => n + p.week.answered, 0);
  const right = all.reduce((n, p) => n + p.week.right, 0);
  const stuck = all.filter((p) => p.need === "stuck");
  const day = today(now);
  const soon = views
    .flatMap((v) => v.assignments.map((a) => ({ a, v })))
    .filter(({ a }) => a.due_on >= inDays(-3, now) && a.due_on <= inDays(4, now))
    .sort((x, y) => x.a.due_on.localeCompare(y.a.due_on));
  const assign = assignClasses(read, now);

  return (
    <div className={s.page}>
      <Head
        title="Today"
        actions={
          <AssignButton
            classes={assign}
            domains={DOMAIN_LIST}
            picked={views.length === 1 ? [views[0].cls.id] : []}
            examNote={EXAM_NOTE}
          />
        }
      />

      <section className={`${s.glass} ${s.roomy}`} aria-label="This week">
        <div className={s.glance}>
          <Stat value={practiced} unit={`of ${all.length}`} label="Practiced this week" />
          <Stat value={questions.toLocaleString("en-US")} label="Questions this week" />
          <Stat
            value={questions ? Math.round((right / questions) * 100) : "None"}
            unit={questions ? "%" : undefined}
            label="Right this week"
          />
          <Stat
            value={stuck.length}
            label={stuck.length === 1 ? "Student stuck" : "Students stuck"}
          />
        </div>
      </section>

      <div className={s.cols}>
        <div className={s.stack}>
          <section className={s.glass}>
            <h2>
              Stuck <span className={s.count}>{stuck.length}</span>
            </h2>
            {stuck.length ? (
              <ul className={s.rows}>
                {stuck.map((p) => (
                  <li key={p.userId}>
                    <Link
                      href={`/school/classes/${p.classId}?student=${p.seatId}`}
                      className={s.row}
                    >
                      <Who name={p.name} need="stuck" />
                      <span className={s.rowText}>
                        <b>{p.name}</b>
                        <small>
                          {p.stuck!.name}. {p.stuck!.right} of {p.stuck!.total} right
                        </small>
                      </span>
                      <span className={s.rowEnd}>
                        {views.length > 1 && p.className}
                        <Chevron />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty art="calm" title="Nobody is stuck">
                A student shows here when they miss one skill again and again.
              </Empty>
            )}
          </section>

          <section className={s.glass}>
            <h2>
              Quiet this week{" "}
              <span className={s.count}>
                {all.filter((p) => p.need === "idle" || p.need === "new").length}
              </span>
            </h2>
            {views.some((v) => v.students.some((p) => p.need === "idle" || p.need === "new")) ? (
              <div className={s.stack}>
                {views.map((v) => {
                  const quiet = v.students.filter((p) => p.need === "idle" || p.need === "new");
                  if (!quiet.length) return null;
                  const nudgeable = quiet.filter(
                    (p) => !p.nudgedAt || Date.parse(p.nudgedAt) < now.getTime() - 20 * 3600_000
                  );
                  return (
                    <div key={v.cls.id} className={s.stack}>
                      <ul className={s.rows}>
                        {quiet.map((p) => (
                          <li key={p.seatId}>
                            <Link
                              href={`/school/classes/${v.cls.id}?student=${p.seatId}`}
                              className={s.row}
                            >
                              <Who name={p.name} need={p.need} />
                              <span className={s.rowText}>
                                <b>{p.name}</b>
                                <small>
                                  {p.need === "new"
                                    ? "Joined, not started yet"
                                    : `Last practiced ${agoIn(p.lastPracticedAt, now)}`}
                                  {p.nudgedAt ? `. Nudged ${agoIn(p.nudgedAt, now)}` : ""}
                                </small>
                              </span>
                              <span className={s.rowEnd}>{views.length > 1 && v.cls.name}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                      <div>
                        <NudgeButton
                          classId={v.cls.id}
                          seatIds={nudgeable.map((p) => p.seatId)}
                          label={
                            nudgeable.length
                              ? `Nudge ${nudgeable.length === 1 ? nudgeable[0].firstName : `all ${nudgeable.length}`}${views.length > 1 ? ` in ${v.cls.name}` : ""}`
                              : "Nudged today"
                          }
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty art="calm" title="Everyone practiced">
                Students who go seven days without practice show here, ready for a nudge.
              </Empty>
            )}
          </section>
        </div>

        <div className={s.stack}>
          <section className={s.glass}>
            <h2>Next up</h2>
            <ul className={s.stack}>
              {views.map((v) => {
                const sg = suggestionFor(v, read, now);
                const n = v.students.length;
                const went = v.students.filter((p) => p.week.answered > 0).length;
                return (
                  <li key={v.cls.id} className={s.stack}>
                    <Link href={`/school/classes/${v.cls.id}`} className={`${s.row} ${s.plain}`}>
                      <span className={s.rowText}>
                        <b>{v.cls.name}</b>
                        <small>
                          {n ? `${went} of ${n} practiced this week` : "No students yet"}
                        </small>
                      </span>
                      <span className={s.rowEnd}>
                        <Chevron />
                      </span>
                    </Link>
                    {n > 0 && (
                      <Bar value={went / n} label={`${went} of ${n} practiced this week`} />
                    )}
                    {sg ? (
                      <div className={s.stack}>
                        <p className={s.note}>
                          Weakest skill: {sg.name}. {why(sg, n)}.
                        </p>
                        <div>
                          <QuickAssign
                            classId={v.cls.id}
                            skillId={sg.skillId}
                            name={sg.name}
                            dueOn={inDays(7, now)}
                          />
                        </div>
                      </div>
                    ) : (
                      <p className={s.note}>
                        {n
                          ? "Once they practice, the skill to assign next shows here."
                          : `Share code ${v.cls.joinCode} to fill the class.`}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section className={s.glass}>
            <h2>Due soon</h2>
            {soon.length ? (
              <ul className={s.rows}>
                {soon.map(({ a, v }) => {
                  const n = v.students.length;
                  const late = a.due_on < day && a.done < n;
                  return (
                    <li key={a.id}>
                      <Link href={`/school/homework/${a.id}`} className={`${s.row} ${s.plain}`}>
                        <span className={s.rowText}>
                          <b>{a.title}</b>
                          <small className={late ? s.late : undefined}>
                            {due(a.due_on, now)}
                            {views.length > 1 ? `. ${v.cls.name}` : ""}
                          </small>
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
              <Empty art="homework" title="Nothing due this week">
                Work you assign shows here with how many finished.
              </Empty>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
