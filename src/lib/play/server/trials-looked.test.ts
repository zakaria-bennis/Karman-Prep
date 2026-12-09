import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A skill trial started after a round was set aside (time up, nothing submitted): the questions the
 * student just looked at count as seen, so never-answered ones come first; they are never banned, so
 * a small skill pool still fills the round. Invented question ids.
 */
const m = vi.hoisted(() => ({
  open: null as unknown,
  items: [] as Record<string, unknown>[],
  inserted: null as null | { form: { sections: { questionIds: string[] }[] } },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/assembler/plan-gate", () => ({
  PlanLimitError: class extends Error {},
  loadQuizAccess: async () => ({ questionsLeft: null, maxDifficulty: 7, practiceSet: false }),
}));
vi.mock("@/lib/assembler/run-store", () => ({
  answeredInRuns: async () => new Map(),
  findOpenRun: async () => m.open,
  latestFinishedRun: async () => null,
  loadResponses: async () => [],
  insertRun: async (input: typeof m.inserted) => ((m.inserted = input), { ...input, id: "new" }),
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

import { SKILLS72 } from "@/lib/skills/ids72";
import { TRIAL_SIZE, startTrial } from "./trials";

const skill = SKILLS72.find((s) => s.section === "Math")!;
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
    const looked = ids(TRIAL_SIZE.skill);
    m.items = ids(TRIAL_SIZE.skill * 3).map(item);
    m.open = stale(looked);
    await startTrial("student-1", { kind: "skill", skillId: skill.id });
    expect(picked()).toHaveLength(TRIAL_SIZE.skill);
    expect(picked().filter((id) => looked.includes(id))).toEqual([]);
  });

  it("a pool too small to avoid them still fills the round, with as few of them as it can", async () => {
    const looked = ids(TRIAL_SIZE.skill);
    // the skill has only three questions the student did not just see
    m.items = ids(TRIAL_SIZE.skill + 3).map(item);
    m.open = stale(looked);
    await startTrial("student-1", { kind: "skill", skillId: skill.id });
    expect(picked()).toHaveLength(TRIAL_SIZE.skill);
    expect(
      picked()
        .filter((id) => !looked.includes(id))
        .sort()
    ).toEqual(ids(3, TRIAL_SIZE.skill).sort());
  });
});
