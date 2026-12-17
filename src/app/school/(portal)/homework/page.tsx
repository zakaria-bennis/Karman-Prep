/*
 * Homework: everything assigned to my classes and how many finished. It reports back by itself (no
 * grading): a practice set, a Domain quiz or a full-length test counts once the student finishes it.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchoolContext } from "@/lib/school/access";
import { outOf } from "@/components/portal-kit/format";
import { Empty, Meter, Panel } from "@/components/portal-kit/kit";
import { AssignButton } from "../../_portal/Buttons";
import { Art, Chevron, Head } from "../../_portal/bits";
import { due, today } from "../../_portal/dates";
import { DOMAIN_LIST, EXAM_NOTE, assignClasses, loadMine } from "../../_portal/load";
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
  const all = read.classes.flatMap((v) =>
    v.assignments.map((a) => ({ a, v, n: v.students.length }))
  );
  const open = all
    .filter((x) => x.a.due_on >= day)
    .sort((x, y) => x.a.due_on.localeCompare(y.a.due_on));
  const past = all
    .filter((x) => x.a.due_on < day)
    .sort((x, y) => y.a.due_on.localeCompare(x.a.due_on));
  const many = read.classes.length > 1;
  const list = (items: typeof all) => (
    <ul className={s.rows}>
      {items.map(({ a, v, n }) => {
        const late = a.due_on < day && a.done < n;
        return (
          <li key={a.id}>
            <Link href={`/school/homework/${a.id}`} className={`${s.row} ${s.plain}`}>
              <span className={s.rowText}>
                <b>{a.title}</b>
                <small className={late ? s.late : undefined}>
                  {due(a.due_on, now)}
                  {many ? `. ${v.cls.name}` : ""}
                </small>
                <Meter
                  value={n ? a.done / n : 0}
                  label={`${outOf(a.done, n)} finished`}
                  tone={late ? "late" : undefined}
                />
              </span>
              <span className={s.rowEnd}>
                {outOf(a.done, n)}
                <Chevron />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
  return (
    <div className={s.page}>
      <Head
        title="Homework"
        back={one ? { href: `/school/classes/${one.cls.id}`, label: one.cls.name } : undefined}
        actions={
          <AssignButton
            classes={assignClasses(read, now)}
            domains={DOMAIN_LIST}
            picked={read.classes.length === 1 ? [read.classes[0].cls.id] : []}
            examNote={EXAM_NOTE}
          />
        }
      />
      <Panel title="Open" action={<span className={s.count}>{open.length}</span>}>
        {open.length ? (
          list(open)
        ) : (
          <Empty
            art={<Art name="homework" />}
            title={read.classes.length ? "Nothing open" : "No classes yet"}
          >
            {read.classes.length
              ? "Assign a skill, a Domain quiz or a full-length test. It lands on each student's Homework."
              : "Make a class first. Then assign work to it here."}
          </Empty>
        )}
      </Panel>
      {past.length > 0 && (
        <Panel title="Past" action={<span className={s.count}>{past.length}</span>}>
          {list(past)}
        </Panel>
      )}
    </div>
  );
}
