// The math and English classes a student is in, and what they change in the study plan (founder, 2026-12-30:
// "You need to include AP classes all the way up to AP Calc BC"). Pure: safe on the client and the server.
//   - A class never hides a skill and never touches the predicted score. It only says what to expect of a skill
//     there are few answers on: after four answers, or two misses, the answers alone decide.
//   - Without a math class (never asked, or "Another class, or none right now") the plan is the one it always was.
// Kept with the account in student_settings.prefs, under `classes`, beside the hours and days (study-choice.ts).
import { SKILLS72, skill72, type Skill72 } from "@/lib/skills/ids72";
import type { SkillNow } from "./read";

/** The rules still open with the founder. Turn one off and that part of the plan is as before. */
export const CLASS_RULES = {
  /** Skills no class has taught yet come later, lesson first. */
  notTaughtWaits: true,
  /** Skills from a finished class start with a practice set; the lesson comes after misses. */
  finishedStartsWithPractice: true,
  /** Calculus, Honors and AP English start on harder sets when their score in the section is strong too (with an
   *  average one, made-up students went up a level about half as often), English learners on easier ones. */
  firstSetsFollowClass: true,
};

export const MATH_CLASSES = [
  ["algebra_1", "Algebra 1"],
  ["geometry", "Geometry"],
  ["algebra_2", "Algebra 2"],
  ["precalculus", "Precalculus"],
  ["ap_precalculus", "AP Precalculus"],
  ["calculus", "Calculus"],
  ["ap_calculus_ab", "AP Calculus AB"],
  ["ap_calculus_bc", "AP Calculus BC"],
  ["ap_statistics", "AP Statistics"],
  ["integrated_1", "Integrated Math 1"],
  ["integrated_2", "Integrated Math 2"],
  ["integrated_3", "Integrated Math 3"],
] as const;
export const ENGLISH_CLASSES = [
  ["esl", "ESL or ELL"],
  ["regular", "Regular English"],
  ["honors", "Honors English"],
  ["ap_language", "AP English Language"],
  ["ap_literature", "AP English Literature"],
  ["ib_or_college", "IB or college English"],
] as const;
/** "Another class, or none right now". */
export const NO_CLASS = "none";
export type MathClass = (typeof MATH_CLASSES)[number][0] | typeof NO_CLASS;
export type EnglishClass = (typeof ENGLISH_CLASSES)[number][0] | typeof NO_CLASS;

const idsOf = <T extends string>(list: readonly (readonly [T, string])[]) =>
  [NO_CLASS, ...list.map(([id]) => id)] as [typeof NO_CLASS, ...T[]];
export type Classes = { math: MathClass | null; english: EnglishClass | null };
/** The ids a saved class may have (classes-schema.ts checks what a form sends with the same ones). */
export const MATH_IDS = idsOf(MATH_CLASSES);
export const ENGLISH_IDS = idsOf(ENGLISH_CLASSES);
/** `value` when it is a pair of classes we offer and nothing else, or null. Read without Zod: the sign-up questions
 *  and the college list read it in the browser, where Zod was 45 KB of their first load (2026-12-31). */
export function asClasses(value: unknown): Classes | null {
  if (typeof value !== "object" || value === null || Object.keys(value).length !== 2) return null;
  const { math, english } = value as Record<string, unknown>;
  const ok = (ids: readonly string[], id: unknown) =>
    id === null || (typeof id === "string" && ids.includes(id));
  return ok(MATH_IDS, math) && ok(ENGLISH_IDS, english) ? ({ math, english } as Classes) : null;
}
/** The key in `prefs`. */
export const CLASSES_KEY = "classes";
/** The saved classes, or null for a student who was never asked. */
export function readClasses(prefs: unknown): Classes | null {
  if (typeof prefs !== "object" || prefs === null) return null;
  return asClasses((prefs as Record<string, unknown>)[CLASSES_KEY]);
}

// ---------------------------------------------------------------- which class teaches a skill

/** The parts of school math the SAT asks about. A skill not listed is `linear`: Algebra 1 or before. (Claude's
 *  draft, 2026-12-30, for the founder to correct. Schools differ, so answers soon count for more.) */
type Unit = "linear" | "quadratic" | "geometry" | "algebra2";
const UNIT: Readonly<Record<string, Unit>> = Object.fromEntries([
  ...[
    "m-expanding-and-factoring",
    "m-absolute-value",
    "m-solving-quadratics",
    "m-how-many-quadratic",
    "m-graphs-of-quadratics",
    "m-meaning-nonlinear",
  ].map((id) => [id, "quadratic"]),
  ...[
    "m-area-and-perimeter",
    "m-scaling-shapes",
    "m-volume-and-surface-area",
    "m-lines-and-angles",
    "m-triangles",
    "m-right-triangles",
    "m-trigonometric-ratios",
    "m-circles",
    "m-circle-equations",
  ].map((id) => [id, "geometry"]),
  ...[
    "m-exponents-and-radicals",
    "m-radical-and-rational-equations",
    "m-polynomials",
    "m-nonlinear-systems",
    "m-samples-and-margin-of-error",
  ].map((id) => [id, "algebra2"]),
]);

/** How many classes away each unit is: under 0 finished, 0 taught now, over 0 still to come. */
type Away = Readonly<Record<Unit, number>>;
const away = (linear: number, quadratic: number, geometry: number, algebra2: number): Away => ({
  linear,
  quadratic,
  geometry,
  algebra2,
});
const ALL_DONE = away(-1, -1, -1, -1);
const AWAY: Readonly<Partial<Record<MathClass, Away>>> = {
  algebra_1: away(0, 0, 1, 2),
  geometry: away(-1, -1, 0, 1),
  algebra_2: away(-1, -1, -1, 0),
  integrated_1: away(0, 1, 1, 2),
  integrated_2: away(-1, 0, 0, 1),
  integrated_3: away(-1, -1, -1, 0),
  precalculus: ALL_DONE,
  ap_precalculus: ALL_DONE,
  calculus: ALL_DONE,
  ap_calculus_ab: ALL_DONE,
  ap_calculus_bc: ALL_DONE,
};
const CALCULUS: readonly MathClass[] = ["calculus", "ap_calculus_ab", "ap_calculus_bc"];
const DATA = "Problem-Solving and Data Analysis";

function awayOf(id: string, math: MathClass | null | undefined): number | null {
  const skill = skill72(id);
  if (!math || skill?.section !== "Math") return null;
  // AP Statistics says the data skills are known, and nothing about algebra or geometry
  if (math === "ap_statistics") return skill.domain === DATA ? -1 : null;
  return AWAY[math]?.[UNIT[id] ?? "linear"] ?? null;
}
/** Answers enough that the class has nothing left to say about a skill. */
const settled = (s: Pick<SkillNow, "answered" | "missed"> | undefined) =>
  !!s && (s.answered >= 4 || s.missed >= 2);

export type Taught = "finished" | "now" | "later";
/** Where a skill stands for a student's class, or null when the class says nothing (more) about it. */
export function taught(
  id: string,
  classes: Classes | null | undefined,
  now?: Pick<SkillNow, "answered" | "missed">
): Taught | null {
  const n = awayOf(id, classes?.math);
  if (n === null || settled(now)) return null;
  if (n < 0) return CLASS_RULES.finishedStartsWithPractice ? "finished" : null;
  if (n > 0) return CLASS_RULES.notTaughtWaits ? "later" : null;
  return "now";
}

/** Whether the class orders the math skills at all. */
export const ordersMath = (classes: Classes | null | undefined) =>
  !!classes?.math && classes.math !== NO_CLASS;

/** Where a skill's first sets start, against where its level would start them. `strong`: their score in the
 *  section says so (read.ts isStrong). */
export function firstAim(
  id: string,
  classes: Classes | null | undefined,
  now: Pick<SkillNow, "answered" | "missed"> | undefined,
  strong: boolean
): "easier" | "harder" | undefined {
  if (!classes || !CLASS_RULES.firstSetsFollowClass || settled(now)) return undefined;
  const section = skill72(id)?.section;
  // a miss already says the harder ones can wait
  const harder = strong && !now?.missed ? "harder" : undefined;
  if (section === "Math") return CALCULUS.includes(classes.math ?? NO_CLASS) ? harder : undefined;
  if (!classes.english || classes.english === NO_CLASS || classes.english === "regular")
    return undefined;
  return classes.english === "esl" ? "easier" : harder;
}

// ---------------------------------------------------------------- the order

/** Skills of several domains, one of each in turn, so no part of the SAT waits for the end. */
function domainsInTurn(skills: readonly Skill72[]): Skill72[] {
  const by = [...Map.groupBy(skills, (s) => s.domain).values()];
  return Array.from({ length: skills.length }, (_, i) => by.flatMap((d) => d[i] ?? [])).flat();
}

/** The level check's math skills with no miss a class explains, in the order the plan takes them: what a class
 *  has taught, then what is still to come, the nearest class first. */
export const mathInOrder = (skills: readonly Skill72[], classes: Classes): Skill72[] => {
  const later = (s: Skill72) => taught(s.id, classes) === "later";
  return [
    ...domainsInTurn(skills.filter((s) => !later(s))),
    ...skills
      .filter(later)
      .sort((a, b) => awayOf(a.id, classes.math)! - awayOf(b.id, classes.math)!),
  ];
};

/** What a skill could give, with the class in mind: one still to be taught counts for less, the further off the
 *  less; and finished ones not tried yet come sooner, each domain a little less once it has had its turn. */
export function gainsByClass(
  skills: Record<string, SkillNow>,
  classes: Classes | null | undefined
): Record<string, SkillNow> {
  if (!ordersMath(classes)) return skills;
  const tried = new Map<string, number>();
  for (const s of SKILLS72)
    if (skills[s.id]?.lastSet) tried.set(s.domain, (tried.get(s.domain) ?? 0) + 1);
  return Object.fromEntries(
    Object.entries(skills).map(([id, now]) => {
      const where = taught(id, classes, now);
      const by =
        where === "later"
          ? 0.4 ** awayOf(id, classes!.math)!
          : where === "finished" && !now.lastSet
            ? 2 * 0.75 ** (tried.get(skill72(id)!.domain) ?? 0)
            : 1;
      return [id, by === 1 ? now : { ...now, gain: now.gain * by }];
    })
  );
}
