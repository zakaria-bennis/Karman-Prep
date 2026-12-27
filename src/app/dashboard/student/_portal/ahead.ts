// What to go on with once today is done (founder, 2026-12-25, "Tomorrow comes up"): on a study plan, the first
// task of the next day that has one; in a class or with a tutor, the weakest skill from the last full-length exam.
// Never a task that waits behind the free trial, nor one that asks questions when Free's are used up: with
// nothing to offer, there is no card.
import { skill72 } from "@/lib/skills/ids72";
import { about } from "@/lib/study-plan/summary";
import { STRONG_LEVEL } from "@/lib/play/mastery";
import { dayName, type HomeworkDay, type Work } from "./homeworkData";
import { minutesOf, tasksLeft } from "./nextTask";

export type Ahead = {
  /** "Tomorrow starts with". */
  line: string;
  piece: Work;
  /** "8 questions, 10 min". */
  much: string;
};

const muchOf = (piece: Work) => `${piece.much}, ${about(minutesOf(piece))} min`;

/** The first task of the days to come. `out`: Free's questions are used up. `real`: false on the design page. */
export function firstAhead(
  days: readonly HomeworkDay[],
  { out, real }: { out: boolean; real: boolean }
): Ahead | null {
  for (const day of days) {
    if (day.from <= 0) continue;
    const [task] = tasksLeft({
      dailyDone: true,
      challengeDone: true,
      work: day.work,
      out,
      real,
    });
    const piece = task && day.work.find((w) => w.id === task.id);
    if (piece) return { line: `${dayName(day)} starts with`, piece, much: muchOf(piece) };
  }
  return null;
}

/** The skill that cost the most on the last exam, still below Gold and not gone over here just now. */
export function weakestFromExam(
  /** The costliest first (PortalData.reinforce). */
  cost: readonly { skillId: string; name: string }[],
  levelOf: (name: string) => number,
  finished: readonly string[]
): Ahead | null {
  const at = cost.findIndex(
    (s) => levelOf(s.name) < STRONG_LEVEL && !finished.includes(examPiece(s))
  );
  const skill = cost[at];
  if (!skill) return null;
  const id = examPiece(skill);
  const piece: Work = {
    id,
    kind: skill72(skill.skillId)?.section === "Math" ? "math" : "rw",
    sort: "skill",
    name: skill.name,
    much: "8 questions",
    state: "todo",
    task: { type: "set", skillId: skill.skillId, id, locked: false },
  };
  return {
    line: at === 0 ? "Weakest skill on your last exam" : "Also from your last exam",
    piece,
    much: muchOf(piece),
  };
}
const examPiece = (s: { skillId: string }) => `exam:${s.skillId}`;
