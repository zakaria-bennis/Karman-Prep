import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A skill trial started after a round was set aside (time up, nothing submitted): the questions the
 * student just looked at count as seen, so never-answered ones come first; they are never banned, so
 * a small skill pool still fills the round. Invented question ids.
 */
const m = vi.hoisted(() => ({
  open: null as unknown,
  past: [] as { scope: string; trial: { round: number; nextMultiplier: number } }[],
  items: [] as Record<string, unknown>[],
  inserted: null as null | { form: { sections: { questionIds: string[] }[] } },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/assembler/plan-gate", () => ({
  loadQuizAccess: async () => ({ questionsLeft: null, maxDifficulty: 7, practiceSet: false }),
}));
vi.mock("@/lib/assembler/run-store", () => ({
  answeredInRuns: async () => new Map(),
  findOpenRun: async () => m.open,
  latestFinishedRun: async () => null,
  loadResponses: async () => [],
}));
vi.mock("@/lib/assembler/one-start", () => ({
  insertOneStart: async (input: typeof m.inserted) => (
    (m.inserted = input),
    { run: { ...input, id: "new" }, made: true }
  ),
}));
vi.mock("@/lib/assembler/run-view", () => ({ buildView: (r: unknown) => r }));
vi.mock("@/lib/assembler/time-trial-run", () => ({
  // the round was set aside: these are its questions
  abandonStaleTrial: async (run: { form: { sections: { questionIds: string[] }[] } }) =>
    new Set(run.form.sections.flatMap((s) => s.questionIds)),
  loadBaselineAnswers: async () => [],
  startTimeTrial: vi.fn(),
  trialTimeIsUp: () => true,
}));
vi.mock("./pool72", () => ({
  pool72: async () => ({
    items: m.items,
    snapshots: new Map(m.items.map((i) => [i.id as string, { id: i.id }])),
  }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    const q: Record<string, unknown> = {};
    for (const k of ["from", "select", "eq", "like", "not", "order"]) q[k] = () => q;
    q.limit = async () => ({ data: m.past, error: null });
    return q;
  },
}));

import { SKILLS72 } from "@/lib/skills/ids72";
import { startTrial, trialSize } from "./trials";

const skill = SKILLS72.find((s) => s.section === "Math")!;
const SIZE = trialSize({ kind: "skill", skillId: skill.id });
const item = (id: string) => ({
  id,
  family: id,
  difficulty: 3,
  section: "math",
  skillId: "x",
  domainId: "d",
  skill72: skill.id,
  domain72: skill.domain,
});
const ids = (n: number, from = 0) => Array.from({ length: n }, (_, i) => `q${i + from}`);
const stale = (questionIds: string[]) => ({
  id: "old",
  form: { sections: [{ questionIds }] },
});
const picked = () => m.inserted!.form.sections[0].questionIds;

beforeEach(() => {
  m.inserted = null;
});

describe("a skill trial after a round was set aside", () => {
  it("draws never-seen questions before the ones just looked at", async () => {
    const looked = ids(SIZE);
    m.items = ids(SIZE * 3).map(item);
    m.open = stale(looked);
    await startTrial("student-1", { kind: "skill", skillId: skill.id });
    expect(picked()).toHaveLength(SIZE);
    expect(picked().filter((id) => looked.includes(id))).toEqual([]);
  });

  it("a pool too small to avoid them still fills the round, with as few of them as it can", async () => {
    const looked = ids(SIZE);
    // the skill has only three questions the student did not just see
    m.items = ids(SIZE + 3).map(item);
    m.open = stale(looked);
    await startTrial("student-1", { kind: "skill", skillId: skill.id });
    expect(picked()).toHaveLength(SIZE);
    expect(
      picked()
        .filter((id) => !looked.includes(id))
        .sort()
    ).toEqual(ids(3, SIZE).sort());
  });
});

describe("a trial of skills together", () => {
  it("is 15 to 20 questions, each skill with its share, at the slowest skill's pace", async () => {
    const two = SKILLS72.filter((s) => s.section === "Math").slice(0, 2);
    m.open = null;
    // forty questions of the first skill, twenty of the second
    m.items = ids(60).map((id, i) => ({ ...item(id), skill72: two[i < 40 ? 0 : 1].id }));
    m.past = [{ scope: `trial:skill:${two[0].id}`, trial: { round: 2, nextMultiplier: 0.8 } }];
    const start = (skillIds: string[]) =>
      startTrial(
        "user",
        skillIds.length > 1 ? { kind: "skills", skillIds } : { kind: "skill", skillId: skillIds[0] }
      );
    await start(two.map((s) => s.id));
    const form = m.inserted!.form as unknown as {
      trial: { multiplier: number };
      play: { skills: Record<string, { s: string }> };
    };
    const asked = Object.values(form.play.skills).map((x) => x.s);
    expect(asked).toHaveLength(16);
    expect(asked.filter((id) => id === two[0].id)).toHaveLength(8);
    expect(form.trial.multiplier).toBe(1);
    await start([two[0].id]);
    expect((m.inserted!.form as unknown as typeof form).trial.multiplier).toBe(0.8);
    m.past = [];
  });
});
