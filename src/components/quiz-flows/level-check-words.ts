// Every word of the level check's result (LevelCheckReport.tsx), and the three things it works out.
import type { SkillMove } from "@/lib/assembler/run-types";
import { PRO_PLAN, PRO_TRIAL } from "@/lib/marketing/offer";

export const LEVEL_CHECK_WORDS = {
  frame: "Level check",
  title: "Your estimated SAT score",
  source: "Estimated from your 22 answers. A full-length exam sharpens it.",
  trial: "Start my free trial",
  trialNote: `${PRO_PLAN.name} is free for ${PRO_TRIAL.days} days. $0 today.`,
  parent: "Ask a parent",
  parentSent: "Sent.",
  parentCopied: "Copied. Paste it in a message to your parent.",
  free: "Keep going free",
  done: "Done",
  costing: "The skills costing you points",
  costingNote: "Start here",
  practice: "Practice",
} as const;

/** How far the estimate is from the goal, said plainly. */
export function goalLine(total: number, goal: number | null): string | null {
  if (!goal || goal < 400 || goal > 1600) return null;
  if (total >= goal) return `You're already past your goal of ${goal}. Time to aim higher.`;
  return `Your goal is ${goal}. That's ${goal - total} points from here, and we know where they are.`;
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

/** What the student sends a parent: their own score and where to look. No name, no account. */
export function parentMessage(total: number | null): string {
  const score = total ? ` and my estimated score is ${total}` : "";
  return `I took Karman's SAT level check${score}. Can we try ${PRO_PLAN.name}? It's free for ${PRO_TRIAL.days} days:`;
}
