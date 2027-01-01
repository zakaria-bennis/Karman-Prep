/*
 * Homework: everything the classes have out, soonest first, and what is past beside it. It reports
 * back by itself (no grading): a set, a quiz on an area or a test counts once the student finishes it.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { closedClasses, requireSchoolContext } from "@/lib/school/access";
import { pastPractices } from "@/lib/school/practice";
import { centralDay } from "@/lib/student/homework-model";
import { Empty, Panel } from "@/components/portal-kit/kit";
import { AssignButton, AssignRoom } from "../../_portal/AssignRoom";
import { NewClass } from "../../_portal/NewClass";
import { Pieces } from "../../_portal/Pieces";
import { Head } from "../../_portal/bits";
import { today } from "../../_portal/dates";
import {
  assignKit,
  isOver,
  loadMine,
  pieceOf,
  practicePiece,
  teachersFor,
} from "../../_portal/load";
import h from "../../_portal/homework.module.css";
import s from "../../_portal/school.module.css";

export const metadata: Metadata = { title: "Homework" };

export default async function HomeworkPage({
  searchParams,
}: {
  searchParams: Promise<{ class?: string }>;
}) {
  const ctx = await requireSchoolContext();
  const now = new Date();
  const [mine, { class: only }] = await Promise.all([loadMine(ctx, now), searchParams]);
  // ?class= (the class page's All): that class's homework alone; a class that is not one of yours is
  // not found, as on its own page
  const one = only ? mine.classes.find((v) => v.cls.id === only) : undefined;
  if (only && !one) notFound();
  const read = one ? { ...mine, classes: [one] } : mine;
  const day = today(now);
  const all = read.classes.flatMap((v) => v.assignments.map((a) => ({ a, v })));
  const open = all
    .filter((x) => x.a.due_on >= day)
    .sort((x, y) => x.a.due_on.localeCompare(y.a.due_on));
  const past = all
    .filter((x) => x.a.due_on < day)
    .sort((x, y) => y.a.due_on.localeCompare(x.a.due_on));
  const withClass = read.classes.length > 1;
  const pieces = (items: typeof all) => items.map(({ a, v }) => pieceOf(a, v, now, { withClass }));
  // the practices done in class stand among what is past, by day
  const behind = [
    ...past.map((x) => ({ day: x.a.due_on, piece: pieces([x])[0] })),
    ...(
      await pastPractices(
        read.classes.map((v) => v.cls.id),
        now.getTime()
      )
    ).map((x) => ({
      day: centralDay(x.row.practice_started_at),
      piece: practicePiece(x, read.classes.find((v) => v.cls.id === x.row.class_id)!, {
        withClass,
      }),
    })),
  ].sort((x, y) => y.day.localeCompare(x.day));

  if (!read.classes.length) {
    const closed = (await closedClasses(ctx)).length > 0;
    return (
      <div className={s.page}>
        <Head title="Homework" />
        <Panel label="Homework" className={s.hollow}>
          <Empty
            title={closed ? "No open classes" : "No classes yet"}
            action={<NewClass label="New class" teachers={await teachersFor(ctx)} />}
          >
            {closed ? "Make a new one, or open one again in Classes." : "Homework goes to a class."}
          </Empty>
        </Panel>
      </div>
    );
  }
  return (
    <AssignRoom kit={assignKit(read, now, isOver(ctx, now))}>
      <div className={s.page}>
        <Head
          title="Homework"
          back={one ? { href: `/school/classes/${one.cls.id}`, label: one.cls.name } : undefined}
          actions={open.length > 0 ? <AssignButton /> : undefined}
        />
        <div className={h.two} data-one={behind.length === 0 || undefined}>
          <Panel
            title="Out now"
            action={open.length ? <span className={s.count}>{open.length}</span> : undefined}
            className={s.reach}
          >
            {open.length ? (
              <div className={s.scroll}>
                <Pieces pieces={pieces(open)} />
              </div>
            ) : (
              <Empty title="Nothing out" action={<AssignButton />}>
                A skill, a quiz on an area or a test. It lands on each student&apos;s Homework.
              </Empty>
            )}
          </Panel>
          {behind.length > 0 && (
            <Panel
              title="Past"
              action={<span className={s.count}>{behind.length}</span>}
              className={s.reach}
            >
              <div className={s.scroll}>
                <Pieces pieces={behind.map((x) => x.piece)} />
              </div>
            </Panel>
          )}
        </div>
      </div>
    </AssignRoom>
  );
}
