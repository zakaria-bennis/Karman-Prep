/*
 * Classes: every class at a glance (its students, how many practiced this week, its code) and a new
 * class. Admins see every class of the school, with its teacher; a class with no teacher says so.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { requireSchoolContext } from "@/lib/school/access";
import { outOf } from "@/components/portal-kit/format";
import { Empty, Meter, Panel } from "@/components/portal-kit/kit";
import { NewClass } from "../../_portal/Buttons";
import { Art, Chevron, Head } from "../../_portal/bits";
import { loadMine } from "../../_portal/load";
import s from "../../_portal/school.module.css";

export const metadata: Metadata = { title: "Classes" };

export default async function ClassesPage() {
  const ctx = await requireSchoolContext();
  const read = await loadMine(ctx);
  const admin = ctx.role === "admin";
  return (
    <div className={s.page}>
      <Head title="Classes" actions={<NewClass />} />
      <Panel label="Classes">
        {read.classes.length ? (
          <ul className={s.rows}>
            {read.classes.map(({ cls, students }) => {
              const n = students.length;
              const went = students.filter((p) => p.week.answered > 0).length;
              const sub = [
                admin ? (cls.teacherName ?? "No teacher") : null,
                n ? `${n} ${n === 1 ? "student" : "students"}` : "No students yet",
              ]
                .filter(Boolean)
                .join(". ");
              return (
                <li key={cls.id}>
                  <Link href={`/school/classes/${cls.id}`} className={`${s.row} ${s.plain}`}>
                    <span className={s.rowText}>
                      <b>{cls.name}</b>
                      <small className={admin && !cls.teacherName ? s.late : undefined}>
                        {sub}
                      </small>
                      {n > 0 && (
                        <Meter value={went / n} label={`${outOf(went, n)} practiced this week`} />
                      )}
                    </span>
                    <span className={s.rowEnd}>
                      {n > 0 && `${outOf(went, n)} practiced`}
                      <Chevron />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <>
            <Empty art={<Art name="classes" />} title="No classes yet">
              Make one for each period. Each gets its own join code.
            </Empty>
            <div className={s.center}>
              <NewClass tone="ghost" label="Make a class" />
            </div>
          </>
        )}
      </Panel>
    </div>
  );
}
