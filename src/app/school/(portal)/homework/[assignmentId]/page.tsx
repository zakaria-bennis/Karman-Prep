/*
 * One assignment: who has done it, and what they missed, down to the question. How many are done and
 * the one nudge down the left; on the right the questions the class missed, the most missed first, who
 * is done with each of their answers, and who is not yet. A full-length test shows the class by Domain
 * and its scores instead: a test's questions are never shown.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { requireSchoolContext, visibleClasses } from "@/lib/school/access";
import { untypedAdmin } from "@/lib/school/db";
import { dueWords, plainTitle } from "@/lib/school/piece";
import { loadReview, loadTestReview } from "@/lib/school/review";
import { loadClasses } from "@/lib/school/roster";
import { count, outOf } from "@/components/portal-kit/format";
import { Panel, Ring } from "@/components/portal-kit/kit";
import { AssignmentTools } from "../../../_portal/AssignmentTools";
import { BoardRefresh } from "../../../_portal/BoardRefresh";
import { NudgeButton } from "../../../_portal/Nudge";
import { Review, type Doer } from "../../../_portal/Review";
import { testBoard } from "../../../_portal/board-rows";
import { Way } from "../../../_portal/Way";
import { Head } from "../../../_portal/bits";
import { ON_SKY } from "../../../_portal/btn";
import { agoIn, today } from "../../../_portal/dates";
import { isShared } from "@/lib/school/homework";
import { canNudge } from "../../../_portal/load";
import { isUuid } from "../../../_portal/uuid";
import h from "../../../_portal/homework.module.css";
import s from "../../../_portal/school.module.css";

/** Which class it is for, and its name: read once for the page and its title. */
const assignmentRow = cache(
  async (
    schoolId: string,
    assignmentId: string
  ): Promise<{ class_id: string; title: string } | null> => {
    if (!isUuid(assignmentId)) return null;
    const { data, error } = await untypedAdmin()
      .from("school_assignments")
      .select("class_id, title")
      .eq("id", assignmentId)
      .eq("school_id", schoolId)
      .is("cancelled_at", null)
      .maybeSingle();
    if (error) throw error;
    return data as { class_id: string; title: string } | null;
  }
);

/** The homework by its name, for a class this member may see. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}): Promise<Metadata> {
  const ctx = await requireSchoolContext();
  const row = await assignmentRow(ctx.school.id, (await params).assignmentId);
  const theirs = row && (await visibleClasses(ctx)).some((c) => c.id === row.class_id);
  return { title: theirs ? plainTitle(row.title) : "Homework" };
}

export default async function AssignmentPage({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  const ctx = await requireSchoolContext();
  const { assignmentId } = await params;
  const row = await assignmentRow(ctx.school.id, assignmentId);
  if (!row) notFound();
  const cls = (await visibleClasses(ctx)).find((c) => c.id === row.class_id);
  if (!cls) notFound();
  const now = new Date();
  const view = (await loadClasses(ctx.school.id, [cls], now)).classes[0];
  const a = view.assignments.find((x) => x.id === assignmentId);
  if (!a) notFound();

  const theirs = view.students
    .filter((p) => a.id in p.done)
    .sort((x, y) => x.name.localeCompare(y.name));
  const test = a.kind === "full_length_test";
  const [review, scores] = await Promise.all([loadReview(a, theirs), loadTestReview(a, theirs)]);
  const marks = new Map(review.students.map((x) => [x.seatId, x]));
  const score = new Map(scores.students.map((x) => [x.seatId, x]));
  const board = test ? testBoard(theirs, a.created_at, now) : [];
  const begun = new Set(
    test
      ? board.filter((r) => r.state === "going" || r.state === "stopped").map((r) => r.seatId)
      : review.started
  );
  const doers: Doer[] = theirs.map((p) => {
    const at = p.done[a.id];
    const m = marks.get(p.seatId);
    const t = score.get(p.seatId);
    return {
      seatId: p.seatId,
      name: p.name,
      firstName: p.firstName,
      done: Boolean(at),
      line: at
        ? `Done ${agoIn(at, now)}`
        : begun.has(p.seatId)
          ? "Started"
          : p.nudgedAt
            ? `Nudged ${agoIn(p.nudgedAt, now)}`
            : p.lastPracticedAt
              ? `Practiced ${agoIn(p.lastPracticedAt, now)}`
              : "Not started",
      right: m?.right ?? null,
      marks: m?.marks ?? [],
      score: t ? { total: t.total, reading: t.reading, math: t.math } : null,
    };
  });
  const waiting = theirs.filter((p) => !p.done[a.id]);
  const nudge = waiting.filter((p) => canNudge(p.nudgedAt, now)).map((p) => p.seatId);
  const day = today(now);
  const late = a.due_on < day && waiting.length > 0;
  const due = dueWords(a.due_on, day);

  return (
    <div className={s.page}>
      <Head
        under
        title={plainTitle(a.title)}
        back={{ href: "/school/homework", label: "Homework" }}
        actions={
          <Way className={ON_SKY} href={`/school/board/${cls.id}?show=${a.id}`}>
            Board
          </Way>
        }
      />
      {board.some((r) => r.state === "going") && <BoardRefresh />}
      <div className={h.one}>
        <Panel label="How many are done" className={h.side}>
          <Ring
            value={a.of ? a.done / a.of : 0}
            label={`${outOf(a.done, a.of)} done, ${due}`}
            tone={late ? "late" : undefined}
          >
            <b data-long={a.of > 99 || undefined}>
              {a.done}
              <small> of {a.of}</small>
            </b>
            done
          </Ring>
          <p className={h.due} data-late={late || undefined}>
            {due[0].toUpperCase() + due.slice(1)}
          </p>
          {!test && (
            <p className={h.sort}>
              {isShared(a)
                ? "Same questions for everyone"
                : "Each student gets their own questions"}
            </p>
          )}
          <Way href={`/school/classes/${cls.id}`} className={h.class}>
            {cls.name}
          </Way>
          {waiting.length > 0 && (
            <NudgeButton
              tone="go"
              classId={cls.id}
              assignmentId={a.id}
              seatIds={nudge}
              label={
                waiting.length === 1
                  ? `Nudge ${waiting[0].firstName}`
                  : nudge.length < waiting.length
                    ? `Nudge ${count(nudge.length)} more`
                    : `Nudge the ${count(nudge.length)} not done`
              }
              sent={nudge.length ? undefined : "Nudged today"}
            />
          )}
          <AssignmentTools
            assignmentId={a.id}
            title={plainTitle(a.title)}
            dueOn={a.due_on}
            today={day}
            lastDay={ctx.school.until.slice(0, 10)}
          />
        </Panel>
        <Panel label="What happened" className={`${s.reach} ${h.main}`}>
          <Review doers={doers} questions={review.questions} domains={scores.domains} test={test} />
        </Panel>
      </div>
    </div>
  );
}
