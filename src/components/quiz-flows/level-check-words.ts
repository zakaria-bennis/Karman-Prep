// Every word of the level check's result (LevelCheckReport.tsx), and the things it works out.
import type { SkillMove } from "@/lib/assembler/run-types";
import { PRO_PLAN, PRO_TRIAL } from "@/lib/marketing/offer";
import { SKILLS72 } from "@/lib/skills/ids72";

const NAME72 = new Map(SKILLS72.map((x) => [x.id, x.name]));

export const LEVEL_CHECK_WORDS = {
  label: "Your estimated SAT score",
  start: "This is your starting line.",
  reinforce: "Reinforce",
  press: "Reinforce",
  offerLabel: `Free for ${PRO_TRIAL.days} days`,
  offerTitle: "Start your plan free",
  trial: "Start my free trial",
  parent: "Ask a parent",
  parentSent: "Sent to your parent.",
  parentCopied: "Copied. Paste it in a message to your parent.",
  portal: "Check out your portal",
  library: "Practice in the Library",
  review: "Review every question",
  right: "Right",
  missed: "Missed",
  blank: "Not answered",
  previous: "Previous",
  next: "Next",
} as const;

/** A section's count over its tiles: "9 right, 3 missed". */
export function countsLine(right: number, total: number): string {
  if (right === total) return `All ${total} right`;
  return `${right} right, ${total - right} missed`;
}

const real = (goal: number | null): goal is number => !!goal && goal >= 400 && goal <= 1600;

/** How far the estimate is from the goal, in one short sentence under the number. */
export function goalLine(total: number, goal: number | null): string | null {
  if (!real(goal)) return null;
  if (total >= goal) return `You're already past your ${goal}. Aim higher.`;
  return `You're ${goal - total} points from your ${goal}.`;
}

/** The skills that cost the most: the most missed first, then the lowest level. */
export function costliest(skills: readonly SkillMove[], count = 3): SkillMove[] {
  return [...skills]
    .filter((k) => k.right < k.total)
    .sort(
      (a, b) =>
        b.total - b.right - (a.total - a.right) || a.to - b.to || a.label.localeCompare(b.label)
    )
    .slice(0, count);
}

/** The level check's skills as the Library names them (the Library's list), when the run kept them; an older
 *  run names the family its sub-skill belongs to ("Rhetorical Synthesis"), never the sub-skill. */
export function testedSkills(result: {
  skills: readonly SkillMove[];
  tested72?: readonly { id: string; right: number; total: number }[];
}): { rows: SkillMove[]; of72: boolean } {
  if (result.tested72?.length)
    return {
      of72: true,
      rows: result.tested72.map((t) => ({
        skillId: t.id,
        label: NAME72.get(t.id) ?? "Skill",
        from: 0,
        to: 0,
        right: t.right,
        total: t.total,
      })),
    };
  return {
    of72: false,
    rows: result.skills.map((k) => ({ ...k, label: k.label.split(": ")[0] })),
  };
}

/** "A", "A and B", "A, B and C". */
const listed = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/** What the fox says: where the points are, then what locks the score in. */
export function foxSays(weak: readonly SkillMove[]): string[] {
  return [
    weak.length
      ? `Start with ${listed(weak.map((k) => k.label))}. That's where you lost the most points.`
      : "You missed almost nothing. The hardest questions are where your next points are.",
    "Then take a full-length exam. It turns this estimate into your real score.",
  ];
}

/** What the trial opens, said from their own plan. */
export function offerText(plan: { days: number; exams: number } | null): string {
  const opens = plan
    ? `all ${plan.days} study days and ${plan.exams === 1 ? "the full\u2011length exam" : `${plan.exams} full\u2011length exams`} in your plan`
    : "every question and every full\u2011length exam";
  return `${PRO_PLAN.name} opens ${opens}. You pay $0 today.`;
}

/** What the student sends a parent: their own score and where to look. No name, no account. */
export function parentMessage(total: number | null): string {
  const score = total ? ` and my estimated score is ${total}` : "";
  return `I took Karman's SAT level check${score}. Can we try ${PRO_PLAN.name}? It's free for ${PRO_TRIAL.days} days:`;
}
