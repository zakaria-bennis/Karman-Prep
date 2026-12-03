/*
 * One assignment, in one module: how many finished (the kit's ring) beside who has not, with one nudge
 * for them; the finished are folded underneath. A full-length test also shows its live board while it
 * is live (still open, or someone is mid-test), which keeps itself up to date and can go on the
 * classroom screen.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSchoolContext, visibleClasses } from "@/lib/school/access";
import { untypedAdmin } from "@/lib/school/db";
import { loadClasses } from "@/lib/school/roster";
import { outOf } from "@/components/portal-kit/format";
import { Panel, Ring } from "@/components/portal-kit/kit";
import { NudgeButton } from "../../../_portal/Buttons";
import LiveBoard from "../../../_portal/LiveBoard";
import { testBoard } from "../../../_portal/board";
import { TakeOff } from "../../../_portal/TakeOff";
import { Head, Who } from "../../../_portal/bits";
import { ON_SKY } from "../../../_portal/btn";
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
  const test = a.kind === "full_length_test";
  const board = test && n > 0 ? testBoard(view.students, a.created_at) : [];
  const score = new Map(board.map((r) => [r.seatId, r.total]));
  const open = a.due_on >= today(now);
  const live = board.length > 0 && (open || board.some((r) => r.state === "going"));
  const late = !open && finished.length < n;

  return (
    <div className={s.page}>
      <Head
        title={a.title}
        back={{ href: "/school/homework", label: "Homework" }}
        actions={
          test ? (
            <a className={ON_SKY} href={`/school/board/${cls.id}`}>
              Show on the board
            </a>
          ) : undefined
        }
      />
      <Panel title="Not yet" action={<span className={s.count}>{waiting.length}</span>}>
        <div className={s.beside}>
          <Ring
            value={n ? finished.length / n : 0}
            label={`${outOf(finished.length, n)} finished. ${due(a.due_on, now)}`}
            tone={late ? "late" : undefined}
          >
            <b>
              {finished.length}
              <small> of {n}</small>
            </b>
            finished
          </Ring>
          <div className={s.stack}>
            <p className={late ? `${s.note} ${s.late}` : s.note}>{due(a.due_on, now)}</p>
            {waiting.length ? (
              <>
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
              </>
            ) : (
              <p className={s.note}>
                {n ? "Everyone finished." : "No students in this class yet."}
              </p>
            )}
          </div>
        </div>
        {finished.length > 0 && (
          <details className={s.fold}>
            <summary>
              Finished <span className={s.count}>{finished.length}</span>
            </summary>
            <ul className={s.rows}>
              {finished.map((p) => (
                <li key={p.seatId} className={s.row}>
                  <Who name={p.name} need="steady" />
                  <span className={s.rowText}>
                    <b>{p.name}</b>
                    <small>Finished {agoIn(p.done[a.id], now)}</small>
                  </span>
                  <span className={s.rowEnd}>{score.get(p.seatId) ?? ""}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Panel>

      {live && <LiveBoard rows={board} />}

      <div>
        <TakeOff assignmentId={a.id} />
      </div>
    </div>
  );
}
