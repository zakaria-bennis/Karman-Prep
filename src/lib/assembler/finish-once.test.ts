// Every quiz type, finished once in the normal way, writes exactly what it wrote before the finish
// was made claim-first (note d, 2026-12-05): the same result, the same levels, set counts, reviews,
// coins and history rows. The snapshot beside this file was recorded with main's code (7db571397)
// and this branch must match it. Real start, answer and submit actions on a made-up bank in an
// in-memory database (src/test/memory-bank.ts). Invented questions only. Since 2026-12-29 it also holds each
// skill's first try (first-tries.ts): the award row and its line.
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { SKILLS72 } from "@/lib/skills/ids72";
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
  vi.spyOn(crypto, "randomUUID").mockImplementation(() => {
    const stack = new Error().stack ?? "";
    // a finish's claim token is not part of what is compared, and must not move the ids after it
    if (stack.includes("finish-claim")) return "0c1a1m00-0000-4000-8000-000000000000";
    // a run's id was the database's to give when the snapshot was recorded, and its questions are drawn
    // by it: the same id here, so the same questions (run-store.ts insertRun, 2026-12-27)
    if (stack.includes("insertRun")) return db.nextId() as ReturnType<typeof crypto.randomUUID>;
    return `80000000-0000-4000-8000-${String(++made).padStart(12, "0")}`;
  });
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
      const view = await answerAll(viewOf(await actionDailyMix()), (i) => i === 4);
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
      const { actionStartDomainQuiz } = await import("@/app/learn/play-actions");
      const view = await answerAll(
        viewOf(await actionStartDomainQuiz({ domainId: "algebra" })),
        (i) => i % 3 === 0
      );
      expect(written(view)).toMatchSnapshot();
    });

    // its skills moved on an older ladder and it paid tokens, never coins (gaps G28 and G29, 2026-12-30)
    it("a domain quiz moves the Library skills as a Daily 10 does, and pays coins", async () => {
      const { actionStartDomainQuiz } = await import("@/app/learn/play-actions");
      const start = async () => viewOf(await actionStartDomainQuiz({ domainId: "algebra" }));
      db.tables.student_skill72_levels = SKILLS72.filter((k) => k.domain === "Algebra").map(
        (k) => ({
          student_id: STUDENT,
          skill_id: k.id,
          level: 1,
          sets: 1,
          at_risk: false,
        })
      );
      const { result } = await answerAll(await start(), () => false);
      const { play, tokens } = result!;
      expect(play!.moves!.length).toBeGreaterThan(2);
      for (const m of play!.moves!) {
        expect(m).toMatchObject({ from: 1, to: 2 });
        const kept = db.tables.student_skill72_levels.find((r) => r.skill_id === m.skillId);
        // the sets counted are its skill sets, which this is not
        expect(kept).toMatchObject({ level: 2, sets: 1 });
      }
      expect(tokens).toBe(0);
      const paid = db.tables.student_coin_awards.reduce((n, a) => n + Number(a.coins), 0);
      expect(paid).toBe(play!.coins.total);
      expect(paid).toBeGreaterThan(0);
    });

    it("a domain quiz begun before it was a portal activity goes on, and finishes as one", async () => {
      const { actionStartDomainQuiz } = await import("@/app/learn/play-actions");
      const start = async () => viewOf(await actionStartDomainQuiz({ domainId: "algebra" }));
      const opened = await start();
      const row = db.tables.quiz_runs.find((r) => r.id === opened.id)!;
      delete (row.form as { play?: unknown }).play;
      const again = await start();
      expect(again.id).toBe(opened.id);
      expect((await answerAll(again, () => false)).result?.play?.mode).toBe("set");
    });

    it("the diagnostic", async () => {
      const { actionStartDiagnostic } = await import("@/app/learn/quiz-run-actions");
      const view = await submitAll(viewOf(await actionStartDiagnostic()), (i) => i % 5 === 0);
      expect(written(view)).toMatchSnapshot();
    });

    it("the diagnostic handed in with no answer at all: no score is kept of it", async () => {
      const { actionStartDiagnostic, actionSubmitRunSection } =
        await import("@/app/learn/quiz-run-actions");
      let view = viewOf(await actionStartDiagnostic());
      for (const { key } of view.sections)
        if (!view.completedAt)
          view = ok<RunView>(
            await actionSubmitRunSection({
              runId: view.id,
              sectionKey: key,
              answers: {},
              seconds: 5,
            })
          );
      expect(view.completedAt).toBeTruthy();
      expect(db.tables.diagnostic_results ?? []).toEqual([]);
    });
  }
);

describe("the older full-length test", () => {
  const older = async () => {
    const { actionStartDiagnostic } = await import("@/app/learn/quiz-run-actions");
    const opened = viewOf(await actionStartDiagnostic());
    return { opened, row: db.tables.quiz_runs.find((r) => r.id === opened.id)! };
  };

  it("is closed while unfinished: not opened, handed in or scored", async () => {
    const { actionSubmitRunSection } = await import("@/app/learn/quiz-run-actions");
    const { getOwnedRun } = await import("./run-store");
    const { opened, row } = await older();
    row.kind = "full-test";
    const before = structuredClone(db.tables);
    await expect(resume(opened.id)).rejects.toThrow();
    const section = opened.sections[0];
    const sent = await actionSubmitRunSection({
      runId: opened.id,
      sectionKey: section.key,
      answers: Object.fromEntries(section.questions.map((q) => [q.id, "A"])),
      seconds: 600,
    });
    expect(sent.ok).toBe(false);
    expect(await getOwnedRun(opened.id, STUDENT)).toBeNull();
    expect(db.tables).toEqual(before);
  });

  it("still opens on its result once finished, with the score it was given", async () => {
    const { opened, row } = await older();
    const done = await submitAll(opened, (i) => i % 5 === 0);
    row.kind = "full-test";
    const before = structuredClone(db.tables);
    const view = await resume(opened.id);
    expect(view.kind).toBe("full-test");
    expect(view.completedAt).toBeTruthy();
    expect(view.result?.predicted).toEqual(done.result?.predicted);
    expect(db.tables).toEqual(before);
  });
});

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
    open: async () => viewOf(await (await import("@/app/learn/play-actions")).actionDailyMix()),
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
          await import("@/app/learn/play-actions")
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
 *  coin award by key, each Library skill's level and sets. The coins awarded must equal the run's own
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

const later = (ms: number) => vi.setSystemTime(new Date(Date.now() + ms));
const failed = () => {
  throw new Error("the database is down");
};
const runRow = (runId: string) => db.tables.quiz_runs.find((r) => r.id === runId)!;
const reads = (table: string) => (t: string, calls: Call[]) =>
  t === table && calls.some(([m]) => m === "select") && !calls.some(([m]) => m === "upsert");
const FIRST_TRY = `first-try:m-linear-functions:${STUDENT}`;
const awardKeys = () =>
  (db.tables.student_coin_awards as { award_key: string }[]).map((a) => a.award_key).sort();
const sets = () =>
  (db.tables.student_skill72_levels as { skill_id: string; sets: number }[] | undefined)?.find(
    (r) => r.skill_id === "m-linear-functions"
  )?.sets;
/** Stops this request right after its claim lands, as a server that died would: its next request
 *  never returns. */
const dieAfterClaim = () =>
  hooks.push({
    when: writes("quiz_runs", "result"),
    run: async () =>
      void hooks.push({ when: () => true, run: () => new Promise<never>(() => undefined) }),
  });
/** Waits for the claim of a request left running in the background. */
const claimed = (runId: string) =>
  vi.waitFor(() =>
    expect((runRow(runId).result as { finishing?: unknown })?.finishing).toBeTruthy()
  );

describe(
  "a finish whose writes fail still gives the student their ending",
  { timeout: 60_000 },
  () => {
    const set = KINDS[0];

    it("the level save fails on a skill set's last answer: finished, the level left unsaved", async () => {
      const opened = await set.open();
      hooks.push({ when: writes("student_skill72_levels", "level"), run: async () => failed() });
      const view = await finish(set, opened);
      expect(view.completedAt).toBeTruthy();
      expect(view.finishing).toBeUndefined();
      expect(db.tables.student_skill72_levels ?? []).toEqual([]);
      // the coins are banked as usual, once
      const total = (view.result as { play: { coins: { total: number } } }).play.coins.total;
      expect(total).toBeGreaterThan(0);
      expect(awardKeys()).toEqual([FIRST_TRY, `run:${opened.id}`]);
    });

    it("the coin bank fails: finished, the coins kept unpaid, and the later payer banks them once", async () => {
      const once = await single(set);
      const opened = await set.open();
      hooks.push({ when: writes("student_coin_awards", "award_key"), run: async () => failed() });
      const view = await finish(set, opened);
      expect(view.completedAt).toBeTruthy();
      const coins = (view.result as { play: { coins: { total: number; unpaid?: unknown } } }).play
        .coins;
      expect(coins.total).toBe(0);
      expect(coins.unpaid).toMatchObject({ source: "skill-set", day: "2026-12-05" });
      expect(db.tables.student_coin_awards ?? []).toEqual([]);
      const { payUnpaidRunCoins } = await import("@/lib/play/server/unpaid-coins");
      await payUnpaidRunCoins(STUDENT);
      await payUnpaidRunCoins(STUDENT);
      const paid = db.tables.student_coin_awards as { award_key: string; coins: number }[];
      expect(paid.map((a) => a.award_key)).toEqual([`run:${opened.id}`]);
      const after = runRow(opened.id).result as {
        play: { coins: { total: number; unpaid?: unknown } };
      };
      expect(after.play.coins.unpaid).toBeUndefined();
      expect(paid[0].coins).toBe(after.play.coins.total);
      expect(sets()).toBe(1);
      // (the skill's first try is left to its next try: first-tries.test.ts)
      expect(once.awards).toEqual([FIRST_TRY, "run"]);
    });

    it("the result write fails after the other writes: finishing, then taken over with nothing twice", async () => {
      const once = await single(set);
      const opened = await set.open();
      hooks.push({ when: writes("quiz_runs", "completed_at"), run: async () => failed() });
      const view = await finish(set, opened);
      // never an error: the run comes back finishing, and the client asks again
      expect(view.completedAt).toBeNull();
      expect(view.finishing).toBe(true);
      expect(sets()).toBe(1);
      later(31_000);
      const done = await resume(opened.id);
      expect(done.completedAt).toBeTruthy();
      expect(sets()).toBe(1);
      expect(counted(done)).toEqual(once);
    });
  }
);

describe("a request that stops after claiming the run", { timeout: 60_000 }, () => {
  const set = KINDS[0];

  it("a reopening says finishing until the claim is stale, then finishes it once", async () => {
    const once = await single(set);
    const opened = await set.open();
    dieAfterClaim();
    void finish(set, opened);
    await claimed(opened.id);
    hooks.length = 0;
    // still fresh: the reopening waits a moment, writes nothing, and says finishing (no error)
    const waiting = await resume(opened.id);
    expect(waiting.completedAt).toBeNull();
    expect(waiting.finishing).toBe(true);
    expect(db.tables.student_skill72_levels ?? []).toEqual([]);
    expect(db.tables.student_coin_awards ?? []).toEqual([]);
    later(31_000);
    const view = await resume(opened.id);
    expect(view.completedAt).toBeTruthy();
    expect(counted(view)).toEqual(once);
  });

  it("a level check in that state never comes back as its first module", async () => {
    const full = KINDS[5];
    const opened = await full.open();
    dieAfterClaim();
    void finish(full, opened);
    await claimed(opened.id);
    hooks.length = 0;
    const view = await resume(opened.id);
    expect(view.completedAt).toBeNull();
    expect(view.current).toBeNull();
    expect(view.finishing).toBe(true);
    const { isFinishing } = await import("@/lib/quiz/until-finished");
    // the screen shows it is busy and asks again (RunPlayer, PlayLayer), never module 1
    expect(isFinishing(view)).toBe(true);
    expect(isFinishing({ ...view, finishing: undefined })).toBe(true);
    later(31_000);
    expect((await resume(opened.id)).completedAt).toBeTruthy();
  });

  it("a winner that stalled past the takeover never writes its older values over newer ones", async () => {
    // A claims and stalls (a slow database) before its writes; B takes over after 30 s and finishes;
    // a later set moves the skill on; then A wakes and applies its plan: every write is checked
    const opened = await set.open();
    let stalledView: RunView | null = null;
    hooks.push({
      when: writes("quiz_runs", "result"),
      run: async () =>
        void hooks.push({
          when: reads("student_skill72_levels"),
          run: async () => {
            later(31_000);
            const b = await resume(opened.id);
            expect(b.completedAt).toBeTruthy();
            expect(sets()).toBe(1);
            // a later set of the same skill finished meanwhile (level 3, 6 sets)
            db.tables.student_skill72_levels = [
              { student_id: STUDENT, skill_id: "m-linear-functions", level: 3, sets: 6 },
            ];
          },
        }),
    });
    stalledView = await finish(set, opened);
    // A lost its claim: it returns the run as B saved it, and wrote nothing over the newer level
    expect(stalledView.completedAt).toBeTruthy();
    expect(db.tables.student_skill72_levels).toEqual([
      { student_id: STUDENT, skill_id: "m-linear-functions", level: 3, sets: 6 },
    ]);
    expect(awardKeys()).toEqual([FIRST_TRY, `run:${opened.id}`]);
  });
});
