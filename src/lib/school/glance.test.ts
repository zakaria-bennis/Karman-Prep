// One class at a glance: who stands in which group and in what order, and a headline that is true and
// kind whatever happened.
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
import {
  areasOf,
  averageOf,
  endsOf,
  groupsOf,
  homeworkShown,
  said,
  scoreOf,
  type By,
  type Glance,
  type GlanceStudent,
} from "./glance";
import type { Level72 } from "@/lib/play/types";
import { skill72 } from "@/lib/skills/ids72";
import { DOMAINS72, type Domain72Levels } from "./skills72";

const student = (name: string, over: Partial<GlanceStudent> = {}): GlanceStudent => ({
  seatId: name,
  name,
  score: null,
  taken: 0,
  days: 0,
  homework: [],
  ...over,
});
const by = (name: string, change: number, now = 1200) =>
  student(name, { score: { now, change }, taken: 2 });
const glance = (students: GlanceStudent[], over: Partial<Glance> = {}): Glance => ({
  students,
  average: averageOf(
    students.map((x) => ({
      taken: x.taken,
      now: x.score?.now ?? null,
      first: x.score ? x.score.now - x.score.change : null,
    }))
  ),
  areas: [],
  work: [],
  ...over,
});
const levels = (at: (area: number, skill: number) => Level72): Domain72Levels[] =>
  DOMAINS72.map((d, i) => ({
    ...d,
    skills: d.skills.map((k, j) => ({ ...k, level: at(i, j) })),
  }));
const stand = (of: Glance, q: By) =>
  Object.fromEntries(groupsOf(of, q).map((g) => [g.name, g.pieces.map((p) => p.name)]));

describe("the score", () => {
  it("is in tens, and so is the change", () => {
    expect(scoreOf({ taken: 2, now: 1184, first: 1096 })).toEqual({ now: 1180, change: 80 });
    expect(scoreOf({ taken: 1, now: null, first: null })).toBeNull();
    const average = averageOf([
      { taken: 2, now: 1180, first: 1100 },
      { taken: 3, now: 1210, first: 1150 },
      { taken: 1, now: null, first: null },
    ]);
    // 1195 and 1125, each to the ten: the two numbers shown always differ by the change shown
    expect(average).toEqual({ now: 1200, change: 70 });
    expect(averageOf([])).toBeNull();
  });

  it("puts the largest rise first, and among those who fell the largest fall", () => {
    const of = glance([
      by("up30", 30),
      by("up90", 90),
      by("same20", 20),
      by("same-20", -20),
      by("down30", -30),
      by("down50", -50),
      by("down40", -40),
      student("none"),
      student("one", { taken: 1 }),
    ]);
    expect(stand(of, "score")).toEqual({
      "Moved up": ["up90", "up30"],
      "About the same": ["same20", "same-20"],
      "Went down": ["down50", "down40", "down30"],
      "No score yet": ["one", "none"],
    });
    expect(groupsOf(of, "score")[2].pieces[0].says).toBe("−50");
    expect(groupsOf(of, "score")[3].pieces.map((p) => p.says)).toEqual(["1 of 2 exams", "No exam"]);
  });

  it.each([
    [[by("a", 90), by("b", 0), by("c", -40)], "1 of 3 students moved up"],
    [[by("a", 90), by("b", 40), by("c", 30)], "All 3 students moved up"],
    [[by("a", 90), by("b", 40)], "Both students moved up"],
    [[by("a", 90)], "1 student moved up"],
    [[by("a", 20), by("b", -20)], "Scores are holding steady"],
    [[by("a", 0), by("b", -60)], "No one has moved up yet"],
    [[student("a", { taken: 1 }), student("b")], "No scores yet"],
  ])("says what is true, and kindly (%#)", (students, head) => {
    expect(said(glance(students), "score").head).toBe(head);
  });

  it("says the average with its change, and one student's score as theirs", () => {
    expect(said(glance([by("a", 90, 1200), by("b", 50, 1100)]), "score").line).toBe(
      "Average predicted score 1150, +70 since the first exam."
    );
    expect(said(glance([by("a", 0, 1200)]), "score").line).toBe(
      "Predicted score 1200, the same as at the first exam."
    );
  });
});

describe("practice and homework", () => {
  const of = glance(
    [
      student("six", { days: 6, homework: [true] }),
      student("four", { days: 4, homework: [false] }),
      student("one", { days: 1, homework: [false] }),
      student("none", { homework: [null] }),
    ],
    { work: [{ id: "a", title: "Linear functions", due: "due tomorrow" }] }
  );
  it("groups by the days of the last seven", () => {
    expect(stand(of, "practice")).toEqual({
      "4 days or more": ["six", "four"],
      "1 to 3 days": ["one"],
      "Not this week": ["none"],
    });
    expect(said(of, "practice").head).toBe("3 of 4 students practiced");
    expect(said(glance([student("a")]), "practice").head).toBe("No practice this week");
  });

  it("leaves out who the homework was not for", () => {
    expect(stand(of, "homework")).toEqual({ Done: ["six"], "Not done": ["four", "one"] });
    expect(said(of, "homework")).toEqual({
      head: "1 of 3 students did the homework",
      line: "Linear functions, due tomorrow.",
    });
  });

  it("never opens with a zero", () => {
    const undone = { ...of, students: [student("a", { homework: [false] })] };
    expect(said(undone, "homework").head).toBe("No one has done the homework yet");
    expect(said({ ...of, work: [] }, "homework").head).toBe("No homework yet");
  });

  it("says where each student stands on all that is out", () => {
    const three = glance(
      [
        student("all", { homework: [true, true, null] }),
        student("some", { homework: [true, false, false] }),
        student("none", { homework: [false, false, false] }),
      ],
      {
        work: ["a", "b", "c"].map((id) => ({ id, title: id, due: "due tomorrow" })),
      }
    );
    expect(stand(three, "homework")).toEqual({
      Done: ["all"],
      "Some done": ["some"],
      "Not done": ["none"],
    });
    expect(groupsOf(three, "homework")[1].pieces[0].says).toBe("1 of 3");
    expect(said(three, "homework")).toEqual({
      head: "1 of 3 students did all the homework",
      line: "3 assignments are out now.",
    });
    const rest = { ...three, students: three.students.slice(1) };
    expect(said(rest, "homework").head).toBe("No one has done all the homework yet");
  });

  it("speaks of all the homework that is out, else the last one that was due", () => {
    const a = (due_on: string, of = 9, few = false) => ({
      due_on,
      of,
      student_user_ids: few ? ["u1"] : null,
    });
    const today = "2026-12-18";
    const [past, soon, later, sent] = [
      a("2026-12-10"),
      a("2026-12-19"),
      a("2026-12-28"),
      a("2026-12-18", 1, true),
    ];
    expect(homeworkShown([later, past, soon, sent], today)).toEqual([sent, soon, later]);
    expect(homeworkShown([a("2026-12-01"), past, sent], today)).toEqual([sent]);
    expect(homeworkShown([a("2026-12-01"), past], today)).toEqual([past]);
    expect(homeworkShown([sent], today)).toEqual([sent]);
    expect(homeworkShown([a("2026-12-19", 0)], today)).toEqual([]);
    expect(homeworkShown([], today)).toEqual([]);
  });
});

describe("skills", () => {
  it("are strong, coming along or weak by the way to Gold", () => {
    const areas = areasOf([{ domains: levels((i) => (i === 0 ? 3 : i === 1 ? 2 : 1)) }]);
    expect(areas.map((a) => a.strength).slice(0, 3)).toEqual(["strong", "strong", "weak"]);
    expect(areas).toHaveLength(DOMAINS72.length);
    const of = glance([], { areas });
    expect(said(of, "skills").head).toBe(`Strong in 2 of ${DOMAINS72.length} areas`);
    expect(endsOf(areas)?.strongest).toBe(DOMAINS72[0].label);
  });

  it("are as strong at Gold as at Platinum, which never hides a weak half", () => {
    const [gold] = areasOf([{ domains: levels(() => 3) }]);
    const [top] = areasOf([{ domains: levels(() => 4) }]);
    expect([gold.share, top.share]).toEqual([100, 100]);
    const half = areasOf([{ domains: levels(() => 4) }, { domains: levels(() => 0) }]);
    expect(half[0].share).toBe(50);
  });

  it("are never called weak before half of them are started", () => {
    const areas = areasOf([{ domains: levels((_, j) => (j === 0 ? 1 : 0)) }]);
    expect(new Set(areas.map((a) => a.strength))).toEqual(new Set(["early"]));
    expect(said(glance([], { areas }), "skills").head).toBe("Skills are just starting");
    expect(stand(glance([], { areas }), "skills")).toHaveProperty("Too early to say");
    expect(endsOf(areas)).toBeNull();
  });

  it("a skill that was tried and never reached Bronze is weak, not too early to say", () => {
    const tried = levels(() => 0).map((d) => ({
      ...d,
      skills: d.skills.map((k) => ({ ...k, tried: true })),
    }));
    expect(new Set(areasOf([{ domains: tried }]).map((a) => a.strength))).toEqual(
      new Set(["weak"])
    );
  });

  it("a skill nobody has answered yet is not held against the area, and one that one student tried is", () => {
    // the last skill of every area is new: nobody has a level on it
    const last = (i: number, j: number) => j === DOMAINS72[i].skills.length - 1;
    const strong = { domains: levels((i, j) => (last(i, j) ? 0 : 3)) };
    const [area] = areasOf([strong, strong]);
    expect(area).toMatchObject({ share: 100, strength: "strong" });
    expect(area.skills.map((k) => k.strength)).toContain("early");
    const tried = {
      domains: strong.domains.map((d) => ({
        ...d,
        skills: d.skills.map((k, j) => ({ ...k, tried: j === d.skills.length - 1 })),
      })),
    };
    expect(areasOf([strong, tried])[0].share).toBeLessThan(100);
  });

  it("an area does not weaken on the day a strong skill is split", () => {
    const level = (id: string) => (skill72(id)?.domain === "Advanced Math" ? 3 : 1) as Level72;
    // saved before the move: nothing yet under the skills the new list added
    const added = new Set([
      "m-rearranging-formulas",
      "m-absolute-value",
      "m-how-many-quadratic",
      "m-exponential-values",
      "m-meaning-nonlinear",
      "m-function-graphs",
    ]);
    const before = DOMAINS72.map((d) => ({
      ...d,
      skills: d.skills.map((k) => ({
        ...k,
        level: added.has(k.id) ? (0 as Level72) : level(k.id),
      })),
    }));
    const math = areasOf([{ domains: before }]).find((a) => a.name === "Advanced Math");
    expect(math).toMatchObject({ share: 100, strength: "strong" });
  });

  it("say every area when all are alike, and no strongest among equals", () => {
    const all = (level: Level72) => areasOf([{ domains: levels(() => level) }]);
    expect(said(glance([], { areas: all(3) }), "skills").head).toBe(
      `Strong in all ${DOMAINS72.length} areas`
    );
    expect(said(glance([], { areas: all(1) }), "skills").head).toBe("No strong area yet");
    expect(endsOf(all(2))).toBeNull();
  });

  it("open on the weakest skill first", () => {
    const [first] = areasOf([
      { domains: levels((_, j) => (j === 1 ? 1 : 3)) },
      { domains: levels((_, j) => (j === 1 ? 1 : 3)) },
    ]);
    expect(first.skills[0].id).toBe(DOMAINS72[0].skills[1].id);
    expect(first.skills[0].strength).toBe("weak");
  });
});
