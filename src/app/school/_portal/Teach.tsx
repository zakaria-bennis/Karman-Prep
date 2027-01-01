"use client";
/*
 * "Teach this week": the one skill enough of a class misses, or that no single lesson fits, which is the
 * usual week and leaves nothing to do. A teacher of several classes picks the class here; it opens on
 * the one that needs its lesson most. The question to teach it with is one press away, and goes on the
 * board without its answer.
 */
import { useState } from "react";
import { outOf } from "@/components/portal-kit/format";
import { Panel } from "@/components/portal-kit/kit";
import type { LessonQuestion } from "@/lib/school/lesson-question";
import { lessonBar, type Lesson } from "@/lib/school/teach";
import { lessonQuestion } from "../lesson-action";
import { AssignButton } from "./AssignRoom";
import Sheet from "./Sheet";
import { Tray } from "./Tray";
import { Question } from "./Question";
import { Way } from "./Way";
import { GO, QUIET } from "./btn";
import s from "./school.module.css";
import t from "./today.module.css";

export interface TeachClass {
  id: string;
  name: string;
  students: number;
  /** Nobody in it has ever practiced. */
  fresh: boolean;
  lesson: Lesson;
  /** The question of its homework to teach with, when it came with the page. */
  found: LessonQuestion | null;
  /** Homework on the lesson's skill that is out now, by id. */
  out: string | null;
}

/** More classes than this are picked from a list, not a row of buttons. */
const MOST_TABS = 5;

export function Teach({ classes, first }: { classes: readonly TeachClass[]; first: string }) {
  const [at, setAt] = useState(first);
  const c = classes.find((x) => x.id === at) ?? classes[0];
  return (
    <Panel title="Teach this week" label="Teach this week">
      {classes.length > MOST_TABS ? (
        <select
          className={`${s.input} ${t.pick}`}
          aria-label="Class"
          value={c.id}
          onChange={(e) => setAt(e.target.value)}
        >
          {classes.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      ) : (
        classes.length > 1 && (
          <Tray
            label="Class"
            id="teach-class"
            options={classes.map((x) => ({ id: x.id, label: x.name }))}
            value={c.id}
            onChange={setAt}
          />
        )
      )}
      <div className={t.lesson} key={c.id}>
        {c.lesson.state === "teach" ? (
          <Skill c={c} lesson={c.lesson} />
        ) : c.lesson.state === "calm" ? (
          <>
            <h3>No single lesson fits this week</h3>
            <p>
              Your students miss different things. Each student&apos;s Daily&nbsp;10 already brings
              back what that student missed, so you don&apos;t need to plan a lesson.
            </p>
          </>
        ) : (
          <Early c={c} practiced={c.lesson.practiced} />
        )}
      </div>
    </Panel>
  );
}

/** Of one homework question, how many missed it and how many of those the same way. */
const sameWords = (missed: number, same: number) =>
  same < missed
    ? `${missed} students missed one homework question, and ${same} of them picked the same wrong answer.`
    : `${missed} students missed one homework question, all with the same wrong answer.`;

function Early({ c, practiced }: { c: TeachClass; practiced: number }) {
  const bar = lessonBar(c.students);
  return (
    <>
      <h3>{c.fresh ? "No practice yet" : "Too early to say"}</h3>
      <p>
        {c.fresh
          ? "After a week of practice, you'll see here which skill to teach first."
          : c.students < bar
            ? `You'll see which skill to teach here once the class has ${bar} students.`
            : practiced >= bar
              ? "Your students have only just started. After more practice, you'll see here which skill to teach."
              : `${outOf(practiced, c.students)} students practiced in the last two weeks. Once ${bar} have, you'll see here which skill to teach.`}
      </p>
      <div className={t.acts}>
        <AssignButton start={{ classId: c.id }} label="Assign practice" />
      </div>
    </>
  );
}

function Skill({ c, lesson }: { c: TeachClass; lesson: Extract<Lesson, { state: "teach" }> }) {
  const { name, miss, skillId } = lesson;
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState(c.found);
  const [problem, setProblem] = useState<string | null>(null);
  const same = found?.same;
  const see = async () => {
    setOpen(true);
    if (found) return;
    setProblem(null);
    const got = await lessonQuestion({ classId: c.id, skillId }).catch(() => null);
    if (got?.ok) setFound(got.found);
    else setProblem(got?.message ?? "We couldn't open a question. Try again.");
  };
  const board = new URLSearchParams({
    question: found?.question.id ?? "",
    ...(found?.assignmentId ? { from: found.assignmentId } : {}),
  });
  return (
    <>
      <h3>{name}</h3>
      <p className={t.miss}>{outOf(miss, c.students)} students get most of these wrong.</p>
      {/* said only when homework showed it; an example from the bank says nothing about mistakes */}
      {found?.assignmentId && (
        <p>
          {same
            ? sameWords(found.question.missed.length, same.count)
            : "No one mistake stands out, so teach the whole skill."}
        </p>
      )}
      <div className={t.acts}>
        {c.out ? (
          <Way href={`/school/homework/${c.out}`} className={GO}>
            See the homework
          </Way>
        ) : (
          <AssignButton
            start={{ classId: c.id, skillId }}
            label="Assign practice"
            hears={`Assign practice on ${name}`}
          />
        )}
        <button type="button" className={QUIET} onClick={see}>
          See a question
        </button>
      </div>
      <Sheet open={open} title={name} onClose={() => setOpen(false)} wide>
        {found ? (
          <div className={t.question}>
            <Question q={found.question} same={same?.picked ?? null}>
              <Way href={`/school/board/${c.id}?${board}`} className={GO}>
                Show on the board
              </Way>
            </Question>
          </div>
        ) : (
          <p className={t.wait} role="status">
            {problem ?? "Finding a question"}
          </p>
        )}
      </Sheet>
    </>
  );
}
