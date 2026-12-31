import "server-only";
/*
 * The questions of work a class does together (founder, 2026-12-29: "shared lessons that would be gone over
 * in class ... should have unified answers"). They are chosen once, when the teacher assigns it, and kept on
 * the assignment in the order they are asked, so every student has the same ones, however late they start.
 * From the easiest to the hardest, spread over the levels the class's plan opens; a Domain quiz is spread
 * over its skills. Questions the class had in earlier shared work come only when there are no others.
 */
import { pool72, type Item72 } from "@/lib/play/server/pool72";
import { SCHOOL_PLAN } from "@/lib/marketing/offer";
import { CORE_MAX_DIFFICULTY, PLAN_ENTITLEMENTS } from "@/lib/plans/catalog";
import { PIECE_QUESTIONS } from "./piece";
import { DOMAINS72, target72 } from "./skills72";

/** What a school's students practice on (lesson-question.ts reads the same). */
const practiceSet = PLAN_ENTITLEMENTS[SCHOOL_PLAN.studentPlan].pool === "core";
/** Fewer than this is not a piece of homework. */
export const FEWEST = 4;

type Choice = Pick<Item72, "id" | "difficulty" | "skill72">;

/** `count` of a skill's questions, evenly spread from its easiest to its hardest. */
function spread<T extends Choice>(items: readonly T[], count: number): T[] {
  if (items.length <= count) return [...items];
  const sorted = [...items].sort((a, b) => a.difficulty - b.difficulty || (a.id < b.id ? -1 : 1));
  if (count === 1) return [sorted[Math.floor(sorted.length / 2)]];
  return Array.from(
    { length: count },
    (_, i) => sorted[Math.round((i * (sorted.length - 1)) / (count - 1))]
  );
}

/** Which questions, and in what order. Pure. `had`: those the class was given before. */
export function chooseQuestions(
  items: readonly Choice[],
  count: number,
  had: ReadonlySet<string>
): string[] {
  const skills = new Map<string, Choice[]>();
  for (const item of items) skills.set(item.skill72, [...(skills.get(item.skill72) ?? []), item]);
  // a place for each skill in turn, until every place is taken or nothing is left
  const places = new Map([...skills.keys()].sort().map((id) => [id, 0]));
  let left = Math.min(count, items.length);
  while (left > 0)
    for (const [id, taken] of places) {
      if (!left) break;
      if (taken >= skills.get(id)!.length) continue;
      places.set(id, taken + 1);
      left -= 1;
    }
  const chosen = [...places].flatMap(([id, n]) => {
    const all = skills.get(id)!;
    const fresh = all.filter((x) => !had.has(x.id));
    if (fresh.length >= n) return spread(fresh, n);
    return [
      ...fresh,
      ...spread(
        all.filter((x) => had.has(x.id)),
        n - fresh.length
      ),
    ];
  });
  return chosen
    .sort((a, b) => a.difficulty - b.difficulty || (a.id < b.id ? -1 : 1))
    .map((x) => x.id);
}

/** The questions of a new piece of shared work; null when the bank has too few to give. */
export async function questionsForClass(
  kind: "skill_practice" | "domain_quiz",
  targetId: string,
  had: ReadonlySet<string>,
  count: number = PIECE_QUESTIONS[kind]
): Promise<string[] | null> {
  const target = kind === "skill_practice" ? target72(targetId) : null;
  const skills = target
    ? [target]
    : (DOMAINS72.find((d) => d.id === targetId)?.skills.map((k) => k.id) ?? []);
  if (!skills.length) return null;
  const { items } = await pool72(
    skills,
    CORE_MAX_DIFFICULTY,
    practiceSet,
    kind === "skill_practice" ? 80 : 24
  );
  const ids = chooseQuestions(items, count, had);
  return ids.length >= FEWEST ? ids : null;
}
