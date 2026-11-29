/*
 * Homework: everything assigned to my classes and how many finished. It reports back by itself (no
 * grading): a practice set, a Domain quiz or a full-length test counts once the student finishes it.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { requireSchoolContext } from "@/lib/school/access";
import { AssignButton } from "../../_portal/Buttons";
import { Bar, Chevron, Empty, Head } from "../../_portal/bits";
import { due, today } from "../../_portal/dates";
import { DOMAIN_LIST, EXAM_NOTE, assignClasses, loadMine } from "../../_portal/load";
import s from "../../_portal/school.module.css";

export const metadata: Metadata = { title: "Homework" };

export default async function HomeworkPage() {
  const ctx = await requireSchoolContext();
  const now = new Date();
  const read = await loadMine(ctx, now);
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
                <Bar value={n ? a.done / n : 0} label={`${a.done} of ${n} finished`} late={late} />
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
  );
  return (
    <div className={s.page}>
      <Head
        title="Homework"
        actions={
          <AssignButton
            classes={assignClasses(read, now)}
            domains={DOMAIN_LIST}
            picked={read.classes.length === 1 ? [read.classes[0].cls.id] : []}
            examNote={EXAM_NOTE}
          />
        }
      />
      <section className={s.glass}>
        <h2>
          Open <span className={s.count}>{open.length}</span>
        </h2>
        {open.length ? (
          list(open)
        ) : (
          <Empty art="homework" title={read.classes.length ? "Nothing open" : "No classes yet"}>
            {read.classes.length
              ? "Assign a skill, a Domain quiz or a full-length test. It lands on each student's Homework."
              : "Make a class first. Then assign work to it here."}
          </Empty>
        )}
      </section>
      {past.length > 0 && (
        <section className={s.glass}>
          <h2>
            Past <span className={s.count}>{past.length}</span>
          </h2>
          {list(past)}
        </section>
      )}
    </div>
  );
}
