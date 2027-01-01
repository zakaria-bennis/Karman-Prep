/*
 * The class board, for a projector: the join code, or the homework and tests that are out, filling with
 * names as students finish (Board.tsx). It opens on what fits the moment: a test someone is taking,
 * else what the link asked for, else the code. A link from Today shows one question to teach with
 * (BoardQuestion.tsx) and nothing else. No menu; "Close" goes back.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { classForMember, requireSchoolContext } from "@/lib/school/access";
import { questionForBoard } from "@/lib/school/lesson-question";
import { dueWords, namesApart } from "@/lib/school/piece";
import { qr, qrPath } from "@/lib/school/qr";
import { loadClasses, type ClassAssignment } from "@/lib/school/roster";
import { Board, type BoardPiece } from "../../_portal/Board";
import { BoardQuestion } from "../../_portal/BoardQuestion";
import BoardFrame from "../../_portal/BoardFrame";
import { boardNames, testBoard } from "../../_portal/board-rows";
import { classTitle } from "../../_portal/classTitle";
import { today as dayToday } from "../../_portal/dates";
import { isOver, joinLink, siteHost } from "../../_portal/load";
import { isUuid } from "../../_portal/uuid";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ classId: string }>;
}): Promise<Metadata> {
  const name = await classTitle(params);
  return { title: name ? `${name} board` : "Board" };
}
export const dynamic = "force-dynamic";

export default async function BoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ classId: string }>;
  searchParams: Promise<{ show?: string; question?: string; from?: string }>;
}) {
  const ctx = await requireSchoolContext();
  const [{ classId }, { show, question, from }] = await Promise.all([params, searchParams]);
  if (!isUuid(classId)) notFound();
  const cls = await classForMember(ctx, classId);
  if (!cls) notFound();
  const now = new Date();
  const view = (await loadClasses(ctx.school.id, [cls], now)).classes[0];
  if (question) {
    if (!isUuid(question) || (from && !isUuid(from))) notFound();
    const q = await questionForBoard(view, question, from ?? null);
    if (!q) notFound();
    return (
      <BoardFrame back="/school">
        <BoardQuestion name={cls.name} q={q} />
      </BoardFrame>
    );
  }
  const today = dayToday(now);
  const names = boardNames(view.students.map((p) => p.name));
  const nameOf = new Map(view.students.map((p, i) => [p.seatId, names[i]]));
  const named = (p: { seatId: string }) => ({ seatId: p.seatId, name: nameOf.get(p.seatId)! });

  // what is out, soonest first; a piece a link asks for is there even once it is past
  const open = view.assignments
    .filter((a) => a.due_on >= today || a.id === show)
    .sort(
      (a, b) => Number(b.id === show) - Number(a.id === show) || a.due_on.localeCompare(b.due_on)
    );
  const apart = namesApart(open);
  const piece = (a: ClassAssignment): BoardPiece => {
    const theirs = view.students.filter((p) => a.id in p.done);
    const due = dueWords(a.due_on, today);
    const title = apart.get(a.id)!.replace(/^Area quiz: /, "");
    return {
      id: a.id,
      title,
      tab: a.kind === "full_length_test" ? "Test" : title.replace(/ \(.*$/, ""),
      due: due[0].toUpperCase() + due.slice(1),
      of: a.of,
      done: theirs
        .filter((p) => p.done[a.id])
        .sort((x, y) => x.done[a.id]!.localeCompare(y.done[a.id]!))
        .map(named),
      test:
        a.kind === "full_length_test"
          ? testBoard(theirs, a.created_at, now).map((r) => ({ ...r, ...named(r) }))
          : null,
    };
  };
  const pieces = open.map(piece);
  const live = pieces.find((x) => x.test?.some((r) => r.state === "going"));
  const code = qr(joinLink(cls.joinCode));

  return (
    <BoardFrame back={show ? `/school/homework/${show}` : `/school/classes/${cls.id}`}>
      <Board
        name={cls.name}
        code={cls.joinCode}
        host={siteHost()}
        over={isOver(ctx, now)}
        square={code && { path: qrPath(code), size: code.length }}
        students={view.students.map(named)}
        pieces={pieces}
        first={pieces.some((x) => x.id === show) ? show! : (live?.id ?? "join")}
      />
    </BoardFrame>
  );
}
