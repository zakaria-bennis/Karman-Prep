// What the student profile (src/lib/student-profile/) says, in a tutor's words: which skills to teach
// next, why each is missed and what to do about it in the session, and the one habit that costs the student
// the most, which the status email may name (status-facts.ts). Pure, so it is unit-tested (findings.test.ts).
//
// The profile only ever says what most likely happened, so the words here do too ("look like
// guesses"). Tutors and admins read this; the student and the parents never do.
import { SKILLS72, type Section72 } from "@/lib/skills/ids72";
import { openNotes, type StudentNote } from "@/lib/student-memory/notes";
import type { PlanAnswer } from "@/lib/student-profile/evidence";
import { profileOf, type Habit } from "@/lib/student-profile/profile";
import type { Reading } from "@/lib/student-profile/skill";
import { skillsNow } from "@/lib/study-plan/read";

/** Fewer answers than this and no habit can be read. */
const ENOUGH_ANSWERS = 40;
/** The most skills offered to teach. */
export const TEACH_MAX = 8;
/** A skill's recent answers, as the profile reads it. */
const RECENT = 12;

export interface SkillFinding {
  id: string;
  name: string;
  section: Section72;
  /** 0 Not started to 3 Proficient. */
  level: number;
  reading: Reading;
  /** Why it is missed: "Doesn't know it yet". */
  says: string;
  /** What to do in the session. */
  todo: string;
  missed: number;
  of: number;
}

export interface Findings {
  /** What to teach next, the most points first. */
  teach: SkillFinding[];
  /** What costs them points whatever the skill, the costliest one. Null: nothing stands out, or fewer than
   *  ENOUGH_ANSWERS answers to read it from. */
  habit: Habit | "pace" | null;
  /** Answers read. */
  answers: number;
}

/** Why a skill is missed and what to do about it. Null: nothing to teach. */
const WORDS: Record<Reading, { says: string; todo: string } | null> = {
  unknown: null,
  fine: null,
  gap: { says: "Doesn't know it yet", todo: "Teach it from the start" },
  guessing: { says: "Mostly guessing", todo: "Teach it from the start" },
  ceiling: { says: "Only misses the hard ones", todo: "Go straight to hard questions" },
  slow: { says: "Gets it right, too slowly", todo: "Do a few with a timer" },
  rushing: { says: "Rushes and misses", todo: "Read each one out loud" },
  doubting: { says: "Changes right answers", todo: "Ask why before each change" },
  forgot: { says: "Used to get it right", todo: "A quick refresher" },
  slips: { says: "Knows it, but slips", todo: "Check one step together" },
  shaky: { says: "Nearly there", todo: "A few more together" },
};
export const readingWords = (r: Reading) => WORDS[r];

const sentence = (line: string) => line.charAt(0).toUpperCase() + line.slice(1);

/** Well over the usual time on what they get right. */
const SLOW_PACE = 1.25;

export function findingsOf(input: {
  /** Newest first. */
  answers: readonly PlanAnswer[];
  /** The 72 skills' levels by id. */
  levels: Readonly<Record<string, number>>;
  /** Points each skill's misses cost on the last full-length exam. */
  cost?: Readonly<Record<string, number>>;
  /** What was noticed under a question or in a session, and today's day. */
  notes?: readonly StudentNote[];
  today?: string;
}): Findings {
  const profile = profileOf(input.answers);
  const noted = input.today ? openNotes(input.notes ?? [], input.answers, input.today) : [];
  const now = skillsNow({
    levels: input.levels,
    answers: input.answers,
    profile,
    sets: [],
    cost: input.cost,
    noted,
  });
  const teach = SKILLS72.flatMap((s): (SkillFinding & { gain: number })[] => {
    const at = now[s.id];
    // the wrong idea itself, when it is known, says more than the pattern of the misses
    const note = noted.find((n) => n.skillId === s.id);
    const words = note
      ? { says: sentence(note.note), todo: WORDS[at.reading]?.todo ?? "Go back over it together" }
      : WORDS[at.reading];
    if (!words) return [];
    return [
      {
        id: s.id,
        name: s.name,
        section: s.section,
        level: at.level,
        reading: at.reading,
        ...words,
        missed: at.missed,
        of: Math.min(RECENT, at.answered),
        gain: at.gain,
      },
    ];
  })
    .sort((a, b) => b.gain - a.gain)
    .slice(0, TEACH_MAX)
    .map(({ gain: _gain, ...rest }) => rest);
  const habit =
    input.answers.length < ENOUGH_ANSWERS
      ? null
      : (profile.habits[0] ?? (profile.pace >= SLOW_PACE ? "pace" : null));
  return { teach, habit, answers: input.answers.length };
}

/** Homework to offer for a student with none open: the first skills worth a set, each with why. A
 *  slip or a changed answer is a thing to watch in a session, not a skill to practice again. */
const SETS: readonly Reading[] = ["gap", "guessing", "shaky", "forgot", "ceiling", "slow"];
export function homeworkFrom(
  f: Pick<Findings, "teach">,
  open: readonly string[],
  max = 2
): SkillFinding[] {
  return f.teach.filter((s) => SETS.includes(s.reading) && !open.includes(s.name)).slice(0, max);
}

export interface ClassFinding {
  id: string;
  name: string;
  section: Section72;
  /** First names of the students who are missing it, most in need first. */
  who: string[];
}

/** Across a class: the skills the most students still miss, with who. */
export function classFindings(
  each: readonly { first: string; teach: readonly SkillFinding[] }[],
  max = TEACH_MAX
): ClassFinding[] {
  const by = new Map<string, ClassFinding & { rank: number }>();
  for (const s of each)
    s.teach.forEach((t, i) => {
      const c = by.get(t.id) ?? { id: t.id, name: t.name, section: t.section, who: [], rank: 0 };
      c.who.push(s.first);
      c.rank += i;
      by.set(t.id, c);
    });
  return [...by.values()]
    .sort((a, b) => b.who.length - a.who.length || a.rank - b.rank)
    .slice(0, max)
    .map(({ rank: _rank, ...rest }) => rest);
}

/** "Ada, Luca and Nina". */
export function names(list: readonly string[], most = 3): string {
  if (list.length > most)
    return `${list.slice(0, most - 1).join(", ")} and ${list.length - most + 1} more`;
  if (list.length <= 1) return list.join("");
  return `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
}
