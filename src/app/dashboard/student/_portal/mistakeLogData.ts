// The Mistake Log's data: every session a student sat and every question in it. A signed-in
// student's sittings are read on the server with the questions as they were asked
// (src/lib/portal/mistakes.ts) and come in through `fromReal`. The design page's made-up students
// get theirs from `sittingsOf`, built from the same made-up daily log as the rest of Progress.
//   A session is one sitting of one kind of work: a skill set (8 questions on one skill), the Daily
//   10, a full-length exam, the challenge question, a time trial or a run of endless mode.
//   The question shown for a past answer is one of eight samples, one for each domain: the bank's
//   own questions take their place once the Mistake Log reads real answers.
import { canReview, missedSince, type Ledger } from "@/lib/portal/still-missed";
import type { QuestionFigure } from "@/lib/figures/question-figure";
import type { StudentQuizReview } from "@/types/quiz";
import { everySkill, type Found } from "./progressBreakdowns";
import type { DayLog, Student } from "./progressData";
import { SECTIONS, type Section, type Skill } from "./skills72";

export type Mode =
  | "skill"
  | "daily"
  | "exam"
  // the 22 questions a student starts with: timed and scored, but not a full-length exam
  | "check"
  | "challenge"
  | "trial"
  | "endless"
  | "review";
export const MODES: Record<Mode, string> = {
  skill: "Skill set",
  daily: "Daily 10",
  exam: "Full-length exam",
  check: "Level check",
  challenge: "Challenge question",
  trial: "Time trial",
  endless: "Endless mode",
  review: "Mistake set",
};

export type Sample = {
  /** The question's own words. */
  prompt: string;
  /** What stands above them: the passage, or the two texts. Only what the question has. */
  above?: Partial<Record<"passage_intro" | "passage_a" | "passage_b" | "passage", string>>;
  choices: string[];
  answer: number;
  why: string;
  /** What else its explanation holds: a line for each choice, its parts, the calculator's way. Only
   *  what the question has. */
  more?: Partial<
    Pick<StudentQuizReview, "explanation_per_choice" | "explanation_parts" | "desmos_strategy">
  >;
  /** The explanation's own figure (a FigureSpec or a list, as stored): only when it has one. */
  whyFigure?: unknown;
  /** A typed answer (no choices): what the student entered and what was right. */
  typed?: { given: string; correct: string };
  /** The question's figure and figure or table choices, drawn as the quiz draws them: only for a
   * question that has one. Its choices are in letter order, as `choices` are. */
  figure?: QuestionFigure;
};

/** Everything the question says, in one piece. */
export const wordsOf = ({ prompt, above }: Pick<Sample, "prompt" | "above">): string =>
  [
    above?.passage_intro,
    above?.passage_a && `Text 1\n${above.passage_a}`,
    above?.passage_b && `Text 2\n${above.passage_b}`,
    above?.passage,
    prompt,
  ]
    .filter(Boolean)
    .join("\n\n");

/** One sample question for each domain (stand-ins written for this page, not from the bank). */
const SAMPLES: Record<string, Sample> = {
  "Information and Ideas": {
    prompt:
      "A team of biologists compared sea turtle nests on beaches with street lighting and on dark beaches. Turtles laid about the same number of eggs on both. On the lit beaches, though, far fewer hatchlings reached the water. Which choice best states the main idea of the text?",
    choices: [
      "Street lighting reduces the number of eggs that sea turtles lay.",
      "Street lighting does not change how many eggs are laid, but fewer hatchlings reach the water.",
      "Sea turtles choose dark beaches over lit ones when they nest.",
      "Hatchlings from dark beaches grow faster than those from lit beaches.",
    ],
    answer: 1,
    why: "The text says two things: the number of eggs was about the same, and fewer hatchlings from lit beaches reached the water. Only this choice says both. The first choice contradicts the text, and the last two are never discussed.",
  },
  "Craft and Structure": {
    prompt:
      "The committee's report was notably ______: in just two pages, it set out every finding without a wasted word. Which choice completes the text with the most logical and precise word?",
    choices: ["verbose", "concise", "tentative", "ornate"],
    answer: 1,
    why: "The words after the colon describe a report that is short and wastes nothing. That is what concise means. Verbose and ornate mean the opposite, and tentative is about doubt, which the text never mentions.",
  },
  "Expression of Ideas": {
    prompt:
      "The first bridge design was cheaper to build. ______ it would have needed repairs twice as often, so the city chose the second design. Which choice completes the text with the most logical transition?",
    choices: ["Similarly,", "However,", "For example,", "Therefore,"],
    answer: 1,
    why: "The second sentence gives a drawback that works against the first sentence's advantage. A contrast needs however. The other choices signal likeness, an example or a result.",
  },
  "Standard English Conventions": {
    prompt:
      "The museum's newest exhibit, which opened in March, ______ more than 300 photographs from the 1920s. Which choice completes the text so that it conforms to the conventions of Standard English?",
    choices: ["feature", "features", "have featured", "are featuring"],
    answer: 1,
    why: "The subject is exhibit, which is singular, so the verb must be singular: features. The clause between the commas does not change the subject.",
  },
  Algebra: {
    prompt: "If 3x + 7 = 25, what is the value of 6x − 5?",
    choices: ["13", "25", "31", "36"],
    answer: 2,
    why: "Subtract 7 from both sides to get 3x = 18, so x = 6. Then 6x − 5 = 36 − 5 = 31.",
  },
  "Advanced Math": {
    prompt: "What is the positive solution to the equation x² − 5x − 14 = 0?",
    choices: ["2", "5", "7", "14"],
    answer: 2,
    why: "The left side factors as (x − 7)(x + 2), so x = 7 or x = −2. The positive solution is 7.",
  },
  "Problem-Solving and Data Analysis": {
    prompt:
      "A store raises the price of a $40 jacket by 25%. Later it takes 20% off the new price. What is the final price of the jacket?",
    choices: ["$38", "$40", "$42", "$45"],
    answer: 1,
    why: "Raising $40 by 25% gives $50. Taking 20% off $50 removes $10, which leaves $40. The two percents are taken of different amounts, so they cancel here.",
  },
  "Geometry and Trigonometry": {
    prompt: "A right triangle has legs of length 9 and 12. What is the length of its hypotenuse?",
    choices: ["13", "15", "18", "21"],
    answer: 1,
    why: "By the Pythagorean theorem, the hypotenuse is the square root of 9² + 12² = 81 + 144 = 225, which is 15.",
  },
};

/** What a question says, and which choice the student gave, counted from 0. The student's own page is sent its
 *  answers without them and asks for those it draws (pastQuestions.ts): in full they were 90% of the page. */
export type Words = { picked: number; sample: Sample };

/** The most a page asks for in one read. */
export const WORDS_AT_ONCE = 40;

export type Listed = Partial<Words> & {
  id: string;
  /** The bank's question, for a real answer: bookmarks and flags are saved against it. */
  questionId?: string;
  /** Its session kept the question as it was asked, which asking about it or for one like it needs. */
  kept?: boolean;
  /** What its choices were shuffled by, so an answer about it names the letters on the screen. */
  seed?: string;
  /** Its place in its session, counted from 1. */
  number: number;
  /** A full-length exam's question: its module and its place there, as the exam numbers it. */
  place?: { module: 1 | 2; number: number };
  day: number;
  mode: Mode;
  session: string;
  sessionName: string;
  found: Found;
  right: boolean;
  /** A miss a review can bring back: whether it was answered right since. Nothing on any other answer. */
  fixed?: boolean;
  seconds: number;
  bookmarked: boolean;
  /** Flagged for the tutor (Cohort and Private students). A flagged question is bookmarked too. */
  flagged: boolean;
  /** A full-length exam's question. Everyone sits the same exams, so it is never sent in Chat. */
  exam?: true;
};
/** An answer with its question's own words. */
export type Asked = Listed & Words;
export const isWhole = (q: Listed): q is Asked => q.sample !== undefined;

export type Session = {
  id: string;
  day: number;
  mode: Mode;
  /** A skill set is named for its skill; everything else for its kind. */
  name: string;
  asked: Listed[];
  right: number;
  seconds: number;
  /** When it was begun, in minutes after midnight (a stand-in until sessions are logged). */
  at: number;
  /** A full-length exam's score. */
  score?: number;
  /** The skill a skill set was started for, by name. */
  setOn?: string;
  /** What its questions' choices were shuffled by, when they were (lib/quiz/shuffle.ts). */
  seed?: string;
};

/** A real sitting as the server sends it: plain data, each answer filed under its skill by name. */
export type RealSitting = Omit<Session, "asked" | "right" | "seconds"> & {
  /** The exact moment it was begun: the log holds it back until everything after it is in (earlierSittings.ts). */
  began?: string;
  asked: RealAnswer[];
};
export type RealAnswer = Omit<
  Listed,
  "found" | "session" | "sessionName" | "day" | "mode" | "number" | "seed"
> & { skill: string };

/** The newest set on a skill, with its answers. A set says itself which skill it was started for, whatever its
 *  questions are filed under; an older one is known by the questions that are filed under the skill. `begun`: how many
 *  are answered in the one still going on, which is no last set yet. */
export function lastSetOn(
  skill: string,
  sittings: readonly RealSitting[],
  begun = 0
): RealSitting | null {
  for (const s of sittings) {
    if (s.mode !== "skill") continue;
    if (s.setOn === skill) {
      // only the newest can be the one going on
      const going = begun > 0 && s.asked.length <= begun;
      begun = 0;
      if (going) continue;
      return s;
    }
    const asked = s.setOn ? [] : s.asked.filter((q) => q.skill === skill);
    if (asked.length) return { ...s, asked };
  }
  return null;
}

/** A full-length exam numbers its questions in each module: its 69th is module 1's 15th in Math. The answer's name
 *  holds the module and the place (lib/portal/mistakes.ts). */
const examPlace = (id: string): Pick<Listed, "place"> => {
  const at = id.startsWith("e:") ? Number(id.slice(id.lastIndexOf(":") + 1)) : NaN;
  return Number.isInteger(at)
    ? { place: { module: Math.floor(at / 100) % 2 ? 2 : 1, number: (at % 100) + 1 } }
    : {};
};

/** What a question is called: "Question 15, module 1" in an exam, "Question 3" anywhere else. */
export const numbered = (q: Pick<Listed, "number" | "place">): string =>
  q.place ? `Question ${q.place.number}, module ${q.place.module}` : `Question ${q.number}`;

/** A real student's sittings, newest first, in the page's own shape. `skills` are the student's own
 *  (useSkills), so each skill shows their real level, not the design page's stand-in. `mistakes`: whether a
 *  miss is fixed comes from there, since the review that fixed it may not be among these sittings. */
export function fromReal(
  sittings: readonly RealSitting[],
  skills?: Record<Section, { name: string; skills: Skill[] }[]>,
  mistakes?: Ledger
): Session[] {
  const found: Found[] = skills
    ? SECTIONS.flatMap((section) =>
        skills[section].flatMap((domain) =>
          domain.skills.map((skill) => ({ section, domain: domain.name, skill }))
        )
      )
    : everySkill;
  const byName = new Map(found.map((f) => [f.skill.name, f]));
  const missed = mistakes ? null : missedSince(sittings);
  const left = new Set(mistakes?.left.map((m) => m.id));
  const gone = new Set(mistakes?.gone);
  const isFixed = (id: string) =>
    missed ? missed.get(id)?.fixed : gone.has(id) ? undefined : !left.has(id);
  return sittings.map((s) => {
    // an answer whose skill this page's list does not hold (a page open since before the list changed)
    // is left out, never filed under some other skill
    const asked = s.asked.flatMap(({ skill, ...q }, i): Listed[] => {
      const place = byName.get(skill);
      return place
        ? [
            {
              ...q,
              number: i + 1,
              ...examPlace(q.id),
              day: s.day,
              mode: s.mode,
              session: s.id,
              sessionName: s.name,
              found: place,
              ...(s.seed ? { seed: s.seed } : {}),
              ...(!q.right && q.questionId && canReview(s.id)
                ? { fixed: isFixed(q.questionId) }
                : {}),
            },
          ]
        : [];
    });
    return {
      ...s,
      asked,
      right: asked.filter((q) => q.right).length,
      seconds: asked.reduce((n, q) => n + q.seconds, 0),
    };
  });
}

/** The sessions with the questions answered right since they were read (justDone.tsx): fixed. */
export const putRight = (sessions: Session[], right: ReadonlySet<string>): Session[] =>
  right.size
    ? sessions.map((s) => ({
        ...s,
        asked: s.asked.map((q) =>
          q.fixed === false && q.questionId && right.has(q.questionId) ? { ...q, fixed: true } : q
        ),
      }))
    : sessions;

/** The same "random" number every time for the same day and purpose. */
const noise = (a: number, b: number, c = 0) => {
  const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return v - Math.floor(v);
};
const of = (section: Section) => everySkill.filter((f) => f.section === section);

/** Every session, newest first. */
export function sittingsOf(student: Student, logs: DayLog[]): Session[] {
  const rw = of("Reading and Writing");
  const math = of("Math");
  const all = everySkill;
  const out: Session[] = [];
  for (let day = student.days; day >= 0; day--) {
    const log = logs[day];
    if (!log.questions) continue;
    // the day in the order it was sat: an exam first, then the Daily 10, the challenge question, the
    // skill sets and the short timed work
    const drafts: { mode: Mode; name: string; skills: Found[] }[] = [];
    if (log.exam)
      drafts.push({
        mode: "exam",
        name: `${MODES.exam} ${log.exam}`,
        skills: [
          ...Array.from({ length: 54 }, (_, i) => rw[i % rw.length]),
          ...Array.from({ length: 44 }, (_, i) => math[i % math.length]),
        ],
      });
    if (log.daily10) {
      const start = Math.floor(noise(day, 11) * all.length);
      drafts.push({
        mode: "daily",
        name: MODES.daily,
        skills: Array.from({ length: 10 }, (_, i) => all[(start + i * 7) % all.length]),
      });
    }
    if (log.challenge)
      drafts.push({
        mode: "challenge",
        name: MODES.challenge,
        skills: [all[Math.floor(noise(day, 12) * all.length)]],
      });
    for (let s = 0; s < log.sets; s++) {
      const found = all[Math.floor(noise(day, 13, s) * all.length)];
      drafts.push({ mode: "skill", name: found.skill.name, skills: Array(8).fill(found) });
    }
    for (let f = 0; f < log.fives; f++) {
      const mode: Mode =
        log.fives === 2 ? (f ? "endless" : "trial") : noise(day, 14) < 0.5 ? "trial" : "endless";
      const side = noise(day, 15, f) < 0.5 ? rw : math;
      const start = Math.floor(noise(day, 16, f) * side.length);
      drafts.push({
        mode,
        name: MODES[mode],
        skills: Array.from({ length: 5 }, (_, i) => side[(start + i * 5) % side.length]),
      });
    }
    // as many right answers as the day's log says, spread over the day's questions
    const total = drafts.reduce((n, d) => n + d.skills.length, 0);
    const right = new Set(
      Array.from({ length: total }, (_, n) => n)
        .sort((a, b) => noise(day, 17, a) - noise(day, 17, b))
        .slice(0, log.correct)
    );
    let n = 0;
    const sessions = drafts.map((draft, k): Session => {
      const id = `${day}-${k}`;
      const asked = draft.skills.map((found, i): Asked => {
        const at = n++;
        const ok = right.has(at);
        const sample = SAMPLES[found.domain];
        const marked = noise(day, 19, at) < (ok ? 0.012 : 0.06);
        return {
          id: `${id}-${i}`,
          number: i + 1,
          day,
          mode: draft.mode,
          session: id,
          sessionName: draft.name,
          found,
          right: ok,
          ...(ok ? {} : { fixed: noise(day, 24, at) < (day < student.days - 3 ? 0.97 : 0.3) }),
          seconds: Math.max(
            12,
            Math.round(
              log.pace *
                (found.section === "Math" ? 1.17 : 0.86) *
                (ok ? 0.92 : 1.22) *
                (0.65 + noise(day, 18, at) * 0.7) *
                (draft.mode === "trial" ? 0.7 : 1)
            )
          ),
          picked: ok ? sample.answer : (sample.answer + 1 + Math.floor(noise(day, 20, at) * 3)) % 4,
          sample,
          bookmarked: marked,
          flagged: marked && noise(day, 21, at) < 0.4,
        };
      });
      return {
        id,
        day,
        mode: draft.mode,
        name: draft.name,
        asked,
        right: asked.filter((q) => q.right).length,
        seconds: asked.reduce((sum, q) => sum + q.seconds, 0),
        at: 0,
        score: draft.mode === "exam" ? student.exams[log.exam - 1].score : undefined,
      };
    });
    // the day's times: an exam begins in the morning, other days in the late afternoon, and each
    // sitting follows the one before after a short rest
    let at =
      log.exam > 0
        ? 9 * 60 + Math.floor(noise(day, 22, 0) * 4) * 15
        : 15 * 60 + 30 + Math.floor(noise(day, 22, 0) * 16) * 15;
    for (const [i, s] of sessions.entries()) {
      s.at = at;
      at += Math.ceil(s.seconds / 60) + 2 + Math.floor(noise(day, 23, i) * 9);
    }
    // the day's last sitting comes first
    out.push(...sessions.reverse());
  }
  return out;
}

/** What the log is narrowed to. Each list may hold several choices, and an empty list means all of
 *  them (founder, 2026-11-16: "you should be able to select multiple, so I can look at my mistakes on
 *  daily 10 and skill sets if I want"). */
export type Sift = { modes: Mode[]; domains: string[] };
export const NO_SIFT: Sift = { modes: [], domains: [] };
export const sifted = (sift: Sift) => sift.modes.length + sift.domains.length > 0;
export const fits = (q: Listed, sift: Sift) =>
  (!sift.modes.length || sift.modes.includes(q.mode)) &&
  (!sift.domains.length || sift.domains.includes(q.found.domain));

/** How far back the log looks (founder, 2026-12-28: "day, week, month, 3 months, and year"), in days, today
 *  among them. */
export const SPANS = { Day: 1, Week: 7, Month: 30, "3 months": 91, Year: 365 } as const;
export type Span = keyof typeof SPANS;
export const SPAN_NAMES = Object.keys(SPANS) as Span[];

/** What the list holds. */
export const SHOWN = ["To fix", "Missed twice", "Bookmarks", "Fixed", "Sessions"] as const;
export type Shown = (typeof SHOWN)[number];

/** The activities as a filter names them. */
export const MODES_MANY: Record<Mode, string> = {
  skill: "Skill sets",
  daily: "Daily 10",
  exam: "Full-length exams",
  check: "Level check",
  challenge: "Challenge questions",
  trial: "Time trials",
  endless: "Endless mode",
  review: "Mistake sets",
};

/** Every question that was missed, once, at its newest miss. `asked` newest first. */
export function missesOf(asked: readonly Listed[]): Listed[] {
  const seen = new Set<string>();
  return asked.filter((q) => {
    const id = q.questionId ?? q.id;
    if (q.fixed === undefined || seen.has(id)) return false;
    return seen.add(id);
  });
}

/** The questions still to put right among `asked` (newest first), each once, newest miss first. */
export function toFix(asked: readonly Listed[]): { left: string[]; fixed: number } {
  const misses = missesOf(asked);
  const left = misses.filter((q) => !q.fixed).map((q) => q.questionId ?? q.id);
  return { left, fixed: misses.length - left.length };
}

/** A mark is the question's, not the answer's: one asked twice carries it in both places. */
export const markKey = (q: Listed) => q.questionId ?? q.id;
/** Each question once, as it was last asked (the list is newest first). */
export function onceEach(asked: readonly Listed[]): Listed[] {
  const seen = new Set<string>();
  return asked.filter((q) => !seen.has(markKey(q)) && !!seen.add(markKey(q)));
}

/** The questions missed more than once among `asked`. */
export function missedTwice(asked: readonly Listed[]): Set<string> {
  const once = new Set<string>();
  const twice = new Set<string>();
  for (const q of asked) {
    if (q.right || !q.questionId) continue;
    if (once.has(q.questionId)) twice.add(q.questionId);
    once.add(q.questionId);
  }
  return twice;
}
