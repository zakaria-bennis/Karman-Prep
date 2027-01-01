// A skill's first try pays 25 coins, once for ever (founder, 2026-12-29): for an answer, not a blank; once when the
// round is handed in twice or two finish at once; never for a skill tried before these coins, whichever of the
// 72 or the 79 its questions were filed under. Real actions on an in-memory database; invented students and questions.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import { memorySupabase } from "@/test/memory-supabase";
import map from "@/data/curriculum/sub-skill-map.json";
import { getSubSkill } from "@/lib/subskills/taxonomy";
import { BRIDGE } from "@/lib/portal/skill-bridge";
import { SET_SIZE } from "@/lib/play/mastery";
import type { RunView } from "@/lib/assembler/run-types";

vi.mock("server-only", () => ({}));
const STUDENT = "user_made_up";
const SKILL = "m-linear-functions";
const bank = memoryBank({ perSkill: 40 });
const db = memorySupabase(
  {
    ...bank,
    users: [{ id: "u1", clerk_id: STUDENT, role: "student" }],
    subscriptions: [],
    plan_grants: [],
  },
  { rpc: { catalog_pool_rows: memoryPoolRows(() => db.tables) } as never }
);
const KEEP = new Set(Object.keys(db.tables));
/** Tables a read of fails, as an outage would. */
const down = new Set<string>();
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    ...db.client,
    from: (table: string) => {
      if (down.has(table)) throw new Error("the database is down");
      return (db.client as unknown as { from: (t: string) => unknown }).from(table);
    },
  }),
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: STUDENT }) }));
vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  cache: <T>(f: T) => f,
}));

const quiz = await import("@/app/learn/quiz-run-actions");
const play = await import("@/app/learn/play-actions");
const { PAID_SINCE, bankRunCoins, newlyTried, paidFirstTries, skillsOfOldAnswer, triedBefore } =
  await import("./first-tries");

beforeEach(() => {
  down.clear();
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const name of Object.keys(db.tables)) if (!KEEP.has(name)) db.tables[name] = [];
});

type Done = { ok: boolean; value?: unknown; error?: string };
const viewOf = (r: Done) => {
  expect(r.error ?? null).toBeNull();
  const v = r.value as { view?: RunView } & RunView;
  return v.view ?? v;
};
const startSet = async (skillId = SKILL) => viewOf(await play.actionStartSkillSet({ skillId }));
const startEndless = async () =>
  viewOf(await play.actionStartEndless({ scope: { kind: "skill", skillId: SKILL } }));
/** Answers a run to its end, or `most` more questions of it. */
async function answer(opened: RunView, { most = 40, right = true } = {}) {
  let view = opened;
  for (let i = 0; !view.completedAt && i < most; i++) {
    const open = view.sections[0].questions.find((q) => !view.reviews[q.id])!;
    view = viewOf(
      await quiz.actionAnswerRunQuestion({
        runId: view.id,
        questionId: open.id,
        answer: right ? "A" : "B",
        seconds: 20,
      })
    );
  }
  return view;
}
type Award = { award_key: string; coins: number; source: string };
const awards = () => (db.tables.student_coin_awards ?? []) as Award[];
const tries = () => awards().filter((a) => a.award_key.startsWith("first-try:"));
const coinsOf = (v: RunView) =>
  (v.result as { play: { coins: { total: number; lines: { label: string; coins: number }[] } } })
    .play.coins;
const line = (v: RunView) => coinsOf(v).lines.find((l) => l.label.startsWith("First try"));
const BEFORE = new Date(Date.parse(PAID_SINCE) - 60_000).toISOString();
/** Makes a run, and what was answered in it, one from before these coins. */
const age = (id: string) => {
  db.tables.quiz_runs.find((r) => r.id === id)!.started_at = BEFORE;
  for (const r of db.tables.quiz_run_responses) if (r.run_id === id) r.answered_at = BEFORE;
};
/** A catalog practice answer on the round's skill. */
const practiced = (at: string) => {
  const question = db.tables.question_skills72.find((t) => t.skill_id === SKILL)!.question_id;
  db.tables.catalog_practice_sessions = [
    { id: "c1", student_id: STUDENT, skill_id: "ma-skill-linear-functions", completed_at: at },
  ];
  db.tables.catalog_practice_responses = [
    { id: "a1", session_id: "c1", question_id: question, is_correct: true, answered_at: at },
  ];
};
const since = (ms: number) => new Date(Date.parse(PAID_SINCE) + ms).toISOString();

describe("a skill's first try", { timeout: 60_000 }, () => {
  it("pays 25 with the round's coins, on a line of its own, and not again", async () => {
    const first = await answer(await startSet());
    expect(line(first)).toEqual({ label: "First try in 1 skill", coins: 25 });
    expect(tries()).toMatchObject([
      { award_key: `first-try:${SKILL}:${STUDENT}`, coins: 25, source: "skill-set" },
    ]);
    expect(awards().reduce((n, a) => n + a.coins, 0)).toBe(coinsOf(first).total);
    const second = await answer(await startSet());
    expect(line(second)).toBeUndefined();
    expect(tries()).toHaveLength(1);
  });

  it("pays for wrong answers too: a try is an answer", async () => {
    expect(line(await answer(await startSet(), { right: false }))?.coins).toBe(25);
  });

  it("pays a skill once when two rounds of it finish at once", async () => {
    const [a, b] = [await startSet(), await startEndless()];
    expect(a.id).not.toBe(b.id);
    // a set one answer from its end, and an endless run one miss from its own
    const set = await answer(a, { most: SET_SIZE - 1 });
    const endless = await answer(b, { most: 2, right: false });
    expect([set.completedAt, endless.completedAt]).toEqual([null, null]);
    const ended = await Promise.all([answer(set), answer(endless, { right: false })]);
    expect(ended.every((v) => v.completedAt)).toBe(true);
    expect(tries()).toHaveLength(1);
    expect(ended.filter(line)).toHaveLength(1);
    // what the two endings say is what the wallet got
    expect(awards().reduce((n, r) => n + r.coins, 0)).toBe(
      ended.reduce((n, v) => n + coinsOf(v).total, 0)
    );
  });

  it("does not count a question left blank", async () => {
    const view = viewOf(
      await play.actionStartTrial({ scope: { kind: "domain", domain: "Algebra" } })
    );
    const section = view.sections[0];
    // its time ran out
    db.tables.quiz_runs.find((r) => r.id === view.id)!.started_at = new Date(
      Date.now() - 2 * 3_600_000
    ).toISOString();
    await quiz.actionSubmitRunSection({
      runId: view.id,
      sectionKey: section.key,
      answers: { [section.questions[0].id]: "B" },
      seconds: 60,
    });
    expect(section.questions.length).toBeGreaterThan(1);
    expect(tries()).toHaveLength(1);
  });

  it("pays nothing for a skill tried in a run from before, finished or not", async () => {
    const old = await answer(await startSet(), { most: 4 });
    age(old.id);
    // the older set stays open: another round of the skill
    expect(line(await answer(await startEndless(), { right: false }))).toBeUndefined();
    expect(tries()).toEqual([]);
  });

  it("still pays when the run from before left every question blank", async () => {
    const old = await answer(await startSet(), { most: 4 });
    age(old.id);
    for (const r of db.tables.quiz_run_responses) r.student_answer = "";
    expect(line(await answer(await startEndless(), { right: false }))?.coins).toBe(25);
  });

  it("a run left open since these coins does not cost the skill its pay", async () => {
    await answer(await startSet(), { most: 4 });
    expect(line(await answer(await startEndless(), { right: false }))?.coins).toBe(25);
  });

  it("practice a tutor set pays no coins itself: done before these coins it counts, done since it does not", async () => {
    practiced(since(-1));
    expect(line(await answer(await startSet()))).toBeUndefined();
    practiced(since(0));
    expect(line(await answer(await startSet()))?.coins).toBe(25);
    expect(tries()).toHaveLength(1);
  });

  it("searches for earlier tries only when a skill of the round has no award yet", async () => {
    const asked = async (keys: string[]) => {
      const before = db.stats.requests;
      const got = await newlyTried(
        STUDENT,
        "run",
        [SKILL, SKILL, "m-circles"],
        keys,
        Promise.resolve([])
      );
      return { got, reads: db.stats.requests - before };
    };
    const held = [SKILL, "m-circles"].map((id) => `play:daily-ten:first-try:${id}:${STUDENT}`);
    expect(await asked([])).toEqual({ got: [SKILL, "m-circles"], reads: 2 });
    expect(await asked(held.slice(0, 1))).toEqual({ got: ["m-circles"], reads: 2 });
    expect(await asked(held)).toEqual({ got: [], reads: 0 });
  });

  it("banks none while the earlier tries cannot be read, and the next try pays", async () => {
    const practice = Promise.reject(new Error("down"));
    expect(await triedBefore(STUDENT, "run", practice)).toBeNull();
    down.add("quiz_runs");
    expect(await triedBefore(STUDENT, "run", Promise.resolve([]))).toBeNull();
    down.clear();
    // the whole way: the award list is out as the round ends, then back
    const view = await answer(await startSet(), { most: SET_SIZE - 1 });
    down.add("student_coin_awards");
    expect((await answer(view)).completedAt).toBeTruthy();
    down.clear();
    expect(tries()).toEqual([]);
    expect(line(await answer(await startSet()))?.coins).toBe(25);
  });
});

describe("banking", () => {
  const run = (key: string, total = 40) => ({
    key,
    source: "daily-ten" as const,
    earned: { total, lines: [], multiplier: 1.1 },
  });
  it("the same round twice is paid once and told the same", async () => {
    const ids = ["m-circles", "m-percentages", "m-triangles"];
    const once = await bankRunCoins(STUDENT, "r1", run("run:r1"), ids);
    expect(once).toEqual({ held: true, tries: { skills: 3, coins: 83 } });
    expect(await bankRunCoins(STUDENT, "r1", run("run:r1"), ids)).toEqual(once);
    expect(awards()).toHaveLength(4);
  });
  it("a round is told only what it was paid itself", async () => {
    await bankRunCoins(STUDENT, "r1", run("run:r1"), ["m-circles"]);
    expect(
      await bankRunCoins(STUDENT, "r2", run("run:r2"), ["m-circles", "m-percentages"])
    ).toMatchObject({ tries: { skills: 1 } });
  });
  it("a round that earned nothing itself still pays its first tries", async () => {
    expect(await bankRunCoins(STUDENT, "r1", run("run:r1", 0), ["m-circles"])).toMatchObject({
      held: true,
      tries: { skills: 1 },
    });
    expect(awards()).toHaveLength(1);
  });
  it("says it holds nothing when the bank is down", async () => {
    down.add("student_coin_awards");
    expect(await bankRunCoins(STUDENT, "r1", run("run:r1"), ["m-circles"])).toEqual({
      held: false,
      tries: { skills: 0, coins: 0 },
    });
  });
});

describe("the move from 72 skills to 79", () => {
  /** A question on the sub-skill map, filed as `tag` says. */
  const old = (
    sub: string,
    tag: { skill_id: string; classifier_a?: string; judge?: string } | null
  ) => {
    const id = (map.subSkills as Record<string, string>)[sub].split(" ")[0];
    return {
      run_id: "r",
      question_id: `${id}-0000-4000-8000-000000000000`,
      skill_id: getSubSkill(sub)!.skillId,
      quiz_questions: { origin: "original", question_skills72: tag },
    };
  };
  const NO_NOTE = { skill: null, skills: null };
  const shared = BRIDGE["m-meaning-linear"][0];

  it("an award under a skill that ended holds the skill that carries on", () => {
    expect(
      paidFirstTries([
        "play:daily-ten:first-try:m-radians:user_x",
        "play:daily-ten:run:some-run",
        "first-try:m-triangles:user_x",
      ])
    ).toEqual(["m-circles"]);
  });
  it("a question moved to another skill is still a try of the one it was filed under", () => {
    const before = {
      skill_id: "m-slope-and-rate-of-change",
      classifier_a: "m-slope-and-rate-of-change",
    };
    const after = { ...before, skill_id: "m-meaning-linear" };
    const [a, b] = [before, after].map(
      (tag) => new Set(skillsOfOldAnswer(old(shared, tag), NO_NOTE))
    );
    // the same answer before the move and after it: both the skill it was and the one cut out of it
    expect(a).toEqual(b);
    expect(a.has("m-slope-and-rate-of-change")).toBe(true);
    expect(a.has("m-meaning-linear")).toBe(true);
  });
  it("a judge's word goes before the first classifier's", () => {
    const got = skillsOfOldAnswer(
      old(shared, {
        skill_id: "m-meaning-linear",
        classifier_a: "m-percentages",
        judge: "m-equations-from-words",
      }),
      NO_NOTE
    );
    expect(got).toContain("m-equations-from-words");
    expect(got).not.toContain("m-percentages");
  });
  it("with no first filing on record, every skill its sub-skill stands behind was tried", () => {
    const got = skillsOfOldAnswer(old(shared, { skill_id: "m-meaning-linear" }), NO_NOTE);
    expect(got).toContain("m-slope-and-rate-of-change");
    expect(skillsOfOldAnswer(old(shared, null), NO_NOTE)).toContain("m-slope-and-rate-of-change");
  });
  it("what the run wrote down counts, an ended skill as the one that carries on", () => {
    const a = old(shared, null);
    expect(skillsOfOldAnswer(a, { skill: "m-radians", skills: null })).toContain("m-circles");
    expect(
      skillsOfOldAnswer(a, {
        skill: null,
        skills: { [a.question_id]: { s: "rw-linking-clauses" } },
      })
    ).toContain("rw-essential-and-extra-details");
  });
  it("reads the first filing from the database after the questions have moved", async () => {
    const view = await answer(await startSet("m-percentages"), { most: 2 });
    age(view.id);
    db.tables.quiz_runs.forEach((r) => (r.form = { sections: [] }));
    const asked = new Set(db.tables.quiz_run_responses.map((r) => r.question_id));
    const kept = db.tables.question_skills72;
    db.tables.question_skills72 = kept.map((t) =>
      asked.has(t.question_id)
        ? {
            ...t,
            skill_id: "m-circles",
            classifier_a: "m-radical-and-rational-equations",
            judge: null,
          }
        : t
    );
    const got = await triedBefore(STUDENT, "another", Promise.resolve([]));
    db.tables.question_skills72 = kept;
    expect(got?.has("m-circles")).toBe(true);
    expect(got?.has("m-radical-and-rational-equations")).toBe(true);
  });
});
