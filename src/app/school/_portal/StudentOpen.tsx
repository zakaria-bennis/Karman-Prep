"use client";
/*
 * One student, opened in their row: their week, the skill they are stuck on with their last tries at
 * it, their homework, and their 72 skills. Then the things a teacher does about it: nudge them, give
 * them the skill alone, or take them out of the class.
 */
import type { Level72 } from "@/lib/play/types";
import { pct } from "@/components/portal-kit/format";
import { Stat, Stats } from "@/components/portal-kit/kit";
import { LevelSquares } from "@/components/portal-kit/levels";
import type { Need, Stuck, Week } from "@/lib/school/insights";
import { removeStudent } from "../actions";
import { Ask } from "./Ask";
import { AssignButton } from "./AssignRoom";
import { Days, Tries } from "./bits";
import { QUIET } from "./btn";
import { NudgeButton } from "./Nudge";
import { Way } from "./Way";
import p from "./people.module.css";
import s from "./school.module.css";

export interface StudentCard {
  seatId: string;
  classId: string;
  className: string;
  name: string;
  firstName: string;
  need: Need;
  /** What the row says under the name. */
  line: string;
  week: Week;
  stuck: Stuck | null;
  domains: { math: boolean; skills: { name: string; level: Level72 }[] }[];
  homework: { id: string; title: string; due: string; state: "done" | "open" | "late" }[];
  exam: { total: number; when: string } | null;
  nudged: string | null;
  canNudge: boolean;
}

const STATE = { done: "Done", open: "Not yet", late: "Late" } as const;

export function StudentOpen({
  x,
  letters,
  inClass,
  onGone,
}: {
  x: StudentCard;
  /** The seven days' first letters, today last. */
  letters: readonly string[];
  /** On the class's own page: the student can be taken out of it here. Elsewhere, the way to it. */
  inClass: boolean;
  onGone: () => void;
}) {
  // the work still to do first, then the latest done
  const order = { late: 0, open: 1, done: 2 } as const;
  const homework = [...x.homework].sort((a, b) => order[a.state] - order[b.state]).slice(0, 4);
  return (
    <div className={p.open}>
      <div className={p.facts}>
        <Stats n={1 + Number(x.week.answered > 0) + Number(x.exam !== null)}>
          <Stat value={x.week.answered} label="Questions this week" />
          {x.week.answered > 0 && (
            <Stat value={pct(x.week.right / x.week.answered)} label="Right" />
          )}
          {x.exam && <Stat value={x.exam.total} label={`Practice test, ${x.exam.when}`} />}
        </Stats>
        <Days byDay={x.week.byDay} letters={letters} />
      </div>

      {x.stuck && (
        <div className={p.stuck}>
          <span>
            <b>{x.stuck.name}</b>
            <small>
              {x.stuck.right} of {x.stuck.total} right in two weeks
            </small>
          </span>
          <Tries tries={x.stuck.tries} />
        </div>
      )}

      {homework.length > 0 && (
        <ul className={p.work}>
          {homework.map((h) => (
            <li key={h.id}>
              <Way href={`/school/homework/${h.id}`} className={p.workRow}>
                <span>{h.title}</span>
                <small data-state={h.state}>{h.state === "done" ? STATE.done : h.due}</small>
              </Way>
            </li>
          ))}
        </ul>
      )}

      <div className={p.skills}>
        {[false, true].map((math) => (
          <div key={String(math)}>
            <small>{math ? "Math" : "Reading and Writing"}</small>
            <LevelSquares
              skills={x.domains.filter((d) => d.math === math).flatMap((d) => d.skills)}
            />
          </div>
        ))}
      </div>

      <div className={p.does}>
        <NudgeButton
          classId={x.classId}
          seatIds={x.canNudge ? [x.seatId] : []}
          label="Nudge"
          sent={x.canNudge ? undefined : `Nudged ${x.nudged}`}
        />
        <AssignButton
          tone="quiet"
          label="Assign"
          hears={`Assign to ${x.firstName}`}
          start={{ classId: x.classId, skillId: x.stuck?.skillId, seatIds: [x.seatId] }}
        />
        {inClass ? (
          <Ask
            title={`Remove ${x.firstName}?`}
            yes="Remove"
            no={`Keep ${x.firstName}`}
            act={() => removeStudent({ seatId: x.seatId })}
            after={onGone}
            trigger={(ask) => (
              <button
                type="button"
                className={`${s.minor} ${p.last}`}
                data-tone="danger"
                onClick={ask}
              >
                Remove
              </button>
            )}
          >
            {x.firstName} leaves {x.className} and its homework. Their practice stays theirs.
          </Ask>
        ) : (
          <Way href={`/school/classes/${x.classId}?student=${x.seatId}`} className={QUIET}>
            Open class
          </Way>
        )}
      </div>
    </div>
  );
}
