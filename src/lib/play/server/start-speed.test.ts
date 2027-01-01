// How many database requests each quiz mode makes from Start to its first question, and from an answer
// to the next question, on a made-up bank (src/test/memory-bank.ts) in an in-memory database
// (src/test/memory-supabase.ts). Speed pass, 2026-12-03: the owner asked for every mode to open in
// under a second; most of the time was requests made one after another. These tests hold the counts
// down. With SPEED_LATENCY_MS set (for example 40), each request waits that long, six at a time as on
// a Cloudflare Worker, and the times are printed: `SPEED_LATENCY_MS=40 npx vitest run start-speed`.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { memorySupabase } from "@/test/memory-supabase";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import type { RunView } from "@/lib/assembler/run-types";

vi.mock("server-only", () => ({}));
const STUDENT = "user_speed_student";
const latency = Number(process.env.SPEED_LATENCY_MS ?? 0);

/** The catalog practice sessions' database functions, kept in the same tables. */
type Session = {
  id: string;
  studentId: string;
  skillId: string;
  assignmentId: string | null;
  snapshots: unknown[];
  responses: {
    questionId: string;
    studentAnswer: string;
    isCorrect: boolean;
    responseTimeSeconds: number;
  }[];
  completedAt: string | null;
  score: number | null;
};
const sessions = new Map<string, Session>();
let made = 0;
const rpc = {
  catalog_practice_start(a: Record<string, unknown>) {
    const open = [...sessions.values()].find(
      (s) => s.studentId === a.p_student_id && !s.completedAt
    );
    if (open) return open;
    made++;
    const id = `5e000000-0000-4000-8000-${String(made).padStart(12, "0")}`;
    const session: Session = {
      id,
      studentId: String(a.p_student_id),
      skillId: String(a.p_skill_id),
      assignmentId: (a.p_assignment_id as string | null) ?? null,
      snapshots: a.p_snapshots as unknown[],
      responses: [],
      completedAt: null,
      score: null,
    };
    sessions.set(id, session);
    db.tables.catalog_practice_sessions.push({
      id,
      student_id: session.studentId,
      skill_id: session.skillId,
    });
    return session;
  },
  catalog_practice_owned(a: Record<string, unknown>) {
    const s = sessions.get(String(a.p_session_id));
    return s && s.studentId === a.p_student_id ? s : null;
  },
  catalog_practice_record_once(a: Record<string, unknown>) {
    const s = sessions.get(String(a.p_session_id))!;
    const had = s.responses.find((r) => r.questionId === a.p_question_id);
    if (had) return had;
    const response = {
      questionId: String(a.p_question_id),
      studentAnswer: String(a.p_answer),
      isCorrect: a.p_correct === true,
      responseTimeSeconds: Number(a.p_seconds),
    };
    s.responses.push(response);
    db.tables.catalog_practice_responses.push({
      id: `r-${s.id}-${s.responses.length}`,
      session_id: s.id,
      question_id: response.questionId,
      answered_at: new Date().toISOString(),
    });
    return response;
  },
  // the one-read pool (migration 20261204010000_catalog_pool_rows.sql)
  catalog_pool_rows: memoryPoolRows(() => db.tables),
  catalog_practice_complete(a: Record<string, unknown>) {
    const s = sessions.get(String(a.p_session_id))!;
    s.completedAt = new Date().toISOString();
    s.score = s.responses.filter((r) => r.isCorrect).length;
    return s;
  },
};

const db = memorySupabase(
  {
    ...memoryBank({ perSkill: Number(process.env.SPEED_PER_SKILL ?? 60) }),
    users: [{ id: "u1", clerk_id: STUDENT, role: "student" }],
    // a Free student, the slowest case: the plan's question count is read on every start and answer
    subscriptions: [],
    plan_grants: [],
    catalog_practice_sessions: [],
    catalog_practice_responses: [],
  },
  {
    latencyMs: latency,
    // 0.1 ms a kilobyte is about 80 Mbps between the Worker and the database
    perKbMs: latency ? Number(process.env.SPEED_PER_KB_MS ?? 0.1) : 0,
    slots: 6,
    rpc,
  }
);
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: STUDENT }) }));
vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

/** The most requests (and, where a pool is read, kilobytes) each step may take, on the default bank.
 *  Before the speed pass (2026-12-03): endless on the Math section 135 requests, the Daily 10 83, a
 *  time trial 49, an answer in skill practice 13 requests and about 1,000 KB. Before the one-read
 *  pool (public.catalog_pool_rows, 2026-12-04): endless on the
 *  Math section 95 requests and 4,382 KB, the Daily 10 61 and 5,436 KB, the practice page's preview
 *  5 and 306 KB. The speed round (2026-12-27) let what does not wait for another leave with it; with
 *  SPEED_LATENCY_MS=150, a Free student's start went from 0.92 to 0.78 s for a skill set, 1.10 to 0.77 s
 *  for endless on a skill, 1.13 to 0.89 s on a section, 1.11 to 0.77 s for a review. */
// An answer on Free makes five more since 2026-12-28: its turn taken and given back, and the count's three
// tables read in it (src/lib/assembler/plan-room.ts). A plan without a limit makes none of them.
const LIMITS: Record<string, { requests: number; kb?: number }> = {
  "endless start: Math section": { requests: 15, kb: 1300 },
  "endless answer to next (section)": { requests: 20 },
  "endless start: Algebra domain": { requests: 15, kb: 800 },
  "endless start: one skill": { requests: 15, kb: 150 },
  "skill set start": { requests: 15, kb: 150 },
  "skill set answer to next": { requests: 20 },
  "time trial start: Algebra domain": { requests: 14, kb: 700 },
  // one more since 2026-12-31: the student's time zone, which its day goes by (student/own-day.ts)
  "Daily 10 start": { requests: 21, kb: 1500 },
  "Daily 10 answer to next": { requests: 18 },
  "daily challenge (first of the day)": { requests: 10, kb: 450 },
  // since 2026-12-24 also what was missed in full-length exams, since 2026-12-28 in the Daily Challenge (read
  // beside the others, so no longer a wait)
  "review of mistakes start": { requests: 13, kb: 100 },
  "practice page preview": { requests: 5, kb: 300 },
  "skill practice start": { requests: 12, kb: 330 },
  "skill practice answer": { requests: 16, kb: 300 },
  "skill practice resume (a reload)": { requests: 11, kb: 300 },
};

const lines: string[] = [];
async function measure<T>(name: string, work: () => Promise<T>) {
  db.reset();
  const started = performance.now();
  const value = await work();
  const ms = Math.round(performance.now() - started);
  const tables = Object.entries(db.stats.byTable)
    .map(([t, n]) => `${t} ${n}`)
    .join(", ");
  lines.push(
    `${name.padEnd(36)} ${String(db.stats.requests).padStart(4)} req ${String(
      Math.round(db.stats.bytes / 1024)
    ).padStart(6)} KB ${String(Math.round(db.stats.sent / 1024)).padStart(5)} KB sent${
      latency ? ` ${String(ms).padStart(6)} ms` : ""
    }   ${tables}`
  );
  if (process.env.SPEED_TRACE && name.includes(process.env.SPEED_TRACE))
    lines.push(db.stats.trace.map((t) => `    ${t.at} ${t.table} ${t.kb}KB`).join("\n"));
  const limit = LIMITS[name];
  expect(limit, `a limit for "${name}"`).toBeTruthy();
  expect(db.stats.requests, `${name}: requests`).toBeLessThanOrEqual(limit.requests);
  // kilobytes grow with the bank, so they are held only on the default one
  if (limit.kb && !process.env.SPEED_PER_SKILL)
    expect(db.stats.bytes / 1024, `${name}: KB`).toBeLessThanOrEqual(limit.kb);
  return { value, requests: db.stats.requests, bytes: db.stats.bytes, ms };
}

beforeAll(() => {
  // a sample starts at a random uuid, so how many skills wrap round (one more read each) varies; here
  // every new uuid sits in the middle of the range, so the counts are the same on every run
  let made = 0;
  vi.spyOn(crypto, "randomUUID").mockImplementation(
    () =>
      `80000000-0000-4000-8000-${String(++made).padStart(12, "0")}` as `${string}-${string}-${string}-${string}-${string}`
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
beforeEach(() => {
  // each mode starts fresh: no open runs or sessions left by another test
  db.tables.quiz_runs = [];
  db.tables.quiz_run_responses = [];
  sessions.clear();
});
afterAll(() => {
  if (process.env.SPEED_REPORT) console.info(`\n${lines.join("\n")}\n`);
});

type Opened = { ok: boolean; value?: { view: RunView } };
/** Answers the run's open question with A (every made-up question's key), as the quiz does. */
async function answerNext(name: string, opened: RunView) {
  const { actionAnswerRunQuestion } = await import("@/app/learn/quiz-run-actions");
  const section = opened.sections[0];
  const open = section.questions.find((q) => !opened.reviews[q.id])!;
  const r = await measure(name, () =>
    actionAnswerRunQuestion({
      runId: opened.id,
      questionId: open.id,
      answer: "A",
      seconds: 30,
      have: section.questions.length,
    })
  );
  expect(r.value.ok).toBe(true);
  return r;
}
const viewOf = (r: Opened) => {
  expect(r.ok).toBe(true);
  return r.value!.view;
};

describe("Start to first question, and an answer to the next", { timeout: 120_000 }, () => {
  it("endless on a section, a domain and a skill", async () => {
    const { actionStartEndless } = await import("@/app/learn/play-actions");
    const section = await measure("endless start: Math section", () =>
      actionStartEndless({ scope: { kind: "section", section: "Math" } })
    );
    const run = viewOf(section.value);
    expect(run.sections[0].questions).toHaveLength(1);
    await answerNext("endless answer to next (section)", run);
    const domain = await measure("endless start: Algebra domain", () =>
      actionStartEndless({ scope: { kind: "domain", domain: "Algebra" } })
    );
    viewOf(domain.value);
    const skill = await measure("endless start: one skill", () =>
      actionStartEndless({ scope: { kind: "skill", skillId: "m-linear-functions" } })
    );
    viewOf(skill.value);
  });

  it("a skill set", async () => {
    const { actionStartSkillSet } = await import("@/app/learn/play-actions");
    const r = await measure("skill set start", () =>
      actionStartSkillSet({ skillId: "m-linear-functions" })
    );
    await answerNext("skill set answer to next", viewOf(r.value));
  });

  it("a time trial", async () => {
    const { actionStartTrial } = await import("@/app/learn/play-actions");
    const r = await measure("time trial start: Algebra domain", () =>
      actionStartTrial({ scope: { kind: "domain", domain: "Algebra" } })
    );
    viewOf(r.value);
  });

  it("the Daily 10", async () => {
    const { actionDailyMix } = await import("@/app/learn/play-actions");
    const r = await measure("Daily 10 start", () => actionDailyMix());
    expect(r.value.ok).toBe(true);
    await answerNext("Daily 10 answer to next", (r.value as Opened).value!.view);
  });

  it("the daily challenge", async () => {
    const { forgetDailyPicks } = await import("@/lib/daily-challenge/server");
    forgetDailyPicks();
    const { actionChallengeToday } = await import("@/app/learn/play-actions");
    const r = await measure("daily challenge (first of the day)", () => actionChallengeToday());
    expect(r.value.ok).toBe(true);
    forgetDailyPicks();
    db.tables.daily_challenge_answers = [];
  });

  it("a review of mistakes", async () => {
    const { actionStartEndless, actionStartReview } = await import("@/app/learn/play-actions");
    const run = viewOf(
      await actionStartEndless({ scope: { kind: "skill", skillId: "m-linear-functions" } })
    );
    const { actionAnswerRunQuestion } = await import("@/app/learn/quiz-run-actions");
    const q = run.sections[0].questions[0];
    await actionAnswerRunQuestion({ runId: run.id, questionId: q.id, answer: "B", seconds: 30 });
    const r = await measure("review of mistakes start", () =>
      actionStartReview({ skillId: "m-linear-functions" })
    );
    viewOf(r.value);
  });

  it("skill practice (/learn/practice)", async () => {
    const { actionStartCatalogPractice, actionSubmitCatalogPractice, actionResumeCatalogPractice } =
      await import("@/app/learn/catalog-quiz-actions");
    const skillId = "ma-skill-linear-functions";
    // the practice page's preview of the skill's questions, read when the page opens
    const { actionCatalogPracticePreview } = await import("@/app/learn/catalog-actions");
    const preview = await measure("practice page preview", () =>
      actionCatalogPracticePreview({ skillId })
    );
    // the page carries the first few questions and the count, not the whole pool (it carried
    // every question, 672 KB of HTML on a live skill, before 2026-12-04)
    expect(preview.value.total).toBeGreaterThan(3);
    expect(preview.value.questions).toHaveLength(3);
    expect(JSON.stringify(preview.value).length).toBeLessThan(30_000);
    const started = await measure("skill practice start", () =>
      actionStartCatalogPractice({ skillId })
    );
    const question = started.value.question!;
    expect(question).toBeTruthy();
    const saved = await measure("skill practice answer", () =>
      actionSubmitCatalogPractice({
        sessionId: started.value.id,
        questionId: question.id,
        answer: "A",
        responseTimeSeconds: 20,
      })
    );
    expect(saved.value).toMatchObject({ questionId: question.id });
    // the answer brings the next question with it: the quiz asks nothing more to move on
    const after = (saved.value as { session?: { question: { id: string } | null } }).session;
    expect(after?.question?.id).toBeTruthy();
    expect(after?.question?.id).not.toBe(question.id);
    // a reload of the page still finds it
    const resumed = await measure("skill practice resume (a reload)", () =>
      actionResumeCatalogPractice(started.value.id)
    );
    expect(resumed.value.question?.id).toBe(after?.question?.id);
  });
});
