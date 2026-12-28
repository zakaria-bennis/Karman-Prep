// Questions still tagged with a skill that has ended are practiced under the one that carries on for it, and a new
// skill nothing is tagged for yet has its share of a run it is in with an older one (review, 2026-12-27).
import { beforeEach, expect, it, vi } from "vitest";
import { BRIDGE } from "@/lib/portal/skill-bridge";
import { SKILLS72 } from "@/lib/skills/ids72";

const b = vi.hoisted(() => ({
  /** Question id to the tag it has. */
  tags: {} as Record<string, string>,
  sample: [] as { id: string; skillId: string }[],
  asked: [] as string[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      let skill = "";
      const q: Record<string, unknown> = {};
      for (const k of ["select", "gte", "lt", "order", "limit", "in"]) q[k] = () => q;
      q.eq = (_c: string, v: string) => ((skill = v), q);
      q.then = (ok: (r: unknown) => unknown) =>
        Promise.resolve({
          data: Object.keys(b.tags)
            .filter((id) => !skill || b.tags[id] === skill)
            .map((id) => ({ question_id: id, skill_id: b.tags[id] })),
          error: null,
        }).then(ok);
      return q;
    },
  }),
}));
const bank = (items: { id: string; skillId: string }[]) => ({
  items: items.map((i) => ({ ...i, family: i.id })),
  snapshots: new Map(items.map((i) => [i.id, {}])),
});
vi.mock("@/lib/assembler/bank", () => ({
  loadAdmittedGroups: async (groups: { id: string }[]) => {
    b.asked = groups.map((g) => g.id);
    const ids = Object.keys(b.tags).filter((id) => b.asked.includes(b.tags[id]));
    return {
      ...bank(ids.map((id) => ({ id, skillId: "ma-skill-x" }))),
      groupOf: new Map(ids.map((id) => [id, b.tags[id]])),
    };
  },
  loadAdmittedSample: async () => bank(b.sample),
  loadAdmittedBank: async () => bank([]),
  loadAdmittedByIds: async () => bank([]),
}));

// every sampled question here is of the sub-skill the new skill reads
vi.mock("@/lib/subskills/map", async (actual) => ({
  ...(await actual<typeof import("@/lib/subskills/map")>()),
  subSkillOfQuestion: () => BRIDGE["m-meaning-linear"][0],
}));

const { pool72 } = await import("./pool72");

beforeEach(() => {
  b.tags = {};
  b.sample = [];
});

it("files a question tagged with an ended skill under the one that carries on for it", async () => {
  b.tags = { q1: "m-circles", q2: "m-radians" };
  const pool = await pool72(["m-circles"], 7);
  expect(b.asked).toEqual(["m-circles", "m-radians"]);
  expect(pool.items.map((i) => [i.id, i.skill72])).toEqual([
    ["q1", "m-circles"],
    ["q2", "m-circles"],
  ]);
});

const fresh = SKILLS72.find((s) => s.id === "m-meaning-linear")!;
const sub = BRIDGE[fresh.id][0].split("--")[0];

it("gives a skill with nothing tagged yet its share beside a tagged one", async () => {
  b.tags = { q1: "m-circles" };
  b.sample = Array.from({ length: 30 }, (_, i) => ({ id: `s${i}`, skillId: sub }));
  const pool = await pool72(["m-circles", fresh.id], 7, false, 5);
  const mine = pool.items.filter((i) => i.skill72 === fresh.id);
  expect(mine.length).toBeGreaterThan(0);
  expect(mine.length).toBeLessThanOrEqual(5);
  expect(mine.every((i) => pool.snapshots.has(i.id))).toBe(true);
});

it("leaves a tagged skill with nothing the student may practice empty", async () => {
  b.tags = { q1: "m-circles" };
  b.sample = [{ id: "s1", skillId: sub }];
  const real = (await import("@/lib/assembler/bank")) as { loadAdmittedGroups: unknown };
  const all = real.loadAdmittedGroups;
  expect(all).toBeTruthy();
  // tagged, but not among what was admitted
  b.tags.q2 = fresh.id;
  vi.spyOn(real as { loadAdmittedGroups: () => unknown }, "loadAdmittedGroups").mockResolvedValue({
    ...bank([{ id: "q1", skillId: "ma-skill-x" }]),
    groupOf: new Map([["q1", "m-circles"]]),
  } as never);
  const pool = await pool72(["m-circles", fresh.id], 7, false, 5);
  expect(pool.items.map((i) => i.id)).toEqual(["q1"]);
  vi.restoreAllMocks();
});
