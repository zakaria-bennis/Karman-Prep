import { describe, expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import {
  ENGLISH_IDS,
  MATH_IDS,
  asClasses,
  ENGLISH_CLASSES,
  MATH_CLASSES,
  firstAim,
  gainsByClass,
  readClasses,
  taught,
  type Classes,
} from "./classes";
import { classesSchema } from "./classes-schema";
import { buildDay, type Student } from "./engine";
import { buildPlan, skillOrder } from "./level-check-plan";
import { skillsNow } from "./read";
import { studentOf } from "./student";

const math = (id: Classes["math"], english: Classes["english"] = null): Classes => ({
  math: id,
  english,
});
const known = [
  { id: "m-nonlinear-systems", right: 0, total: 1 },
  { id: "m-area-and-perimeter", right: 0, total: 1 },
  { id: "m-percentages", right: 1, total: 1 },
  { id: "rw-text-structure", right: 0, total: 1 },
];
const mathOf = (classes: Classes | null) =>
  skillOrder(known, classes)
    .list.map((s) => s.id)
    .filter((id) => id.startsWith("m-"));
const plan = (classes?: Classes | null) =>
  buildPlan({ known, today: new Date(2026, 11, 30), satDate: null, hours: 5, classes });
const day = (classes: Classes | null, over: Partial<Student> = {}) => {
  const skills = skillsNow({ levels: {}, answers: [], sets: [] });
  return buildDay({
    day: "2027-01-05",
    student: {
      skills: gainsByClass(skills, classes),
      satDate: null,
      size: 3,
      studyDays: [0, 1, 2, 3, 4, 5, 6],
      strong: { "Reading and Writing": false, Math: false },
      classes,
      ...over,
    },
    history: [],
    focus: null,
  });
};

describe("without a class the plan is the one it always was", () => {
  it("for a student never asked, and for none right now", () => {
    expect(plan(null)).toEqual(plan());
    expect(plan(math("none", "none"))).toEqual(plan());
    expect(day(math("none", "none"))).toEqual(day(null));
  });
  it("and an English class alone does not reorder it", () => {
    expect(plan(math(null, "ap_literature"))).toEqual(plan());
  });
  it("and a value we do not know is no class", () => {
    expect(readClasses({ classes: { math: "ap_physics", english: null } })).toBeNull();
    expect(readClasses({})).toBeNull();
  });
});

describe("a class orders the skills and never drops one", () => {
  it("keeps every skill, for every class", () => {
    const all = skillOrder(known)
      .list.map((s) => s.id)
      .sort();
    for (const [id] of MATH_CLASSES)
      expect(
        skillOrder(known, math(id))
          .list.map((s) => s.id)
          .sort()
      ).toEqual(all);
    expect(all).toHaveLength(SKILLS72.length);
  });
  it("Geometry: a missed Geometry skill first, the missed Algebra 2 one with its class", () => {
    const order = mathOf(math("geometry"));
    expect(order[0]).toBe("m-area-and-perimeter");
    expect(order.indexOf("m-nonlinear-systems")).toBeGreaterThan(
      order.indexOf("m-solving-linear-equations")
    );
  });
  it("Integrated Math 1 has not had quadratics, Algebra 1 has them now", () => {
    expect(taught("m-solving-quadratics", math("integrated_1"))).toBe("later");
    expect(taught("m-solving-quadratics", math("algebra_1"))).toBe("now");
  });
  it("gives Calculus, AB and BC the same plan, starting finished classes with a set", () => {
    const bc = plan(math("ap_calculus_bc"));
    expect(plan(math("calculus"))).toEqual(bc);
    expect(plan(math("ap_calculus_ab"))).toEqual(bc);
    const first = bc.weeks
      .flatMap((w) => w.days.flatMap((d) => d.work))
      .find((w) => w.skill?.id === "m-solving-linear-equations");
    expect(first?.type).toBe("set");
  });
  it("AP Statistics speaks for the data skills only", () => {
    expect(taught("m-probability", math("ap_statistics"))).toBe("finished");
    expect(taught("m-circles", math("ap_statistics"))).toBeNull();
  });
});

describe("real answers overrule the class", () => {
  it("after four answers, or two misses", () => {
    const g = math("geometry");
    expect(taught("m-polynomials", g, { answered: 3, missed: 1 })).toBe("later");
    expect(taught("m-polynomials", g, { answered: 4, missed: 0 })).toBeNull();
    expect(taught("m-polynomials", g, { answered: 2, missed: 2 })).toBeNull();
  });
});

describe("the first sets", () => {
  const none = { answered: 0, missed: 0 };
  it("are harder in Calculus, Honors and AP English, easier for English learners", () => {
    for (const id of ["calculus", "ap_calculus_ab", "ap_calculus_bc"] as const)
      expect(firstAim("m-circles", math(id), none, true)).toBe("harder");
    expect(firstAim("m-circles", math("ap_precalculus"), none, true)).toBeUndefined();
    for (const [id] of ENGLISH_CLASSES)
      expect(firstAim("rw-main-idea", math(null, id), none, true)).toBe(
        id === "esl" ? "easier" : id === "regular" ? undefined : "harder"
      );
  });
  it("stop being harder at the first miss, and stop following the class after four answers", () => {
    const c = math("ap_calculus_bc", "esl");
    expect(firstAim("m-circles", c, { answered: 1, missed: 1 }, true)).toBeUndefined();
    expect(firstAim("rw-main-idea", c, { answered: 4, missed: 1 }, true)).toBeUndefined();
  });
  it("are not harder for a student whose score in the section is not strong", () => {
    expect(firstAim("m-circles", math("ap_calculus_bc"), none, false)).toBeUndefined();
    expect(firstAim("rw-main-idea", math(null, "esl"), none, false)).toBe("easier");
  });
  it("reach the day's own tasks", () => {
    const strong = { "Reading and Writing": true, Math: true };
    const tasks = day(math("ap_calculus_bc"), { strong });
    const own = tasks.filter((t) => t.skillId.startsWith("m-"));
    expect(own.length).toBeGreaterThan(0);
    for (const t of own) expect([t.type, t.aim]).toEqual(["set", "harder"]);
  });
});

it("a strong student still gets the lesson of a class they have not had", () => {
  const strong = { "Reading and Writing": true, Math: true };
  const only = (classes: Classes | null) => {
    const skills = skillsNow({ levels: {}, answers: [], sets: [] });
    for (const id in skills) skills[id].gain = id === "m-polynomials" ? 9 : 0;
    return day(classes, { strong, skills }).find((t) => t.skillId === "m-polynomials")?.type;
  };
  expect(only(null)).toBe("set");
  expect(only(math("geometry"))).toBe("lesson");
});

it("the first week on Today is the one the result page shows, with a class", () => {
  const classes = math("ap_precalculus");
  const check = { day: "2026-12-30", mode: null, skillId: null, rose: false, tested: known };
  const choice = { hours: 5, days: [1, 2, 3, 4, 6] };
  const student = studentOf({
    ...{ today: "2026-12-31", levels: {}, answers: [], toReview: ["m-circles"], runs: [check] },
    ...{ scores: [], exams: [], goal: null, satDate: null, choice, packs: [], classes },
  });
  const week = buildPlan({
    known,
    today: new Date(2026, 11, 30),
    satDate: null,
    hours: 5,
    studyDays: choice.days,
    classes,
  }).weeks[0].days;
  for (const d of week) {
    const tasks = buildDay({ day: d.day, student, history: [], focus: null });
    const named = (list: { type: string; id?: string }[]) => list.map((x) => `${x.type} ${x.id}`);
    expect(
      named(tasks.filter((t) => t.type !== "review").map((t) => ({ type: t.type, id: t.skillId })))
    ).toEqual(
      named(
        d.work
          .filter((w) => w.skill && d.skills.some((s) => s.id === w.skill!.id))
          .map((w) => ({ type: w.type, id: w.skill!.id }))
      )
    );
  }
});

it("reads classes in the browser exactly as the server checks them", () => {
  const good = { math: MATH_IDS[1], english: null };
  for (const value of [
    good,
    { math: null, english: ENGLISH_IDS[0] },
    { ...good, more: 1 },
    { math: "nope", english: null },
    { math: null },
    { math: 3, english: null },
    [null, null],
    "math",
    null,
    undefined,
  ]) {
    const checked = classesSchema.safeParse(value);
    expect(asClasses(value)).toEqual(checked.success ? checked.data : null);
  }
});
