// What a press of Assign did, and the words for whoever was left out. Pure: the server says who by their id
// and the page names them, so an id that is not this tutor's student never brings a name back.
import { examName } from "@/lib/exams/placement";
import { mistakeSkill } from "@/lib/play/mistake-homework";
import { skill72 } from "@/lib/skills/ids72";
import { names } from "./names";

/** `roster`: not this tutor's student now. `has`: they have this very work open, for that day or another. `none`: no
 *  mistakes to fix, for a mistake set. `karman`: a Karman tutor set them an exam they have not taken yet, and
 *  an outside tutor's does not take its place. The rest are about the exam (src/lib/exams/tutor-pick.ts). */
export type Why = "roster" | "has" | "none" | "missing" | "taken" | "plan" | "karman";
/** `piece`: the one piece they have already, when they got the rest: "mistakes" or a skill's id. */
export type Left = { clerkId: string; why: Why; piece?: string };
/** Who gets each piece, by Clerk id: "exam", "mistakes" or a skill's id. */
export type Got = Record<string, string[]>;
/** `given`: how many students got at least one piece of it. */
export type Given = { given: number; got: Got; left: Left[] };

/** An outside tutor whose plan has lapsed keeps the students and cannot assign. */
export const PLAN_ENDED = "Your Tutor affiliate plan isn't active, so homework can't be set.";

type Work = { examForm?: number; mistakes?: string };

/** The work in words with who gets it, one share for all the pieces that go to the same students: "Exam 10" for
 *  seven of them and "a mistake set" for six. */
export function shares(
  work: Work & { skillIds: readonly string[] },
  got: Got
): { what: string; to: string[] }[] {
  const groups = new Map<string, { to: string[]; what: string[]; skills: string[] }>();
  for (const key of ["exam", "mistakes", ...work.skillIds]) {
    const to = got[key] ?? [];
    if (!to.length) continue;
    const who = [...to].sort().join("|");
    const group = groups.get(who) ?? { to, what: [], skills: [] };
    groups.set(who, group);
    if (key === "exam") group.what.push(examName(work.examForm!, true));
    else if (key === "mistakes") group.what.push("a mistake set");
    else group.skills.push(skill72(key)?.name ?? key);
  }
  const all = work.skillIds.length;
  return [...groups.values()].map(({ to, what, skills }) => ({
    to,
    what: names(
      skills.length && skills.length === all
        ? [...what, `${all} ${all === 1 ? "skill" : "skills"}`]
        : [...what, ...skills],
      5
    ),
  }));
}

/** One line for everyone left out for the same reason, each by name. No period: it stands on its own. */
export function leftWords(why: Why, who: readonly string[], work: Work, piece?: string): string {
  const exam = work.examForm === undefined ? "that exam" : examName(work.examForm, true);
  const all = names(who, who.length);
  const one = who.length === 1;
  switch (why) {
    case "roster":
      return `${all} ${one ? "is" : "are"} no longer on your list`;
    case "has":
      return `${all} already ${one ? "has" : "have"} ${
        !piece
          ? "this"
          : piece === "mistakes"
            ? "this mistake set"
            : (skill72(piece)?.name ?? "this")
      }`;
    case "none": {
      const skill = mistakeSkill(work.mistakes ?? null);
      return `${all} ${one ? "has" : "have"} no mistakes ${skill ? `in ${skill.name}` : "to fix"}`;
    }
    case "taken":
      return `${all} ${one ? "has" : "have"} already taken ${exam}`;
    case "plan":
      return one ? `${all}'s plan doesn't include ${exam}` : `${exam} isn't on the plans of ${all}`;
    case "karman":
      return `${all} already ${one ? "has" : "have"} an exam from ${one ? "their" : "a"} Karman tutor to take first`;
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
  const keyOf = (l: Left) => `${l.why}|${l.piece ?? ""}`;
  return [...new Map(left.map((l) => [keyOf(l), l])).values()].map((one) =>
    leftWords(
      one.why,
      left.filter((l) => keyOf(l) === keyOf(one)).map((l) => nameOf(l.clerkId)),
      work,
      one.piece
    )
  );
}

/** After a status: that its homework is set (`set`), and what the student had already, which was not given again. */
export function setWords(
  first: string,
  skillIds: readonly string[],
  done: { value: number; had?: readonly string[] },
  set: string
): string {
  const had = done.value ? (done.had ?? []) : skillIds;
  const has = had.length
    ? [
        `${first} already has ${names(
          had.map((id) => skill72(id)?.name ?? id),
          had.length
        )}.`,
      ]
    : [];
  return [...(done.value ? [set] : []), ...has].join(" ");
}
