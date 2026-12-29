import { describe, expect, it } from "vitest";
import { addDayKey, dayStart } from "@/lib/dates/calendar-days";
import { SKILLS72, skill72 } from "@/lib/skills/ids72";
import { EXAMS_PER_WEEK } from "@/lib/exams/start-rule";
import { PRO_GUARANTEE } from "@/lib/marketing/offer";
import {
  ALL_MISTAKES,
  buildDay,
  DAILY_THINGS,
  examDue,
  lean,
  MOST_THINGS,
  packOrder,
  planOpenOnFree,
  weekFocus,
  type ExamGoal,
  type PlanTask,
  type StoredDay,
  type Student,
} from "./engine";
import type { SkillNow } from "./read";

const DAY = "2026-12-22"; // a Tuesday
const YESTERDAY = "2026-12-21";
const RW = "rw-main-idea";
const now = (over: Partial<SkillNow> = {}): SkillNow => ({
  level: 0,
  reading: "unknown",
  answered: 0,
  missed: 0,
  gain: 1,
  flat: 0,
  lastSet: null,
  ...over,
});
const every = (over: Partial<SkillNow> = {}, special: Record<string, Partial<SkillNow>> = {}) =>
  Object.fromEntries(SKILLS72.map((s) => [s.id, now({ ...over, ...special[s.id] })]));
/** Only these skills have anything left in them. */
const only = (special: Record<string, Partial<SkillNow>>) =>
  Object.fromEntries(
    SKILLS72.map((s) => [
      s.id,
      special[s.id] ? now({ gain: 9, ...special[s.id] }) : now({ level: 3, reading: "fine" }),
    ])
  );
const student = (over: Partial<Student> = {}): Student => ({
  skills: every(),
  satDate: null,
  size: 2,
  studyDays: [0, 1, 2, 3, 4, 5, 6],
  strong: { "Reading and Writing": false, Math: false },
  ...over,
});
const build = (
  over: Partial<Student> = {},
  history: StoredDay[] = [],
  day = DAY,
  focus: string[] = []
) =>
  buildDay({ day, student: student(over), history, focus: { week: "2026-12-20", skills: focus } });
const task = (over: Partial<PlanTask> = {}): PlanTask => {
  const t = { type: "set" as const, skillId: RW, why: "", since: YESTERDAY, ...over };
  return { ...t, id: `${t.type}:${t.skillId}:${t.since}` };
};
const strong = { "Reading and Writing": true, Math: true };

describe("what mends a skill", () => {
  const work = (now: Partial<SkillNow>, over: Partial<Student> = {}, history: StoredDay[] = []) =>
    build({ skills: only({ [RW]: now }), ...over }, history).find((t) => t.type !== "cards");

  it("a skill not known: its lesson, then an easier set", () => {
    const gap = { reading: "gap" as const, answered: 6, missed: 5, level: 1 };
    expect(work(gap)).toMatchObject({ type: "lesson", skillId: RW });
    const learnt = [{ day: YESTERDAY, tasks: [task({ type: "lesson", done: true })] }];
    expect(work(gap, {}, learnt)).toMatchObject({ type: "set", aim: "easier", skillId: RW });
  });

  it("the basics known, the hard ones missed: a harder set", () => {
    expect(work({ reading: "ceiling", level: 2, answered: 9 })).toMatchObject({ aim: "harder" });
  });

  it("right but slow: a time trial; rushing: a set taken slower", () => {
    expect(work({ reading: "slow", level: 2, answered: 9 })?.type).toBe("trial");
    expect(work({ reading: "rushing", level: 1, answered: 9 })).toMatchObject({
      type: "set",
      why: "Let's take this one slower",
    });
  });

  it("a slow skill at Silver takes turns, a trial then a set, for only a set makes it Gold", () => {
    const slow = { reading: "slow" as const, level: 2, answered: 9 };
    const given = (type: "trial" | "set", day: string, over: Partial<PlanTask> = {}) => ({
      day,
      tasks: [task({ type, since: day, done: true, ...over })],
    });
    const first = given("trial", "2026-12-18");
    const set = work(slow, {}, [first]);
    expect(set).toMatchObject({ type: "set", skillId: RW });
    // never an easier one, which cannot make it Gold
    expect(set?.aim).toBeUndefined();
    expect(work(slow, {}, [first, given("set", "2026-12-20")])?.type).toBe("trial");
    // timed beside another skill counts as its turn too
    const beside = { skillId: "rw-key-details", skills: ["rw-key-details", RW] };
    expect(work(slow, {}, [given("trial", "2026-12-18", beside)])?.type).toBe("set");
    // Gold already: timed again until its fastest pace
    expect(work({ ...slow, level: 3 }, {}, [first])?.type).toBe("trial");
  });

  it("a slow skill at Silver gets its set in a week that has had its time trials", () => {
    const others = ["m-circles", "m-triangles"].map((skillId, i) => ({
      day: `2026-12-2${i}`,
      tasks: [task({ type: "trial", skillId, since: `2026-12-2${i}`, done: true })],
    }));
    expect(work({ reading: "slow", level: 2, answered: 9 }, {}, others)?.type).toBe("set");
  });

  it("a Silver skill that is going fine gets a set", () => {
    expect(work({ reading: "fine", level: 2, answered: 12 })?.type).toBe("set");
  });

  it("times what is known, two or three skills of a kind together, never one still being learned", () => {
    const known = { reading: "fine" as const, level: 3, answered: 12 };
    const skills = only({
      "m-circles": { reading: "slow", level: 2, answered: 9, gain: 20 },
      "m-lines-and-angles": known,
      "m-triangles": known,
      "m-percentages": known,
      "m-right-triangles": { reading: "gap", level: 1, answered: 9 },
    });
    const trial = (over: typeof skills) =>
      build({ skills: { ...skills, ...over }, size: 3 }).find((t) => t.type === "trial");
    expect(trial({})?.skills).toEqual(["m-circles", "m-lines-and-angles", "m-triangles"]);
    // passed at the fastest pace: timed no more
    const rest = trial({ "m-triangles": now({ ...known, fastest: true }) })?.skills;
    expect(rest).toEqual(["m-circles", "m-lines-and-angles", "m-percentages"]);
  });

  it("forgotten: a review, unless there is nothing left to put right", () => {
    const forgot = { reading: "forgot" as const, level: 2, answered: 12 };
    expect(work(forgot)?.type).toBe("review");
    expect(work(forgot, { toReview: [] })?.type).toBe("set");
  });

  it("gives a strong student questions, not a first lesson", () => {
    expect(work({})?.type).toBe("lesson");
    expect(work({}, { strong })?.type).toBe("set");
  });

  it("leaves a mastered skill alone until it slips", () => {
    expect(build({ skills: only({}) })).toEqual([]);
    expect(work({ level: 3, reading: "forgot", answered: 12 })?.type).toBe("review");
  });

  it("never tells the student how many they missed", () => {
    for (const reading of [
      "gap",
      "ceiling",
      "slow",
      "rushing",
      "doubting",
      "forgot",
      "shaky",
    ] as const)
      for (const flat of [0, 2, 3])
        for (const t of build({ skills: every({ reading, flat, level: 1, answered: 9 }) }))
          expect(t.why).not.toMatch(/\d|miss|wrong|fail|stuck/i);
  });
});

describe("a skill that stops moving", () => {
  const stuck = { reading: "gap" as const, level: 1, answered: 12, flat: 2 };
  const id = "m-solving-quadratics";
  const day = (now: Partial<SkillNow>, over: Partial<Student> = {}) =>
    build({ skills: { ...only({ [id]: { ...stuck, ...now } }), ...under }, ...over });
  const under = { "m-expanding-and-factoring": now({ level: 1, gain: 0 }) };

  it("sends a struggling student to the skill under it, then back to an easier set", () => {
    expect(day({ lastSet: YESTERDAY })[0]).toMatchObject({
      type: "lesson",
      skillId: "m-expanding-and-factoring",
    });
    expect(day({ lastSet: "2026-12-18" })[0]).toMatchObject({ skillId: id, aim: "easier" });
  });

  it("gives a strong student harder ones, spread out", () => {
    expect(day({ lastSet: YESTERDAY }, { strong }).some((t) => t.skillId === id)).toBe(false);
    expect(day({ lastSet: "2026-12-19" }, { strong })[0]).toMatchObject({
      skillId: id,
      aim: "harder",
    });
  });

  it("rests two weeks after four sets with no gain", () => {
    expect(day({ flat: 4, lastSet: "2026-12-12" }).some((t) => t.skillId === id)).toBe(false);
    expect(day({ flat: 4, lastSet: "2026-12-08" })[0]).toMatchObject({
      type: "lesson",
      skillId: id,
    });
  });
});

describe("the day", () => {
  it("is the size their hours give, in both sections, focus skills first", () => {
    expect(build()).toHaveLength(2);
    expect(build({ size: 1 })).toHaveLength(1);
    expect(new Set(build().map((t) => skill72(t.skillId)?.section)).size).toBe(2);
    const ids = build({}, [], DAY, ["m-lines-and-angles", RW]).map((t) => t.skillId);
    expect(ids.sort()).toEqual(["m-lines-and-angles", RW]);
  });

  it("has nothing new on a day they do not study", () => {
    expect(build({ studyDays: [1, 3] })).toEqual([]);
  });

  it("adds one after a day all done, and takes one off when most is left", () => {
    const at = (day: string, done: boolean, ids: string[]) => ({
      day,
      tasks: ids.map((skillId) => task({ skillId, since: day, done })),
    });
    const ids = ["m-circles", "m-lines-and-angles", "m-probability"];
    const fresh = (h: StoredDay[]) => build({}, h).filter((t) => t.since === DAY).length;
    expect(fresh([at(YESTERDAY, true, ids)])).toBe(3);
    expect(fresh([at(YESTERDAY, false, ids)])).toBe(1);
  });

  it("carries work over for three days, and starts afresh after three away", () => {
    const left = (day: string) => [{ day, tasks: [task({ since: day })] }];
    expect(build({}, left(YESTERDAY)).some((t) => t.since === YESTERDAY)).toBe(true);
    expect(build({}, left("2026-12-19")).every((t) => t.since === DAY)).toBe(true);
  });

  it("tries a lesson the day after it", () => {
    const history = [{ day: YESTERDAY, tasks: [task({ type: "lesson", done: true })] }];
    expect(build({}, history)[0]).toMatchObject({ type: "set", skillId: RW });
  });

  it("starts nothing new in the SAT's last week, and nothing in its last two days", () => {
    expect(build({ satDate: "2026-12-28" }).some((t) => t.type === "lesson")).toBe(false);
    expect(build({ satDate: "2026-12-24" })).toEqual([]);
    expect(build({ satDate: "2026-12-05" })).toHaveLength(2);
  });

  it("holds at every size, done or not: eight things, one of a skill, something new", () => {
    for (const size of [1, 2, 3])
      for (const done of [true, false]) {
        const history: StoredDay[] = [];
        for (let i = 0, day = DAY; i < 40; i++, day = addDayKey(day, 1)) {
          const tasks = build({ size }, history, day).map((t) => ({ ...t, done }));
          expect(tasks.length + DAILY_THINGS).toBeLessThanOrEqual(MOST_THINGS);
          expect(tasks.filter((t) => t.since === day).length).toBeLessThanOrEqual(3);
          expect(tasks.some((t) => t.since === day)).toBe(true);
          expect(new Set(tasks.map((t) => t.skillId)).size).toBe(tasks.length);
          expect(tasks.filter((t) => t.type === "cards").length).toBeLessThanOrEqual(1);
          history.push({ day, tasks });
        }
      }
  });
});

describe("the first week", () => {
  const opening: Student["opening"] = [
    { day: YESTERDAY, kind: "rest", skills: [] },
    {
      day: DAY,
      kind: "practice",
      skills: [
        { id: "m-circles", was: "missed" },
        { id: RW, was: "untested" },
        { id: "m-lines-and-angles", was: "right" },
      ],
    },
    { day: "2026-12-23", kind: "review", skills: [] },
  ];
  it("is the skills the result page named, whatever has most to gain", () => {
    expect(build({ opening }, [], YESTERDAY)).toEqual([]);
    expect(build({ opening, size: 1 }).map((t) => [t.type, t.skillId])).toEqual([
      ["lesson", "m-circles"],
      ["lesson", RW],
      ["set", "m-lines-and-angles"],
    ]);
    expect(build({ opening }, [], "2026-12-23")[0]).toMatchObject({
      type: "review",
      skillId: ALL_MISTAKES,
    });
  });
});

describe("the week's focus", () => {
  it("is three or four skills with the most to gain, in both sections", () => {
    const skills = every(
      {},
      { "m-lines-and-angles": { gain: 9 }, [RW]: { gain: 8 }, "m-circles": { gain: 7 } }
    );
    const focus = (size: number) => weekFocus(DAY, student({ skills, size }), []);
    expect(focus(2).week).toBe("2026-12-20");
    expect(focus(2).skills).toHaveLength(3);
    expect(focus(3).skills).toHaveLength(4);
    expect(focus(3).skills.slice(0, 3)).toEqual(["m-lines-and-angles", RW, "m-circles"]);
  });
  it("leans to the section with more to gain, never past 70%", () => {
    expect(lean(every())).toBeCloseTo(
      SKILLS72.filter((s) => s.section === "Reading and Writing").length / SKILLS72.length
    );
    const math = Object.fromEntries(
      SKILLS72.map((s) => [s.id, now({ gain: s.section === "Math" ? 9 : 0.1 })])
    );
    expect(lean(math)).toBeCloseTo(0.3);
  });
});

describe("the plan's flashcards", () => {
  const run = (size: number, packs: string[] = []) => {
    const history: StoredDay[] = [];
    for (let i = 0, day = DAY; i < 6; i++, day = addDayKey(day, 1))
      history.push({
        day,
        tasks: build({ size, packs }, history, day).map((t) => ({ ...t, done: true })),
      });
    return history.map((d) => d.tasks.find((t) => t.type === "cards")?.skillId);
  };
  it("are the transitions first, or the words for a student who misses words; each pack once", () => {
    expect(packOrder().slice(0, 9)).toEqual([
      ...[1, 2, 3, 4, 5, 6, 7].map((n) => `transitions-${n}`),
      "words-1",
      "prefixes-1",
    ]);
    expect(packOrder("words")[0]).toBe("words-1");
    expect(new Set(packOrder("words")).size).toBe(packOrder().length);
  });
  it("come every other day from the second day, and more rarely on a small plan", () => {
    const [a, b, c] = [1, 2, 3].map((n) => `transitions-${n}`);
    expect(run(2)).toEqual([undefined, a, undefined, b, undefined, c]);
    expect(run(2, [a])[1]).toBe(b);
    expect(run(1).filter(Boolean)).toHaveLength(1);
  });
  it("are the ones that are back once there are ten, in a new pack's place", () => {
    const first = { day: DAY, tasks: build({ size: 2 }).map((t) => ({ ...t, done: true })) };
    const second = (cardsBack: number) => {
      const day = addDayKey(DAY, 1);
      return build({ size: 2, cardsBack }, [first], day);
    };
    expect(second(9).find((t) => t.type === "cards")?.skillId).toBe("transitions-1");
    expect(second(10).filter((t) => t.type === "cards")).toMatchObject([{ skillId: "back" }]);
    expect(second(10)).toHaveLength(second(9).length);
  });
});

describe("the exam that is due", () => {
  const due = (over: Partial<Parameters<typeof examDue>[0]> = {}) =>
    examDue({ today: DAY, startedOn: DAY, taken: [], satDate: null, free: false, ...over });
  it("is the first Saturday two days or more after the plan begins", () => {
    expect(due()).toBe("2026-12-26");
    expect(due({ today: "2026-12-25", startedOn: "2026-12-25" })).toBe("2027-01-02");
  });
  it("is on their last study day when Saturday is not one", () => {
    expect(dayStart(due({ weekday: 4 })!).getDay()).toBe(4);
  });
  it("moves on a week when its Saturday passes, and comes every second week", () => {
    expect(due({ today: "2026-12-27" })).toBe("2027-01-02");
    expect(due({ today: "2026-12-27", taken: ["2026-12-26"] })).toBe("2027-01-09");
  });
  it("is one only on Free", () => {
    expect(due({ free: true })).toBe("2026-12-26");
    expect(due({ free: true, taken: ["2026-12-20"] })).toBeNull();
  });
  it("stays out of the SAT's own week", () => {
    expect(due({ satDate: "2026-12-29" })).toBeNull();
    expect(due({ satDate: "2027-03-06" })).toBe("2026-12-26");
  });
});

describe("the exams of a student on the Pro guarantee", () => {
  const START = "2027-01-04"; // a Monday
  const goal: ExamGoal = {
    startDay: START,
    lastDay: addDayKey(START, PRO_GUARANTEE.windowDays - 1),
    exams: PRO_GUARANTEE.fullExams,
  };
  /** Opens the portal each day of the guarantee and takes the exam on the day it is due, unless `skip`. */
  const follow = (
    over: { weekday?: number; satDate?: string | null; skip?: (day: string) => boolean } = {},
    before: string[] = []
  ) => {
    const taken = [...before];
    for (let day = START; day <= goal.lastDay; day = addDayKey(day, 1)) {
      const due = examDue({
        today: day,
        startedOn: START,
        taken,
        satDate: over.satDate ?? null,
        free: false,
        weekday: over.weekday,
        goal,
      });
      if (due === day && !over.skip?.(day)) taken.push(day);
    }
    return taken;
  };
  const inside = (taken: string[]) => taken.filter((d) => d >= START && d <= goal.lastDay);
  /** The most exams in any 7 days. */
  const busiest = (taken: string[]) =>
    Math.max(...taken.map((d) => taken.filter((x) => x >= d && x < addDayKey(d, 7)).length));

  it("reach the count inside the days on any exam day, within the week's limit", () => {
    for (let weekday = 0; weekday < 7; weekday++) {
      const taken = follow({ weekday });
      expect(inside(taken).length).toBeGreaterThanOrEqual(goal.exams);
      expect(busiest(taken)).toBeLessThanOrEqual(EXAMS_PER_WEEK);
      // on the student's own exam day, all of them
      expect(new Set(taken.map((d) => dayStart(d).getDay()))).toEqual(new Set([weekday]));
    }
  });

  it("still reach it after three weeks away, or a slow start of six", () => {
    for (const [from, to] of [
      ["2027-02-01", "2027-02-21"],
      [START, "2027-02-14"],
    ]) {
      const taken = follow({ skip: (d) => d >= from && d <= to });
      expect(inside(taken).length).toBeGreaterThanOrEqual(goal.exams);
      expect(busiest(taken)).toBeLessThanOrEqual(EXAMS_PER_WEEK);
    }
  });

  it("reach it before the week of the SAT that ends the guarantee, and around one inside it", () => {
    for (const satDate of [
      goal.lastDay,
      addDayKey(goal.lastDay, 3),
      addDayKey(goal.lastDay, 30),
      "2027-03-06",
    ]) {
      const taken = follow({ satDate });
      expect(inside(taken).length).toBeGreaterThanOrEqual(goal.exams);
      for (const d of taken) {
        const to = (dayStart(satDate).getTime() - dayStart(d).getTime()) / 86_400_000;
        expect(to < 0 || to > 5.5, `${d} before ${satDate}`).toBe(true);
      }
    }
  });

  it("keep three days between, and count exams the student took alone", () => {
    const taken = follow({}, ["2027-01-01", "2027-01-02", "2027-01-03"]);
    expect(taken[3] >= "2027-01-08").toBe(true);
    expect(busiest(taken)).toBeLessThanOrEqual(EXAMS_PER_WEEK);
  });

  it("go back to every second week once the count is met", () => {
    const taken = Array.from({ length: goal.exams }, (_, i) => addDayKey(START, i * 5));
    const last = taken.at(-1)!;
    const plain = { today: last, startedOn: START, taken, satDate: null, free: false };
    expect(examDue({ ...plain, goal })).toBe(examDue(plain));
  });
});

it("opens the first three days of the plan on Free", () => {
  expect(planOpenOnFree(DAY, DAY)).toBe(true);
  expect(planOpenOnFree(DAY, "2026-12-24")).toBe(true);
  expect(planOpenOnFree(DAY, "2026-12-25")).toBe(false);
});
