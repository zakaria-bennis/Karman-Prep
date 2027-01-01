"use client";
/*
 * After a practice: how the class did, as water (sea/ClassSea.tsx), what is left to assign, and the next
 * class: the questions most missed again, or the next skill. No student is named here.
 */
import type { CSSProperties } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { pct } from "@/components/portal-kit/format";
import type { ClassMove } from "@/lib/school/practice-rules";
import { assignRest } from "../practice-actions";
import { toneOf } from "./PracticeRows";
import { Way } from "./Way";
import { Problem, useAct } from "./act";
import { GO, QUIET } from "./btn";
import { ClassSea } from "./sea/ClassSea";
import a from "./practiceAfter.module.css";

export interface After {
  move: ClassMove;
  /** How many have not finished it, and when what they were sent is due. */
  left: number;
  /** Some of those are still in the class, so the rest can be sent to them. */
  here: boolean;
  /** How many of those never began, and how many may still give their last answer. */
  waiting: number;
  going: number;
  /** How many were in the class. */
  size: number;
  /** Some are on their last question still: nothing is sent to them yet. */
  finishing: boolean;
  sent: string | null;
  /** The questions most missed, by number and share right. */
  again: readonly { no: number; share: number }[];
  /** The skills to do next, with the class's share right lately when there is one. */
  next: readonly { id: string; name: string; share: number | null }[];
}

export function PracticeAfter({
  classId,
  practiceId,
  skillId,
  after,
  seen,
  onSeen,
}: {
  classId: string;
  practiceId: string;
  skillId: string;
  after: After;
  seen: boolean;
  onSeen: () => void;
}) {
  const { run, pending, problem } = useAct();
  const start = `/school/classes/${classId}/practice`;
  const { move, left, here, waiting, going, size, finishing, sent, again, next } = after;
  const more = again.length > 0 || next.length > 0;
  return (
    <div className={a.after} data-alone={(!left && !more) || undefined}>
      <ClassSea move={move} size={size} settled={seen} onSettled={onSeen} />
      <div className={a.side}>
        {left > 0 && (
          <section className={`${lib.glass} ${a.left}`} aria-label="Unfinished">
            <p>
              <b>{left}</b> unfinished
              {waiting > 0 && <small>{waiting} did not start</small>}
            </p>
            {sent ? (
              <p role="status">Assigned, {sent}</p>
            ) : finishing ? (
              <p role="status">{going} still finishing</p>
            ) : !here ? null : (
              <button
                type="button"
                className={QUIET}
                aria-busy={pending || undefined}
                onClick={() => run(() => assignRest({ classId, practiceId }))}
              >
                Assign the rest
              </button>
            )}
            <Problem of={{ problem }} />
          </section>
        )}
        {more && (
          <section className={`${lib.glass} ${a.next}`}>
            <h2>Next class</h2>
            <ol data-lenis-prevent>
              {again.length > 0 && (
                <li>
                  <span className={a.skill}>
                    {again.length === 1 ? "Most missed question" : "Most missed questions"}
                    <span className={a.tiles}>
                      {again.map((q) => (
                        <i
                          key={q.no}
                          style={{ "--tone": toneOf(q.share) } as CSSProperties}
                          aria-label={`Question ${q.no}, ${pct(q.share)} right`}
                          role="img"
                        >
                          {q.no}
                        </i>
                      ))}
                    </span>
                  </span>
                  <Way className={GO} href={`${start}?skill=${skillId}&again=${practiceId}`}>
                    Try again
                  </Way>
                </li>
              )}
              {next.map((k) => (
                <li key={k.id}>
                  <span className={a.skill}>
                    {k.name}
                    {k.share !== null && (
                      <span
                        className={a.bar}
                        style={
                          {
                            "--p": `${k.share * 100}%`,
                            "--tone": toneOf(k.share),
                          } as CSSProperties
                        }
                        role="img"
                        aria-label={`${Math.round(k.share * 100)}% right`}
                      />
                    )}
                  </span>
                  <Way className={QUIET} href={`${start}?skill=${k.id}`} label={`Start ${k.name}`}>
                    Start
                  </Way>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </div>
  );
}
