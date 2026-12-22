/*
 * Homework: everything the classes have out, soonest first, and what is past beside it. It reports
 * back by itself (no grading): a set, a Domain quiz or a test counts once the student finishes it.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSchoolContext } from "@/lib/school/access";
import { Empty, Panel } from "@/components/portal-kit/kit";
import { AssignButton, AssignRoom } from "../../_portal/AssignRoom";
import { NewClass } from "../../_portal/NewClass";
import { Pieces } from "../../_portal/Pieces";
import { Head } from "../../_portal/bits";
import { today } from "../../_portal/dates";
import { assignKit, loadMine, pieceOf } from "../../_portal/load";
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
  const list = (items: typeof all) => (
    <Pieces pieces={items.map(({ a, v }) => pieceOf(a, v, now, { withClass }))} />
  );

  if (!read.classes.length)
    return (
      <div className={s.page}>
        <Head title="Homework" />
        <Panel label="Homework" className={s.hollow}>
          <Empty title="No classes yet" action={<NewClass label="New class" />}>
            Homework goes to a class.
          </Empty>
        </Panel>
      </div>
    );
  return (
    <AssignRoom kit={assignKit(read, now)}>
      <div className={s.page}>
        <Head
          title="Homework"
          back={one ? { href: `/school/classes/${one.cls.id}`, label: one.cls.name } : undefined}
          actions={open.length > 0 ? <AssignButton /> : undefined}
        />
        <div className={h.two} data-one={past.length === 0 || undefined}>
          <Panel
            title="Out now"
            action={open.length ? <span className={s.count}>{open.length}</span> : undefined}
            className={s.reach}
          >
            {open.length ? (
              <div className={s.scroll}>{list(open)}</div>
            ) : (
              <Empty title="Nothing out" action={<AssignButton />}>
                A skill, a Domain quiz or a test. It lands on each student&apos;s Homework.
              </Empty>
            )}
          </Panel>
          {past.length > 0 && (
            <Panel
              title="Past"
              action={<span className={s.count}>{past.length}</span>}
              className={s.reach}
            >
              <div className={s.scroll}>{list(past)}</div>
            </Panel>
          )}
        </div>
      </div>
    </AssignRoom>
  );
}
