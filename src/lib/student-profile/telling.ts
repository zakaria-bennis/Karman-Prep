/*
 * What the student's own answers say about one miss, in plain lines for the tutor under a question
 * (founder, 2026-12-24): how they came to this answer, and why they miss this skill. The profile only ever
 * says what most likely happened, and so do these lines. Pure.
 */
import { skill72 } from "@/lib/skills/ids72";
import type { PlanAnswer } from "./evidence";
import { profileOf } from "./profile";
import { tell, type Reading, type Told } from "./skill";
import type { Story } from "./stories";
import { MISTAKE_WORDS } from "./typed";

const WHY: Record<Reading, string | null> = {
  unknown: null,
  fine: null,
  gap: "does not have it yet, the easier questions too",
  guessing: "mostly guesses",
  ceiling: "misses only the hard ones",
  slow: "gets it right, but well over the time",
  rushing: "misses when they go too fast, and gets it when they take their time",
  doubting: "often has it right first and changes it",
  forgot: "used to get it, and misses it now",
  slips: "knows it, and slips",
  shaky: "is nearly there",
};
const HOW: Partial<Record<Story, string>> = {
  slip: "a slip on something they know",
  trap: "a wrong choice they believed: the trap worked on them",
  lost: "they did not know how to start",
  narrowed: "they were down to two choices and took the wrong one",
  guessed: "a guess",
  "no-time": "the clock was running out",
};

function onThisOne(a: Told): (string | false | undefined)[] {
  const [story, share] = Object.entries(a.stories).reduce((x, y) => (y[1] > x[1] ? y : x));
  const how = HOW[story as Story];
  return [
    a.changed && "They first chose the right answer, then changed it.",
    a.mended && "They first chose a wrong answer, then changed it to the right one.",
    !a.ok &&
      a.key !== undefined &&
      !!a.path?.crossed.includes(a.key) &&
      "They crossed out the right answer.",
    a.mistake &&
      a.mistake !== "stab" &&
      `What they typed looks like this slip: ${MISTAKE_WORDS[a.mistake]}.`,
    !a.blank &&
      a.seconds > 0 &&
      (a.seconds < a.expected * 0.45 || a.seconds > a.expected * 1.6) &&
      `They took ${a.seconds} seconds; one like it usually takes about ${a.expected}.`,
    !!how && share >= 0.5 && `Most likely ${a.ok ? "right by " : ""}${how}.`,
  ];
}

/** `answers`: newest first. */
export function tellAnswers(
  answers: readonly PlanAnswer[],
  about: { skillId: string | null; questionId: string | null; runId?: string }
): string | null {
  const mine = about.questionId
    ? tell(answers).find(
        (a) =>
          a.questionId === about.questionId &&
          (!about.runId || a.sitting?.id.startsWith(`${about.runId}:`))
      )
    : undefined;
  const why = about.skillId
    ? WHY[profileOf(answers).skills[about.skillId]?.reading ?? "unknown"]
    : null;
  const lines = [
    ...(mine ? onThisOne(mine) : []),
    why &&
      `On ${skill72(about.skillId!)?.name ?? "this skill"} so far, the student most likely ${why}.`,
  ].filter(Boolean);
  return lines.length ? lines.join("\n") : null;
}
