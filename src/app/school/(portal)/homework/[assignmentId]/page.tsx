/*
 * One assignment: who finished and who has not, with one nudge for the rest. A full-length test also
 * shows its live board (not started, in progress, finished with the score), which keeps itself up to
 * date while it is open and can go on the classroom screen.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSchoolContext, visibleClasses } from "@/lib/school/access";
import { untypedAdmin } from "@/lib/school/db";
import { loadClasses } from "@/lib/school/roster";
import { NudgeButton } from "../../../_portal/Buttons";
import LiveBoard from "../../../_portal/LiveBoard";
import { testBoard } from "../../../_portal/board";
import { TakeOff } from "../../../_portal/TakeOff";
import { Bar, Head, Stat, Who } from "../../../_portal/bits";
import { agoIn, due, today } from "../../../_portal/dates";
import s from "../../../_portal/school.module.css";

export const metadata: Metadata = { title: "Homework" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AssignmentPage({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  const ctx = await requireSchoolContext();
  const { assignmentId } = await params;
  if (!UUID.test(assignmentId)) notFound();
  const { data: row } = await untypedAdmin()
    .from("school_assignments")
    .select("id, class_id")
    .eq("id", assignmentId)
    .eq("school_id", ctx.school.id)
    .is("cancelled_at", null)
    .maybeSingle();
  if (!row) notFound();
  const cls = (await visibleClasses(ctx)).find((c) => c.id === row.class_id);
  if (!cls) notFound();
  const now = new Date();
  const read = await loadClasses(ctx.school.id, [cls], now);
  const view = read.classes[0];
  const a = view.assignments.find((x) => x.id === assignmentId);
  if (!a) notFound();
  const n = view.students.length;
  const finished = view.students.filter((p) => p.done[a.id]);
  const waiting = view.students.filter((p) => !p.done[a.id]);
  const gap = now.getTime() - 20 * 3600_000;
  const nudgeable = waiting.filter((p) => !p.nudgedAt || Date.parse(p.nudgedAt) < gap);
  const late = a.due_on < today(now);
  const test = a.kind === "full_length_test";

  return (
    <div className={s.page}>
      <Head
        title={a.title}
        back={{ href: "/school/homework", label: "Homework" }}
        actions={
          test ? (
            <a className={s.ghost} href={`/school/board/${cls.id}`}>
              Show on the board
            </a>
          ) : undefined
        }
      />
      <section className={`${s.glass} ${s.roomy}`}>
        <div className={s.glance}>
          <Stat value={finished.length} unit={`of ${n}`} label="Finished" />
          <Stat
            value={due(a.due_on, now).replace(/^(Was due|Due) /, "")}
            label={late ? "Was due" : "Due"}
          />
          <Stat value={cls.name} label="Class" />
        </div>
        <div style={{ marginTop: 16 }}>
          <Bar
            value={n ? finished.length / n : 0}
            label={`${finished.length} of ${n} finished`}
            late={late && waiting.length > 0}
          />
        </div>
      </section>

      {test && n > 0 && <LiveBoard rows={testBoard(view.students, a.created_at)} />}

      <div className={`${s.cols} ${s.even}`}>
        <section className={s.glass}>
          <h2>
            Not yet <span className={s.count}>{waiting.length}</span>
          </h2>
          {waiting.length ? (
            <div className={s.stack}>
              <ul className={s.rows}>
                {waiting.map((p) => (
                  <li key={p.seatId} className={s.row}>
                    <Who name={p.name} need={p.need} />
                    <span className={s.rowText}>
                      <b>{p.name}</b>
                      <small>
                        {p.lastPracticedAt
                          ? `Practiced ${agoIn(p.lastPracticedAt, now)}`
                          : "Not started yet"}
                        {p.nudgedAt ? `. Nudged ${agoIn(p.nudgedAt, now)}` : ""}
                      </small>
                    </span>
                    <span />
                  </li>
                ))}
              </ul>
              <div>
                <NudgeButton
                  classId={cls.id}
                  assignmentId={a.id}
                  seatIds={nudgeable.map((p) => p.seatId)}
                  label={
                    nudgeable.length
                      ? `Nudge ${nudgeable.length === 1 ? nudgeable[0].firstName : `all ${nudgeable.length}`}`
                      : "Nudged today"
                  }
                  tone="go"
                />
              </div>
            </div>
          ) : (
            <p className={s.note}>{n ? "Everyone finished." : "No students in this class yet."}</p>
          )}
        </section>
        <section className={s.glass}>
          <h2>
            Finished <span className={s.count}>{finished.length}</span>
          </h2>
          {finished.length ? (
            <ul className={s.rows}>
              {finished.map((p) => (
                <li key={p.seatId} className={s.row}>
                  <Who name={p.name} need="steady" />
                  <span className={s.rowText}>
                    <b>{p.name}</b>
                    <small>Finished {agoIn(p.done[a.id], now)}</small>
                  </span>
                  <span />
                </li>
              ))}
            </ul>
          ) : (
            <p className={s.note}>Students show here as they finish. Nothing to grade.</p>
          )}
        </section>
      </div>

      <div>
        <TakeOff assignmentId={a.id} />
      </div>
    </div>
  );
}
