// The move from the old skill list to the new one (scripts/bank/move-skills), on made-up students and
// questions: no level goes down, a stop halfway can be taken up again, and the way back is exact.
import { describe, expect, it } from "vitest";
import {
  planStudent,
  type LevelRow,
  type MoveList,
  type ReviewRow,
  type Tag,
} from "../../scripts/bank/move-skills/plan";
import {
  moveStudents,
  moveTags,
  planStudents,
  readTags,
  undoStudents,
  undoTags,
  type Pace,
  type Store,
} from "../../scripts/bank/move-skills/steps";
import { ENDED_SKILLS, SKILLS72, currentSkillId } from "@/lib/skills/ids72";
import { level72 } from "@/lib/skills/level72";
import { BRIDGE, bridgedLevel } from "@/lib/portal/skill-bridge";
import type { OwnLevels } from "@/lib/skills/own-levels";

const parents: Record<string, string[]> = {
  "m-circles": ["m-radians"],
  "m-exponents-and-radicals": ["m-rational-expressions"],
  "m-how-many-quadratic": ["m-solving-quadratics"],
  "m-lines-and-angles": ["m-triangles"],
};
const moves = Array.from({ length: 23 }, (_, i) => ({
  id: `q${String(i).padStart(2, "0")}`,
  from: i % 2 ? "m-radians" : "m-solving-quadratics",
  to: i % 2 ? "m-circles" : "m-how-many-quadratic",
}));
const list: MoveList = { moves, parents, expected: {} };

const row = (student_id: string, skill_id: string, level: number, sets = 1): LevelRow => ({
  student_id,
  skill_id,
  level,
  sets,
  at_risk: false,
  updated_at: "2026-12-01T10:00:00Z",
});
const review = (student_id: string, skill_id: string, step: number, due_on: string): ReviewRow => ({
  student_id,
  skill_id,
  step,
  due_on,
});

const LEVELS = [
  row("ended-only", "m-radians", 3, 4),
  row("two-into-one", "m-radians", 1, 2),
  row("two-into-one", "m-circles", 2, 5),
  row("split", "m-solving-quadratics", 3, 6),
  row("split", "m-how-many-quadratic", 1),
  // Platinum, the top of five: on a skill that splits, and on one of two that join
  row("split-platinum", "m-solving-quadratics", 4, 9),
  row("join-platinum", "m-radians", 4, 7),
  row("join-platinum", "m-circles", 2, 3),
  row("untouched", "m-percentages", 2),
  row("ahead", "m-triangles", 1),
  row("ahead", "m-lines-and-angles", 3),
];
const REVIEWS = [
  review("ended-only", "m-radians", 2, "2026-12-28"),
  review("two-into-one", "m-radians", 1, "2026-12-30"),
  review("two-into-one", "m-circles", 3, "2026-12-27"),
];
const NONE: OwnLevels = () => new Map();
const OWN: Record<string, OwnLevels> = {
  // never finished a set: the level comes from answers to a skill some of whose questions move away
  "answers-only": (id) =>
    id === "m-solving-quadratics" ? new Map([[BRIDGE[id][0], 4 as const]]) : new Map(),
};

function memory() {
  const db = {
    tags: new Map<string, Tag>(
      moves.map((m, i) => [
        m.id,
        { question_id: m.id, skill_id: m.from, run: "first", confidence: i },
      ])
    ),
    levels: LEVELS.map((r) => ({ ...r })),
    reviews: REVIEWS.map((r) => ({ ...r })),
  };
  const put = <T extends { student_id: string; skill_id: string }>(
    all: T[],
    rows: readonly T[]
  ) => {
    for (const r of rows) {
      const i = all.findIndex((x) => x.student_id === r.student_id && x.skill_id === r.skill_id);
      if (i < 0) all.push({ ...r });
      else all[i] = { ...r };
    }
  };
  const store: Store = {
    tags: async (ids) => ids.flatMap((id) => db.tags.get(id) ?? []).map((t) => ({ ...t })),
    writeTags: async (rows) => rows.forEach((r) => db.tags.set(r.question_id, { ...r })),
    students: async () =>
      [...new Set([...db.levels.map((r) => r.student_id), ...Object.keys(OWN)])].sort(),
    rows: async (s) => ({
      levels: db.levels.filter((r) => r.student_id === s).map((r) => ({ ...r })),
      reviews: db.reviews.filter((r) => r.student_id === s).map((r) => ({ ...r })),
    }),
    ownLevels: async (s) => OWN[s] ?? NONE,
    write: async ({ levels, reviews }) => {
      put(db.levels, levels);
      put(db.reviews, reviews);
    },
    remove: async (s, gone) => {
      const stays = (ids: string[]) => (r: { student_id: string; skill_id: string }) =>
        r.student_id !== s || !ids.includes(r.skill_id);
      db.levels = db.levels.filter(stays(gone.levels));
      db.reviews = db.reviews.filter(stays(gone.reviews));
    },
  };
  const all = () =>
    [...db.tags.values(), ...db.levels, ...db.reviews].map((r) => JSON.stringify(r)).sort();
  return { db, store, all };
}
const pace = (stopAfter?: number): Pace => ({
  piece: 5,
  rest: 0,
  slow: 1000,
  stopAfter,
  say: () => undefined,
});
const nothing = () => undefined;

describe("a student's levels on the new list", () => {
  const seen = (student: string, saved: LevelRow[], id: string) =>
    level72(id, new Map(saved.map((r) => [r.skill_id, r])), (OWN[student] ?? NONE)(id));

  it("never goes down, on a skill that stayed, one that ended or one mostly made of an old one", async () => {
    const { db, store } = memory();
    const students = await planStudents(store, list);
    await moveStudents(store, students, nothing);
    const level = (s: string, id: string) =>
      seen(
        s,
        db.levels.filter((r) => r.student_id === s),
        id
      );
    expect(level("ended-only", "m-circles")).toBe(3);
    expect(level("two-into-one", "m-circles")).toBe(2);
    expect(level("split", "m-how-many-quadratic")).toBe(3);
    expect(level("split", "m-solving-quadratics")).toBe(3);
    expect(level("ahead", "m-lines-and-angles")).toBe(3);
    // a level that came from answers alone is written down, as the answers move with their questions
    const kept = new Map(
      db.levels.filter((r) => r.student_id === "answers-only").map((r) => [r.skill_id, r])
    );
    for (const id of ["m-solving-quadratics", "m-how-many-quadratic"])
      expect(level72(id, kept, new Map()), id).toBe(3);
    expect(kept.size).toBe(2);
    for (const r of LEVELS)
      expect(level(r.student_id, currentSkillId(r.skill_id)), r.skill_id).toBeGreaterThanOrEqual(
        r.level
      );
    // no row is left under an ended id, and the sets are kept
    expect(db.levels.filter((r) => r.skill_id in ENDED_SKILLS)).toEqual([]);
    expect(db.levels.find((r) => r.student_id === "ended-only")).toMatchObject({ sets: 4 });
  });

  it("keeps every Platinum, on a skill that split and on one of two that joined", async () => {
    const { db, store } = memory();
    const of = (s: string) => db.levels.filter((r) => r.student_id === s);
    const platinums = () =>
      SKILLS72.filter((k) => seen("split-platinum", of("split-platinum"), k.id) === 4);
    expect(platinums().map((k) => k.id)).toEqual(["m-solving-quadratics"]);
    await moveStudents(store, await planStudents(store, list), nothing);
    // the old skill keeps it, and the one cut from it starts there too
    expect(platinums().map((k) => k.id)).toEqual(["m-solving-quadratics", "m-how-many-quadratic"]);
    expect(seen("join-platinum", of("join-platinum"), "m-circles")).toBe(4);
    expect(of("join-platinum")).toHaveLength(1);
    expect(of("join-platinum")[0].sets).toBe(7);
  });

  it("no level a student sees goes down, whatever they hold on whatever skill", async () => {
    // every old skill at every level, saved or from answers alone
    const olds = [
      ...new Set([
        ...Object.keys(BRIDGE),
        ...Object.keys(ENDED_SKILLS),
        ...Object.values(parents).flat(),
      ]),
    ];
    for (const old of olds)
      for (const level of [1, 2, 3, 4]) {
        const id = currentSkillId(old);
        const plan = planStudent("any", [row("any", old, level)], [], NONE, list);
        const after = new Map([row("any", old, level), ...plan.levels].map((r) => [r.skill_id, r]));
        for (const gone of plan.gone.levels) after.delete(gone);
        expect(level72(id, after, new Map()), `${old} at ${level}`).toBeGreaterThanOrEqual(level);
        for (const [child, from] of Object.entries(parents))
          if (from.includes(old))
            expect(level72(child, after, new Map()), child).toBeGreaterThanOrEqual(level);
      }
  });

  it('takes a level\'s "at risk" with it, and a safe one of the same level keeps it safe', () => {
    const risky = (id: string, level: number) => ({ ...row("any", id, level), at_risk: true });
    const plan = (rows: LevelRow[]) =>
      new Map(planStudent("any", rows, [], NONE, list).levels.map((r) => [r.skill_id, r]));
    // one that ended, and one cut out of an old skill
    expect(plan([risky("m-radians", 3)]).get("m-circles")).toMatchObject({
      level: 3,
      at_risk: true,
    });
    expect(plan([risky("m-solving-quadratics", 4)]).get("m-how-many-quadratic")).toMatchObject({
      level: 4,
      at_risk: true,
    });
    // two become one: the higher level comes with its own; on a tie the safe one counts
    const joined = (a: LevelRow, b: LevelRow) => plan([a, b]).get("m-circles");
    expect(joined(risky("m-radians", 3), row("any", "m-circles", 2))).toMatchObject({
      level: 3,
      at_risk: true,
    });
    expect(joined(row("any", "m-radians", 3), risky("m-circles", 2))).toMatchObject({
      level: 3,
      at_risk: false,
    });
    expect(joined(risky("m-radians", 3), row("any", "m-circles", 3))).toMatchObject({
      level: 3,
      at_risk: false,
    });
  });

  it("writes nothing for a student whose skills did not change", async () => {
    const plans = await planStudents(memory().store, list);
    expect(plans.map((p) => p.student)).not.toContain("untouched");
    expect(planStudent("new", [], [], NONE, list)).toEqual({
      levels: [],
      reviews: [],
      gone: { levels: [], reviews: [] },
    });
  });

  it("starts a skill with no main old one at Not started", () => {
    const everything = SKILLS72.filter((s) => s.id !== "m-scaling-shapes").map((s) =>
      row("all", s.id, 3)
    );
    const plan = planStudent("all", everything, [], NONE, list);
    expect(plan.levels.map((r) => r.skill_id)).not.toContain("m-scaling-shapes");
    expect(bridgedLevel("m-scaling-shapes", new Map())).toBe(0);
  });

  it("keeps one review of two: the one due first, at the lower step", async () => {
    const { db, store } = memory();
    await moveStudents(store, await planStudents(store, list), nothing);
    const of = (s: string) => db.reviews.filter((r) => r.student_id === s);
    expect(of("two-into-one")).toEqual([review("two-into-one", "m-circles", 1, "2026-12-27")]);
    expect(of("ended-only")).toEqual([review("ended-only", "m-circles", 2, "2026-12-28")]);
  });
});

describe("the move, start to end and back", () => {
  const save = async (store: Store) => ({
    tags: await readTags(
      store,
      moves.map((m) => m.id),
      pace()
    ),
    students: await planStudents(store, list),
  });

  it("stops halfway, goes on, and puts every row back as it was", async () => {
    const { db, store, all } = memory();
    const before = all();
    const saved = await save(store);
    await moveStudents(store, saved.students, nothing);
    expect(await moveTags(store, list, saved, pace(2))).toBe(false);
    const moved = () => moves.filter((m) => db.tags.get(m.id)!.skill_id === m.to).length;
    expect(moved()).toBe(10);
    expect(await moveTags(store, list, saved, pace())).toBe(true);
    expect(moved()).toBe(moves.length);
    // a second run finds nothing to do
    const once = all();
    await moveStudents(store, saved.students, nothing);
    await moveTags(store, list, saved, pace());
    expect(all()).toEqual(once);
    // the way back, stopped halfway too
    expect(await undoTags(store, saved, pace(1))).toBe(false);
    expect(await undoTags(store, saved, pace())).toBe(true);
    await undoStudents(store, saved.students, nothing);
    expect(all()).toEqual(before);
  });

  it("goes back from halfway", async () => {
    const { store, all } = memory();
    const before = all();
    const saved = await save(store);
    await moveStudents(store, saved.students.slice(0, 1), nothing);
    await moveTags(store, list, saved, pace(1));
    await undoTags(store, saved, pace());
    await undoStudents(store, saved.students, nothing);
    expect(all()).toEqual(before);
  });

  it("leaves alone, on the way back, what a student or another tool changed since", async () => {
    const { db, store } = memory();
    const saved = await save(store);
    await moveStudents(store, saved.students, nothing);
    await moveTags(store, list, saved, pace());
    await store.write({ levels: [row("two-into-one", "m-circles", 3, 6)], reviews: [] });
    await store.writeTags([{ ...db.tags.get("q01")!, skill_id: "m-triangles", run: "other" }]);
    await undoTags(store, saved, pace());
    await undoStudents(store, saved.students, nothing);
    expect(db.tags.get("q01")).toMatchObject({ skill_id: "m-triangles", run: "other" });
    expect(
      db.levels.find((r) => r.student_id === "two-into-one" && r.skill_id === "m-circles")
    ).toMatchObject({ level: 3, sets: 6 });
  });

  it("stops before writing when a question is filed elsewhere, or was never saved", async () => {
    const { db, store } = memory();
    const saved = await save(store);
    await expect(moveTags(store, list, { ...saved, tags: [] }, pace())).rejects.toThrow(
      "saved file"
    );
    await store.writeTags([{ ...db.tags.get("q02")!, skill_id: "m-triangles" }]);
    const then = JSON.stringify([...db.tags.values()]);
    await expect(moveTags(store, list, saved, pace())).rejects.toThrow("q02");
    expect(JSON.stringify([...db.tags.values()])).toBe(then);
  });
});
