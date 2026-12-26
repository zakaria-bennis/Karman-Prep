// The whole student, from all their answers: each skill's picture, and the habits that go across skills.
// A habit needs several questions on at least two days, and fades when the student stops doing it, since only
// the last weeks are read. Nothing here is shown to the student, and nothing is shared with the cheating
// checks (src/lib/integrity/). Pure.
import { skill72, SKILLS72 } from "@/lib/skills/ids72";
import type { PlanAnswer } from "./evidence";
import { chanceRight } from "./check";
import { habitsOfPace, knowing, pictureOf, tell, type SkillPicture, type Told } from "./skill";
import type { TypedMistake } from "./typed";

export type Habit =
  /** changing an answer costs them more than it gives */
  | "changes-hurt"
  /** many answers are guesses, with time left */
  | "guesses"
  /** the clock runs out before the questions do */
  | "runs-out"
  /** misses more on the clock than off it, on questions equally hard */
  | "timed-gap"
  /** misses more late in a long sitting than early */
  | "fades"
  /** leaves questions blank, which the SAT never rewards */
  | "blanks"
  /** most misses are slips on things they know */
  | "slips"
  /** the same kind of slip in typed answers */
  | "typed";

export interface Profile {
  skills: Readonly<Record<string, SkillPicture>>;
  habits: readonly Habit[];
  /** The typed slip they keep making. */
  typedSlip: TypedMistake | null;
  /** Their time against the usual time, on what they get right. */
  pace: number;
  /** Changes of mind that helped and that hurt. */
  changes: { helped: number; hurt: number };
}

const days = (list: readonly PlanAnswer[]) => new Set(list.map((a) => a.day)).size;
const often = (list: readonly PlanAnswer[], least: number) =>
  list.length >= least && days(list) >= 2;
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);

/** How far a group of answers came out from what was expected of them, in the group's own spread: under -2
 *  is hardly ever chance. */
function against(list: readonly { ok: boolean; said: number }[]): number {
  const spread = Math.sqrt(sum(list.map((a) => a.said * (1 - a.said))));
  return spread ? sum(list.map((a) => (a.ok ? 1 : 0) - a.said)) / spread : 0;
}

/** Two groups against each other, each against what was expected: the first worse than the second. */
function worse(
  a: readonly { ok: boolean; said: number }[],
  b: readonly { ok: boolean; said: number }[],
  least: number
): boolean {
  if (a.length < least || b.length < least) return false;
  const off = (l: typeof a) => sum(l.map((x) => (x.ok ? 1 : 0) - x.said)) / l.length;
  return off(b) - off(a) >= 0.1 && (against(a) - against(b)) / Math.SQRT2 <= -2.3;
}

/** `answers`: newest first. */
export function profileOf(answers: readonly PlanAnswer[]): Profile {
  const told = tell(answers);
  const by = Map.groupBy(told, (a) => a.skillId);
  const helped = told.filter((a) => a.mended);
  const hurt = told.filter((a) => a.changed);
  const changesHelp = helped.length >= 3 && helped.length > hurt.length;

  const prior = new Map(
    (["Reading and Writing", "Math"] as const).map((section) => {
      const own = told.filter((a) => skill72(a.skillId)?.section === section);
      return [section, own.length >= 10 ? knowing(own.slice(0, 60), 0.55).knows : 0.55];
    })
  );
  const skills: Record<string, SkillPicture> = {};
  for (const s of SKILLS72)
    skills[s.id] = pictureOf(by.get(s.id) ?? [], prior.get(s.section)!, changesHelp);

  const expected = (a: Told) => ({
    ok: a.ok,
    said: chanceRight(skills[a.skillId]?.knows ?? 0.55, a.difficulty, a.typed),
  });
  const third = (a: Told) => a.sitting!.place / a.sitting!.of;
  const calm = told.filter((a) => !a.blank && a.stories["no-time"] < 0.5);
  const habits: Habit[] = [];

  if (often(hurt, 3) && hurt.length > helped.length * 1.5) habits.push("changes-hurt");

  const guesses = told.filter((a) => a.stories.guessed >= 0.5);
  if (often(guesses, 6) && sum(told.map((a) => a.stories.guessed)) >= told.length * 0.1)
    habits.push("guesses");

  const late = told.filter((a) => a.sitting?.timed && a.stories["no-time"] >= 0.5);
  if (often(late, 4)) habits.push("runs-out");

  // the end of a long sitting is left out: tiredness is its own habit, below
  const timed = calm.filter((a) => a.sitting?.timed && (a.sitting.of < 20 || third(a) < 2 / 3));
  const free = calm.filter((a) => !a.sitting?.timed);
  if (days(timed) >= 2 && worse(timed.map(expected), free.map(expected), 20))
    habits.push("timed-gap");

  const long = calm.filter((a) => (a.sitting?.of ?? 0) >= 20);
  const end = long.filter((a) => third(a) >= 2 / 3);
  if (
    days(end) >= 2 &&
    worse(end.map(expected), long.filter((a) => third(a) < 2 / 3).map(expected), 20)
  )
    habits.push("fades");

  if (
    often(
      told.filter((a) => a.blank),
      3
    )
  )
    habits.push("blanks");

  // someone who does not know a skill misses its hard questions far more than its easy ones; someone who
  // slips misses both about alike, and gets most right
  const steady = calm.filter((a) => a.stories.guessed < 0.5 && !a.changed);
  const misses = (list: readonly Told[]) => list.filter((a) => !a.ok);
  const share = (list: readonly Told[]) => misses(list).length / Math.max(1, list.length);
  const easy = steady.filter((a) => a.difficulty <= 3);
  const hard = steady.filter((a) => a.difficulty >= 5);
  if (
    often(misses(easy), 6) &&
    hard.length >= 20 &&
    share(steady) <= 0.35 &&
    share(easy) >= 0.1 &&
    share(hard) - share(easy) < 0.1
  )
    habits.push("slips");

  const kinds = Map.groupBy(
    told.filter((a) => a.mistake && a.mistake !== "stab"),
    (a) => a.mistake!
  );
  const typedAll = told.filter((a) => a.typed && !a.blank).length;
  const typedSlip = [...kinds]
    .sort((a, b) => b[1].length - a[1].length)
    .find(([, l]) => often(l, 4) && l.length >= typedAll * 0.1);
  if (typedSlip) habits.push("typed");

  return {
    skills,
    habits,
    typedSlip: typedSlip?.[0] ?? null,
    pace: habitsOfPace(answers).pace,
    changes: { helped: helped.length, hurt: hurt.length },
  };
}
