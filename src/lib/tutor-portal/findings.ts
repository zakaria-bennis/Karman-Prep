// What the student profile (src/lib/student-profile/) says, in a tutor's words: which skills to teach
// next and why each is missed, and the habits that cost the student points, each with its own numbers
// and one thing to do about it in the session. Pure, so it is unit-tested (findings.test.ts).
//
// The profile only ever says what most likely happened, so the words here do too ("look like
// guesses"). Tutors and admins read this; the student and the parents never do.
import { SKILLS72, type Section72 } from "@/lib/skills/ids72";
import type { PlanAnswer } from "@/lib/student-profile/evidence";
import { profileOf, type Habit, type Profile } from "@/lib/student-profile/profile";
import { tell, type Reading, type Told } from "@/lib/student-profile/skill";
import type { TypedMistake } from "@/lib/student-profile/typed";
import { skillsNow } from "@/lib/study-plan/read";

/** Fewer answers than this and no habit can be read. */
export const ENOUGH_ANSWERS = 40;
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

/** Two shares side by side, drawn as two bars: the student's own numbers. */
export interface Pair {
  name: string;
  /** 0 to 1. */
  value: number;
  say: string;
}

export interface HabitFinding {
  id: Habit | "pace";
  title: string;
  says: string;
  todo: string;
  pairs: Pair[];
}

export interface Findings {
  /** What to teach next, the most points first. */
  teach: SkillFinding[];
  habits: HabitFinding[];
  /** Answers read: under ENOUGH_ANSWERS the habits are not known yet. */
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

const pct = (n: number) => `${Math.round(n * 100)}%`;
const share = (list: readonly { ok: boolean }[]) =>
  list.length ? list.filter((a) => a.ok).length / list.length : 0;
const times = (n: number, one: string, many: string) => (n === 1 ? one : many);

const SLIP: Record<Exclude<TypedMistake, "stab">, string> = {
  sign: "the wrong sign",
  flipped: "the fraction upside down",
  double: "double or half the answer",
  "off-by-one": "one too many or too few",
  decimal: "the decimal point out of place",
  rounded: "rounded too soon",
};

function habitWords(
  habit: Habit,
  profile: Profile,
  told: readonly Told[],
  first: string
): HabitFinding | null {
  const calm = told.filter((a) => !a.blank && a.stories["no-time"] < 0.5);
  switch (habit) {
    case "guesses": {
      const n = told.filter((a) => a.stories.guessed >= 0.5).length;
      return {
        id: habit,
        title: "Guessing",
        says: `${n} of the last ${told.length} answers look like guesses.`,
        todo: "Ask how they got it, even when it's right.",
        pairs: [],
      };
    }
    case "changes-hurt": {
      const { hurt, helped } = profile.changes;
      const top = Math.max(hurt, helped, 1);
      return {
        id: habit,
        title: "Changing answers",
        says: `Changing an answer costs ${first} more than it saves.`,
        todo: "Ask for a reason before a change.",
        pairs: [
          { name: "Right to wrong", value: hurt / top, say: String(hurt) },
          { name: "Wrong to right", value: helped / top, say: String(helped) },
        ],
      };
    }
    case "runs-out": {
      const n = told.filter((a) => a.sitting?.timed && a.stories["no-time"] >= 0.5).length;
      return {
        id: habit,
        title: "Running out of time",
        says: `${n} timed ${times(n, "question was", "questions were")} rushed or left at the end.`,
        todo: "Practice skipping and coming back.",
        pairs: [],
      };
    }
    case "timed-gap": {
      const on = calm.filter((a) => a.sitting?.timed);
      const off = calm.filter((a) => !a.sitting?.timed);
      return {
        id: habit,
        title: "The clock",
        says: `${first} misses more when a timer is running.`,
        todo: "Do today's questions with a timer.",
        pairs: [
          { name: "With a timer", value: share(on), say: `${pct(share(on))} right` },
          { name: "Without", value: share(off), say: `${pct(share(off))} right` },
        ],
      };
    }
    case "fades": {
      const long = calm.filter((a) => (a.sitting?.of ?? 0) >= 20);
      const late = (a: Told) => a.sitting!.place / a.sitting!.of >= 2 / 3;
      const start = share(long.filter((a) => !late(a)));
      const end = share(long.filter(late));
      return {
        id: habit,
        title: "Tiring",
        says: `${first} misses more near the end of a long set.`,
        todo: "Save two hard questions for the last ten minutes.",
        pairs: [
          { name: "Early on", value: start, say: `${pct(start)} right` },
          { name: "Near the end", value: end, say: `${pct(end)} right` },
        ],
      };
    }
    case "blanks": {
      const n = told.filter((a) => a.blank).length;
      return {
        id: habit,
        title: "Blanks",
        says: `${n} questions left empty. The SAT takes nothing off for a guess.`,
        todo: "Fill every blank in the last two minutes.",
        pairs: [],
      };
    }
    case "slips": {
      const missed = (list: readonly Told[]) => 1 - share(list);
      const easy = missed(calm.filter((a) => a.difficulty <= 3));
      const hard = missed(calm.filter((a) => a.difficulty >= 5));
      return {
        id: habit,
        title: "Small slips",
        says: `${first} misses easy questions about as often as hard ones.`,
        todo: "Check one step before moving on.",
        pairs: [
          { name: "Easy ones missed", value: easy, say: pct(easy) },
          { name: "Hard ones missed", value: hard, say: pct(hard) },
        ],
      };
    }
    case "typed": {
      const kind = profile.typedSlip;
      if (!kind || kind === "stab") return null;
      const n = told.filter((a) => a.mistake === kind).length;
      return {
        id: habit,
        title: "Typed answers",
        says: `${n} typed answers had ${SLIP[kind]}.`,
        todo: "Read the question again before typing.",
        pairs: [],
      };
    }
  }
}

/** Well over the usual time on what they get right. */
const SLOW_PACE = 1.25;

export function findingsOf(input: {
  first: string;
  /** Newest first. */
  answers: readonly PlanAnswer[];
  /** The 72 skills' levels by id. */
  levels: Readonly<Record<string, number>>;
  /** Points each skill's misses cost on the last full-length exam. */
  cost?: Readonly<Record<string, number>>;
}): Findings {
  const profile = profileOf(input.answers);
  const now = skillsNow({
    levels: input.levels,
    answers: input.answers,
    profile,
    sets: [],
    cost: input.cost,
  });
  const teach = SKILLS72.flatMap((s): (SkillFinding & { gain: number })[] => {
    const at = now[s.id];
    const words = WORDS[at.reading];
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
  const enough = input.answers.length >= ENOUGH_ANSWERS;
  const told = enough ? tell(input.answers) : [];
  const habits = enough
    ? profile.habits.flatMap((h) => habitWords(h, profile, told, input.first) ?? [])
    : [];
  if (enough && profile.pace >= SLOW_PACE && !habits.some((h) => h.id === "runs-out"))
    habits.push({
      id: "pace",
      title: "Slow",
      says: `${input.first} takes ${profile.pace.toFixed(1)} times the usual time, even when it's right.`,
      todo: "Do a few with a timer.",
      pairs: [],
    });
  return { teach, habits: habits.slice(0, 3), answers: input.answers.length };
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
