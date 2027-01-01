"use client";
// Classes that were closed: their results are still there to read, and one can be opened again with its students.
import { Panel } from "@/components/portal-kit/kit";
import type { ClassRecord } from "@/lib/school/access";
import { reopenClass } from "../actions";
import { Ask } from "./Ask";
import { short } from "./dates";
import { dayKey } from "@/lib/student/streak";
import c from "./classes.module.css";
import s from "./school.module.css";

export function ClosedClasses({
  classes,
  readOnly,
  over,
}: {
  classes: readonly ClassRecord[];
  readOnly: boolean;
  /** The school's license has ended: no code of it takes a student. */
  over: boolean;
}) {
  if (!classes.length) return null;
  return (
    <Panel title="Closed">
      <ul className={c.closed}>
        {classes.map((cls) => (
          <li key={cls.id}>
            <span className={s.rowText}>
              <b>{cls.name}</b>
              <small>
                {[
                  `Closed ${short(dayKey(Date.parse(cls.closedAt!)), dayKey(new Date()))}`,
                  cls.teacherName,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </small>
            </span>
            <a className={s.minor} href={`/school/report/${cls.id}`}>
              See results
            </a>
            {!readOnly && (
              <Ask
                title={`Open ${cls.name} again?`}
                yes="Open again"
                no="Keep it closed"
                danger={false}
                act={() => reopenClass({ classId: cls.id })}
                trigger={(ask) => (
                  <button type="button" className={s.minor} onClick={ask}>
                    Open again
                  </button>
                )}
              >
                The students who were in the class when it closed are added to it again, with its
                homework. Students who have joined another school or left yours since are not.{" "}
                {over
                  ? "Your school's Karman license has ended, so new students cannot join with its code."
                  : "The class code works again."}
              </Ask>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
