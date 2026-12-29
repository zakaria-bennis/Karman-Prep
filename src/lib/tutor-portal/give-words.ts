// What a press of Assign did, and the words for whoever was left out. Pure: the server says who by their id
// and the page names them, so an id that is not this tutor's student never brings a name back.
import { examName } from "@/lib/exams/placement";
import { mistakeSkill } from "@/lib/play/mistake-homework";
import { names } from "./findings";

/** `roster`: not this tutor's student now. `has`: they have this very work open for that day. `none`: no
 *  mistakes to fix, for a mistake set. The rest are about the exam (src/lib/exams/tutor-pick.ts). */
export type Why = "roster" | "has" | "none" | "missing" | "taken" | "plan";
export type Left = { clerkId: string; why: Why };
/** `given`: how many students got at least one piece of it. */
export type Given = { given: number; left: Left[] };

type Work = { examForm?: number; mistakes?: string };

/** One line for everyone left out for the same reason, each by name. No period: it stands on its own. */
export function leftWords(why: Why, who: readonly string[], work: Work): string {
  const exam = work.examForm === undefined ? "that exam" : examName(work.examForm, true);
  const all = names(who, who.length);
  const one = who.length === 1;
  switch (why) {
    case "roster":
      return `${all} ${one ? "is" : "are"} no longer on your list`;
    case "has":
      return `${all} already ${one ? "has" : "have"} this`;
    case "none": {
      const skill = mistakeSkill(work.mistakes ?? null);
      return `${all} ${one ? "has" : "have"} no mistakes ${skill ? `in ${skill.name}` : "to fix"}`;
    }
    case "taken":
      return `${all} ${one ? "has" : "have"} already taken ${exam}`;
    case "plan":
      return one ? `${all}'s plan doesn't include ${exam}` : `${exam} isn't on the plans of ${all}`;
    case "missing":
      return "That exam wasn't found";
  }
}

/** A line for each reason. */
export function leftLines(
  left: readonly Left[],
  nameOf: (clerkId: string) => string,
  work: Work
): string[] {
  return [...new Set(left.map((l) => l.why))].map((why) =>
    leftWords(
      why,
      left.filter((l) => l.why === why).map((l) => nameOf(l.clerkId)),
      work
    )
  );
}
