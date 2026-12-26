"use client";
/*
 * The school's Today, drawn from the founder's word (2026-12-26): simple, easy to understand, and only what
 * a teacher can act on. One skill to teach, when enough of the class misses it; else the page says that no
 * single lesson fits, and there is nothing to do. Beside it at most four students, and the homework.
 */
import { useState } from "react";
import { Panel } from "@/components/portal-kit/kit";
import { outOf } from "@/components/portal-kit/format";
import { SortIcon } from "@/app/dashboard/student/_portal/SortIcon";
import { AssignButton, AssignRoom } from "@/app/school/_portal/AssignRoom";
import Sheet from "@/app/school/_portal/Sheet";
import { Chevron, Head, Who } from "@/app/school/_portal/bits";
import { GO, QUIET } from "@/app/school/_portal/btn";
import s from "@/app/school/_portal/school.module.css";
import { WEEKS, kitOf, type Lesson, type Week, type WeekName } from "./samples";
import w from "./teach-week.module.css";

function Teach({ lesson, size }: { lesson: Lesson; size: number }) {
  const [open, setOpen] = useState(false);
  const { name, miss, same, question } = lesson;
  const start = { classId: "p2", skillId: lesson.skillId };
  return (
    <>
      <h3>{name}</h3>
      <p className={w.miss}>
        {miss} of {size} students miss this.
      </p>
      <p>
        {same
          ? `${same.count} of them made the same mistake: they ${same.says}.`
          : "No one mistake stands out, so teach the whole skill."}
      </p>
      <div className={w.acts}>
        <AssignButton start={start} label="Assign practice" hears={`Assign practice on ${name}`} />
        <button type="button" className={QUIET} onClick={() => setOpen(true)}>
          See a question
        </button>
      </div>
      <Sheet open={open} title={name} onClose={() => setOpen(false)} wide>
        <div className={w.question}>
          <p className={w.asks}>{question.asks}</p>
          <ol className={w.picks}>
            {question.choices.map((c, i) => (
              <li
                key={c.text}
                data-right={c.right}
                data-same={(same && c.picked === same.count) || undefined}
              >
                <i>{"ABCD"[i]}</i>
                <span>{c.text}</span>
                <small>
                  {c.right ? "Right answer" : ""}
                  {c.right && c.picked ? ", " : ""}
                  {c.picked ? `${c.picked} ${c.picked === 1 ? "student" : "students"}` : ""}
                </small>
              </li>
            ))}
          </ol>
          <div className={w.acts}>
            <button type="button" className={GO}>
              Show on the board
            </button>
          </div>
        </div>
      </Sheet>
    </>
  );
}

const Calm = () => (
  <>
    <h3>No single lesson fits this week</h3>
    <p>
      Your students miss different things. Each student&apos;s Daily&nbsp;10 already brings back
      what that student missed, so you don&apos;t need to plan a lesson.
    </p>
  </>
);

const Fresh = () => (
  <>
    <h3>Your class is ready to start</h3>
    <p>After a week of practice, you&apos;ll see here which skill to teach first.</p>
    <div className={w.acts}>
      <AssignButton start={{ classId: "p2" }} label="Assign practice" />
    </div>
  </>
);

function Needs({ people, quiet }: Pick<Week, "people" | "quiet">) {
  return (
    <Panel title="Needs you">
      <ul className={w.rows}>
        {people.map((p) => (
          <li key={p.name}>
            <Who name={p.name} />
            <span className={s.rowText}>
              <b>{p.name}</b>
              <small>{p.why}</small>
            </span>
            <button
              type="button"
              className={QUIET}
              aria-label={p.quiet ? `Nudge ${p.name}` : `See ${p.name}'s work`}
            >
              {p.quiet ? "Nudge" : "See work"}
            </button>
          </li>
        ))}
        {quiet && (
          <li>
            <span className={s.who} aria-hidden="true">
              {quiet}
            </span>
            <span className={s.rowText}>
              <b>{quiet} quiet students</b>
              <small>No practice for a week or more</small>
            </span>
            <button type="button" className={QUIET}>
              Nudge all
            </button>
          </li>
        )}
      </ul>
    </Panel>
  );
}

const Homework = ({ work, size }: Pick<Week, "work" | "size">) => (
  <Panel title="Homework">
    <ul className={w.rows}>
      {work.map((h) => (
        <li key={h.title}>
          <button type="button" aria-label={`${h.title}. ${h.due}. ${outOf(h.done, size)} done`}>
            <span className={w.sort} data-math={h.math || undefined}>
              <SortIcon sort="skill" />
            </span>
            <span className={s.rowText}>
              <b>{h.title}</b>
              <small>{h.due}</small>
            </span>
            <span className={w.done}>
              {h.done} of {size} done
            </span>
            <Chevron />
          </button>
        </li>
      ))}
    </ul>
  </Panel>
);

export function TeachWeek({ week }: { week: WeekName }) {
  const { size, lesson, fresh, people, quiet, work }: Week = WEEKS[week];
  return (
    <AssignRoom kit={kitOf(WEEKS[week])}>
      <div className={s.page}>
        <Head title="Today" />
        <div className={w.week} data-alone={fresh || undefined}>
          <Panel title={fresh ? undefined : "Teach this week"} label="Teach this week">
            <div className={w.lesson}>
              {lesson ? <Teach lesson={lesson} size={size} /> : fresh ? <Fresh /> : <Calm />}
            </div>
          </Panel>
          {!fresh && (
            <div className={w.side}>
              <Needs people={people} quiet={quiet} />
              <Homework work={work} size={size} />
            </div>
          )}
        </div>
      </div>
    </AssignRoom>
  );
}
