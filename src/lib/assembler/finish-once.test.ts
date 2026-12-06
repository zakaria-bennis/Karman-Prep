// Every quiz type, finished once in the normal way, writes exactly what it wrote before the finish
// was made claim-first (note d, 2026-12-05): the same result, the same levels, set counts, reviews,
// coins and history rows. The snapshot beside this file was recorded with main's code (7db571397)
// and this branch must match it. Real start, answer and submit actions on a made-up bank in an
// in-memory database (src/test/memory-bank.ts). Invented questions only.
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { memorySupabase } from "@/test/memory-supabase";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import type { RunView } from "@/lib/assembler/run-types";

vi.mock("server-only", () => ({}));
const STUDENT = "user_finish_once_student";

const bank = memoryBank({ perSkill: 30 });
const BANK_TABLES = new Set(Object.keys(bank));
const db = memorySupabase(
  {
    ...bank,
    users: [{ id: "u1", clerk_id: STUDENT, role: "student" }],
    subscriptions: [],
    plan_grants: [],
  },
  { rpc: { catalog_pool_rows: memoryPoolRows(() => db.tables) } }
);
const KEEP = new Set([...BANK_TABLES, "users", "subscriptions", "plan_grants"]);
/** One-shot hooks run just before a matching request is sent (to land another request first, or
 *  to stop this one as a server that died would). */
type Call = [string, unknown[]];
const hooks: { when: (table: string, calls: Call[]) => boolean; run: () => Promise<unknown> }[] =
  [];
function hooked(): unknown {
  const client = db.client as unknown as { from(t: string): unknown };
  return {
    ...db.client,
    from(table: string) {
      const calls: Call[] = [];
      const chain: unknown = new Proxy(
        {},
        {
          get: (_o, k) =>
            k === "then"
              ? (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) =>
                  (async () => {
                    const i = hooks.findIndex((h) => h.when(table, calls));
                    if (i >= 0) await hooks.splice(i, 1)[0].run();
                    let q = client.from(table) as Record<string, (...a: unknown[]) => unknown>;
                    for (const [m, a] of calls)
                      q = q[m](...a) as Record<string, (...a: unknown[]) => unknown>;
                    return q;
                  })().then(ok, bad)
              : (...a: unknown[]) => (calls.push([String(k), a]), chain),
        }
      );
      return chain;
    },
  };
}
const writes = (table: string, key: string) => (t: string, calls: Call[]) =>
  t === table &&
  calls.some(([m, a]) => {
    const row = (Array.isArray(a[0]) ? a[0][0] : a[0]) as Record<string, unknown> | undefined;
    return (m === "update" || m === "upsert" || m === "insert") && !!row && key in row;
  });
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => hooked() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: STUDENT }) }));
vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

beforeAll(() => {
  let made = 0;
  vi.spyOn(crypto, "randomUUID").mockImplementation(() =>
    // a finish's claim token is not part of what is compared, and must not move the ids after it
    new Error().stack?.includes("finish-claim")
      ? "0c1a1m00-0000-4000-8000-000000000000"
      : (`80000000-0000-4000-8000-${String(++made).padStart(12, "0")}` as `${string}-${string}-${string}-${string}-${string}`)
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
beforeEach(() => {
  hooks.length = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T15:00:00Z"));
  for (const name of Object.keys(db.tables)) if (!KEEP.has(name)) db.tables[name] = [];
});

type Done = { ok: boolean; value?: unknown; error?: string };
const ok = <T>(r: Done) => {
  expect(r.error ?? null).toBeNull();
  return r.value as T;
};
const viewOf = (r: Done) => {
  const v = ok<{ view?: RunView } & RunView>(r);
  return (v.view ?? v) as RunView;
};

/** Answers an instant run to its end: right unless `wrong(i)` says otherwise. */
async function answerAll(opened: RunView, wrong: (i: number) => boolean) {
  const { actionAnswerRunQuestion } = await import("@/app/learn/quiz-run-actions");
  let view = opened;
  for (let i = 0; !view.completedAt && i < 60; i++) {
    const open = view.sections[0].questions.find((q) => !view.reviews[q.id]);
    if (!open) break;
    const r = await actionAnswerRunQuestion({
      runId: view.id,
      questionId: open.id,
      answer: wrong(i) ? "B" : "A",
      seconds: 20 + i,
    });
    view = ok<{ view: RunView }>(r).view;
  }
  return view;
}

/** Submits every section of an end-graded run, right unless `wrong(i)` says otherwise. */
async function submitAll(opened: RunView, wrong: (i: number) => boolean) {
  const { actionSubmitRunSection } = await import("@/app/learn/quiz-run-actions");
  let view = opened;
  let n = 0;
  for (const section of opened.sections) {
    if (view.completedAt) break;
    const ids = (view.sections.find((s) => s.key === section.key) ?? section).questions.map(
      (q) => q.id
    );
    const answers = Object.fromEntries(ids.map((id) => [id, wrong(n++) ? "B" : "A"]));
    view = ok<RunView>(
      await actionSubmitRunSection({
        runId: view.id,
        sectionKey: section.key,
        answers,
        seconds: 600,
      })
    );
  }
  return view;
}

/** What a finish leaves: the run's result and every table it can write, with ids numbered by first
 *  appearance and clock fields left out, rows sorted. */
function written(view: RunView) {
  const ids = new Map<string, string>();
  const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
  const CLOCK = new Set(["updated_at", "created_at", "answered_at", "started_at", "completed_at"]);
  const clean = (v: unknown): unknown => {
    if (typeof v === "string")
      return v.replace(uuid, (m) => {
        if (!ids.has(m)) ids.set(m, `<id ${ids.size + 1}>`);
        return ids.get(m)!;
      });
    if (Array.isArray(v)) return v.map(clean);
    if (v && typeof v === "object")
      return Object.fromEntries(
        Object.entries(v)
          .filter(([k]) => !CLOCK.has(k))
          .map(([k, x]) => [k, clean(x)])
      );
    return v;
  };
  const tables = Object.fromEntries(
    Object.keys(db.tables)
      .filter((name) => !KEEP.has(name) && db.tables[name].length)
      .sort()
      .map((name) => [
        name,
        db.tables[name]
          .map((row) => JSON.stringify(clean(row)))
          .sort()
          .map((s) => JSON.parse(s)),
      ])
  );
  expect(view.completedAt).toBeTruthy();
  return { finished: !!view.completedAt, result: clean(view.result), tables };
}

describe(
  "one normal finish of every quiz type writes what it wrote before",
  { timeout: 60_000 },
  () => {
    it("a skill set (all right: a level up and its coins)", async () => {
      const { actionStartSkillSet } = await import("@/app/learn/play-actions");
      const view = await answerAll(
        viewOf(await actionStartSkillSet({ skillId: "m-linear-functions" })),
        () => false
      );
      expect(written(view)).toMatchSnapshot();
    });

    it("a skill set with misses", async () => {
      const { actionStartSkillSet } = await import("@/app/learn/play-actions");
      const view = await answerAll(
        viewOf(await actionStartSkillSet({ skillId: "m-linear-functions" })),
        (i) => i % 3 === 1
      );
      expect(written(view)).toMatchSnapshot();
    });

    it("the Daily 10", async () => {
      const { actionDailyMix } = await import("@/app/learn/play-actions");
      const view = await answerAll(
        viewOf(await actionDailyMix({ timeZone: "UTC" })),
        (i) => i === 4
      );
      expect(written(view)).toMatchSnapshot();
    });

    it("endless, to three misses", async () => {
      const { actionStartEndless } = await import("@/app/learn/play-actions");
      const view = await answerAll(
        viewOf(
          await actionStartEndless({ scope: { kind: "skill", skillId: "m-linear-functions" } })
        ),
        (i) => i >= 4
      );
      expect(written(view)).toMatchSnapshot();
    });

    it("a review of mistakes", async () => {
      const { actionStartEndless, actionStartReview } = await import("@/app/learn/play-actions");
      await answerAll(
        viewOf(
          await actionStartEndless({ scope: { kind: "skill", skillId: "m-linear-functions" } })
        ),
        (i) => i < 3
      );
      const view = await answerAll(
        viewOf(await actionStartReview({ skillId: "m-linear-functions" })),
        (i) => i === 0
      );
      expect(written(view)).toMatchSnapshot();
    });

    it("a time trial", async () => {
      const { actionStartTrial } = await import("@/app/learn/play-actions");
      const view = await submitAll(
        viewOf(await actionStartTrial({ scope: { kind: "domain", domain: "Algebra" } })),
        (i) => i % 4 === 0
      );
      expect(written(view)).toMatchSnapshot();
    });

    it("a domain quiz", async () => {
      const { actionStartDomainQuiz } = await import("@/app/learn/quiz-run-actions");
      const view = await answerAll(
        viewOf(await actionStartDomainQuiz({ domainId: "algebra" })),
        (i) => i % 3 === 0
      );
      expect(written(view)).toMatchSnapshot();
    });

    it("the diagnostic", async () => {
      const { actionStartDiagnostic } = await import("@/app/learn/quiz-run-actions");
      const view = await submitAll(viewOf(await actionStartDiagnostic()), (i) => i % 5 === 0);
      expect(written(view)).toMatchSnapshot();
    });

    it("a full-length test", async () => {
      const { actionStartDiagnostic } = await import("@/app/learn/quiz-run-actions");
      const opened = viewOf(await actionStartDiagnostic());
      // no screen starts one any more; an open one finishes by the full test's rule
      db.tables.quiz_runs.find((r) => r.id === opened.id)!.kind = "full-test";
      const view = await submitAll({ ...opened, kind: "full-test" }, (i) => i % 5 === 0);
      expect(written(view)).toMatchSnapshot();
    });
  }
);

const reset = () => {
  for (const name of Object.keys(db.tables)) if (!KEEP.has(name)) db.tables[name] = [];
};
type Kind = { name: string; open: () => Promise<RunView>; end: "answer" | "submit" };
const KINDS: Kind[] = [
  {
    name: "a skill set",
    end: "answer",
    open: async () =>
      viewOf(
        await (
          await import("@/app/learn/play-actions")
        ).actionStartSkillSet({ skillId: "m-linear-functions" })
      ),
  },
  {
    name: "the Daily 10",
    end: "answer",
    open: async () =>
      viewOf(await (await import("@/app/learn/play-actions")).actionDailyMix({ timeZone: "UTC" })),
  },
  {
    name: "endless",
    end: "answer",
    open: async () =>
      viewOf(
        await (
          await import("@/app/learn/play-actions")
        ).actionStartEndless({ scope: { kind: "skill", skillId: "m-linear-functions" } })
      ),
  },
  {
    name: "a time trial",
    end: "submit",
    open: async () =>
      viewOf(
        await (
          await import("@/app/learn/play-actions")
        ).actionStartTrial({ scope: { kind: "domain", domain: "Algebra" } })
      ),
  },
  {
    name: "a domain quiz",
    end: "answer",
    open: async () =>
      viewOf(
        await (
          await import("@/app/learn/quiz-run-actions")
        ).actionStartDomainQuiz({ domainId: "algebra" })
      ),
  },
  {
    name: "the diagnostic",
    end: "submit",
    open: async () =>
      viewOf(await (await import("@/app/learn/quiz-run-actions")).actionStartDiagnostic()),
  },
];
const wrong = (i: number) => i % 3 === 1 || i >= 6;
const finish = (k: Kind, view: RunView) =>
  k.end === "answer" ? answerAll(view, wrong) : submitAll(view, wrong);
const resume = async (runId: string) =>
  ok<RunView>(await (await import("@/app/learn/quiz-run-actions")).actionResumeRun({ runId }));

/** What a finish counted, in a form that does not depend on which questions were served (some
 *  kinds pick them at random, so a second run of the same kind gets others): every row count, each
 *  coin award by key, each 72-skill's level and sets. The coins awarded must equal the run's own
 *  coin total. */
function counted(view: RunView) {
  expect(view.completedAt).toBeTruthy();
  const rows = (n: string) => (db.tables[n] ?? []) as Record<string, unknown>[];
  const awards = rows("student_coin_awards");
  const total = (view.result as { play?: { coins?: { total: number } } } | null)?.play?.coins
    ?.total;
  if (total !== undefined) expect(awards.reduce((sum, r) => sum + Number(r.coins), 0)).toBe(total);
  return {
    rows: Object.fromEntries(
      Object.keys(db.tables)
        .filter((name) => !KEEP.has(name) && rows(name).length)
        .sort()
        .map((name) => [name, rows(name).length])
    ),
    awards: awards.map((r) => (r.award_key === `run:${view.id}` ? "run" : r.award_key)).sort(),
    levels72: rows("student_skill72_levels")
      .map((r) => `${r.skill_id} ${r.level} ${r.sets}`)
      .sort(),
  };
}

/** One request's finish of a fresh run of this kind, counted. */
async function single(k: Kind) {
  reset();
  const out = counted(await finish(k, await k.open()));
  reset();
  return out;
}

describe("two requests finishing the same run", { timeout: 60_000 }, () => {
  for (const k of KINDS)
    it(`${k.name}: one finish's writes, once; the request that lost returns the stored run`, async () => {
      const once = await single(k);
      const opened = await k.open();
      // the other request (a second tab reopening the run) lands just before this one's claim
      let other: RunView | null = null;
      hooks.push({
        when: writes("quiz_runs", "result"),
        run: async () => void (other = await resume(opened.id)),
      });
      const mine = await finish(k, opened);
      expect(other).not.toBeNull();
      expect(other!.completedAt).toBeTruthy();
      // this request lost the claim: it returns the run as the other one saved it
      expect(mine.completedAt).toBe(other!.completedAt);
      expect(mine.result).toEqual(other!.result);
      expect(counted(mine)).toEqual(once);
    });
});

describe("a request that stops after claiming the run", { timeout: 60_000 }, () => {
  const set = KINDS[0];
  const died = () => {
    throw new Error("the server stopped");
  };
  const later = (ms: number) => vi.setSystemTime(new Date(Date.now() + ms));

  it("before writing anything: the claim goes stale and a reopening finishes it once", async () => {
    const once = await single(set);
    const opened = await set.open();
    hooks.push({ when: writes("student_skill72_levels", "level"), run: async () => died() });
    await expect(finish(set, opened)).rejects.toThrow();
    const runId = opened.id;
    const row = () => db.tables.quiz_runs.find((r) => r.id === runId)!;
    expect(row().completed_at).toBeNull();
    expect((row().result as { finishing?: unknown }).finishing).toBeTruthy();
    expect(db.tables.student_coin_awards ?? []).toEqual([]);
    // still fresh: a reopening waits a moment, writes nothing and shows the run unfinished
    expect((await resume(runId)).completedAt).toBeNull();
    expect(db.tables.student_skill72_levels ?? []).toEqual([]);
    later(61_000);
    const view = await resume(runId);
    expect(view.completedAt).toBeTruthy();
    expect(counted(view)).toEqual(once);
  });

  it("after its writes, before the result: taken over, nothing is counted twice", async () => {
    const once = await single(set);
    const opened = await set.open();
    hooks.push({ when: writes("quiz_runs", "completed_at"), run: async () => died() });
    await expect(finish(set, opened)).rejects.toThrow();
    // its writes landed: the level, one more set, the coins
    const sets = () =>
      (db.tables.student_skill72_levels as { skill_id: string; sets: number }[]).find(
        (r) => r.skill_id === "m-linear-functions"
      )?.sets;
    expect(sets()).toBe(1);
    later(61_000);
    const view = await resume(opened.id);
    expect(view.completedAt).toBeTruthy();
    expect(sets()).toBe(1);
    expect(counted(view)).toEqual(once);
  });

  it("taken over while a newer finish moved the skill on: the newer level stands", async () => {
    const opened = await set.open();
    hooks.push({ when: writes("student_skill72_levels", "level"), run: async () => died() });
    await expect(finish(set, opened)).rejects.toThrow();
    // a later set of the same skill finished meanwhile (level 3, 6 sets)
    db.tables.student_skill72_levels = [
      { student_id: STUDENT, skill_id: "m-linear-functions", level: 3, sets: 6 },
    ];
    later(61_000);
    expect((await resume(opened.id)).completedAt).toBeTruthy();
    expect(db.tables.student_skill72_levels).toEqual([
      { student_id: STUDENT, skill_id: "m-linear-functions", level: 3, sets: 6 },
    ]);
  });
});
