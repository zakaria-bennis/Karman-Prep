/*
 * The classroom screen for one class: the join code, huge, with the two steps to get in; and on a test
 * day, the live board of who has started and who has finished. No menu; "Done" goes back to the class.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { classForMember, requireSchoolContext } from "@/lib/school/access";
import { today as dayToday } from "../../_portal/dates";
import { loadClasses } from "@/lib/school/roster";
import BoardFrame from "../../_portal/BoardFrame";
import LiveBoard from "../../_portal/LiveBoard";
import { testBoard } from "../../_portal/board";
import { BoardRefresh } from "../../_portal/BoardRefresh";
import b from "../../_portal/boardPage.module.css";

export const metadata: Metadata = { title: "Board" };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = 86_400_000;

export default async function BoardPage({ params }: { params: Promise<{ classId: string }> }) {
  const ctx = await requireSchoolContext();
  const { classId } = await params;
  if (!UUID.test(classId)) notFound();
  const cls = await classForMember(ctx, classId);
  if (!cls) notFound();
  const now = new Date();
  const read = await loadClasses(ctx.school.id, [cls], now);
  const view = read.classes[0];
  const today = dayToday(now);
  // the latest full-length test still open, or assigned in the last three days
  const test = [...view.assignments]
    .filter(
      (a) =>
        a.kind === "full_length_test" &&
        (a.due_on >= today || Date.parse(a.created_at) > now.getTime() - 3 * DAY)
    )
    .sort((x, y) => y.created_at.localeCompare(x.created_at))[0];
  const host = (process.env.NEXT_PUBLIC_APP_URL || "https://karmanprep.com")
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "");
  const n = view.students.length;
  return (
    <BoardFrame back={`/school/classes/${cls.id}`}>
      <section className={b.join} aria-label="Join this class">
        <h1>{cls.name}</h1>
        <p className={b.code} aria-label={`Join code ${cls.joinCode.split("").join(" ")}`}>
          {cls.joinCode}
        </p>
        <ol className={b.steps}>
          <li>
            <b>1</b>Sign in at {host}
          </li>
          <li>
            <b>2</b>Go to {host}/join/class and type the code
          </li>
        </ol>
        <p className={b.count}>
          {n} {n === 1 ? "student" : "students"} in the class
        </p>
      </section>
      {test && n > 0 ? (
        <LiveBoard rows={testBoard(view.students, test.created_at)} big />
      ) : (
        <BoardRefresh />
      )}
    </BoardFrame>
  );
}
