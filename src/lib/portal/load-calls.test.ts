// How many database calls the student portal makes before its first screen, and how long they take when
// each is a round trip and only six run at once, as on a Cloudflare Worker (speed round,
// 2026-12-27). The student is made up and busy (src/test/memory-student.ts): 60 days of quizzes, four
// exams, a study plan, the Pro guarantee. What is counted is the waits in a row: the clock here moves by one
// round trip only once everything that could go on has gone on, so a busy computer changes nothing.
// The times below are those waits at 0.15 s each.
//
//                                calls   first screen   loading frame   answered
// before the speed round          100       3.09 s         0.31 s       1,798 KB
// after it                         35       1.02 s         0.15 s         867 KB
//
// Fewer than about 30 would take a change to the database: the rest are different tables with nothing
// that joins them.
//
// LOAD_REPORT=1 prints every call in the order it left.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { memoryStudent } from "@/test/memory-student";

const LATENCY = 150;
const now = Date.now();
const state = vi.hoisted(() => ({
  db: null as unknown as { client: unknown },
  forget: [] as (() => void)[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.db.client }));
vi.mock("@/lib/auth/dev-auth", () => ({
  safeAuth: async () => ({ userId: "user_invented_busy" }),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
// a page asks once for what React keeps for the request; here a request is one test
vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  cache: <A extends unknown[], T>(fn: (...args: A) => T) => {
    const kept = new Map<string, T>();
    state.forget.push(() => kept.clear());
    return (...args: A) => {
      const key = JSON.stringify(args);
      if (!kept.has(key)) kept.set(key, fn(...args));
      return kept.get(key)!;
    };
  },
}));

import StudentDashboardLayout from "@/app/dashboard/student/layout";
import { forgetKeptCounts } from "@/lib/bank/skills72-read";
import { forgetKept } from "@/lib/cache/kept";
import { signedInStudent } from "@/lib/student/account";
import { studentContextFor } from "@/lib/student/context";
import { loadPortalData, startPortalReads, type PortalReads } from "./load";

type Db = ReturnType<typeof memorySupabase>;

/** Runs it on a clock that stands still while anything can go on, and then moves on to the next answer. */
async function inRounds<T>(run: () => Promise<T>): Promise<T> {
  let over = false;
  const result = run().finally(() => (over = true));
  result.catch(() => undefined);
  while (!over) {
    for (let i = 0; i < 3; i++) await new Promise((go) => setImmediate(go));
    if (!over) vi.advanceTimersToNextTimer();
  }
  return result;
}
const waits = (from: number) => Math.round((performance.now() - from) / LATENCY);

/** The layout's order, then the page's, which begins when the layout has answered
 *  (app/dashboard/student/layout.tsx and page.tsx). */
const openPortal = (db: Db, sittings: "later" | "none") => inRounds(() => open(db, sittings));
async function open(db: Db, sittings: "later" | "none") {
  state.db = db;
  for (const forget of state.forget) forget();
  // nothing kept from an earlier visitor: the first load on a new server
  forgetKeptCounts();
  forgetKept();
  db.reset();
  const started = performance.now();
  await StudentDashboardLayout({ children: null });
  const frame = waits(started);
  const who = (await signedInStudent())!;
  const early: PortalReads = startPortalReads(who.clerkId, now, true);
  const ctx = (await studentContextFor(who.clerkId, false, early.onAccount))!;
  const data = await loadPortalData(ctx, early, { sittings });
  const all = waits(started);
  const { requests: calls, bytes, byTable, trace } = db.stats;
  const kb = Math.round(bytes / 1024);
  if (process.env.LOAD_REPORT)
    console.info(
      `sittings ${sittings}: ${JSON.stringify({ frame, calls, all, kb })}\n` +
        trace.map((t) => `  ${t.at} ${t.table} ${t.kb}KB`).join("\n")
    );
  return { data, frame, calls, all, kb, byTable: { ...byTable } };
}

const busy = (slots = 6) =>
  memorySupabase(memoryStudent({ nowMs: now }), { latencyMs: LATENCY, slots });

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
});
afterEach(() => void vi.useRealTimers());

describe("the calls behind the portal's first screen", () => {
  it("stay few, and few of them wait for another", { timeout: 30_000 }, async () => {
    // once for what is loaded from the disk the first time, which the clock does not know of
    await openPortal(busy(), "none");
    const { data, frame, calls, all, kb } = await openPortal(busy(), "none");
    // the student is really drawn: nothing below is quick because it failed
    expect(data.unread).toBeUndefined();
    expect(data.homework?.failed).toBeUndefined();
    expect(data.homework?.work.length).toBeGreaterThan(5);
    expect(data.proGuarantee?.covered).toBe(true);
    expect(data.rewards.coins).toBeGreaterThan(1000);
    expect(calls).toBeLessThanOrEqual(35);
    expect(kb).toBeLessThanOrEqual(900);
    // the loading frame waits for one round trip, the account's
    expect(frame).toBe(1);
    expect(all).toBeLessThanOrEqual(6);
    // with room for every call at once, what is left is the longest chain of calls that wait for each other
    expect((await openPortal(busy(Infinity), "none")).all).toBeLessThanOrEqual(3);
  });

  it("do not hold the past sittings, which follow the page, or are not read for an email", async () => {
    const page = await openPortal(busy(), "later");
    expect(page.data.student.sittings).toBeUndefined();
    const later = await inRounds(async () => page.data.sittingsLater);
    expect(later?.failed).toBe(false);
    expect(later?.sittings.length).toBeGreaterThan(20);
    const email = await openPortal(busy(), "none");
    expect(email.data.sittingsLater).toBeUndefined();
    expect(email.byTable.student_saved_questions).toBeUndefined();
  }, 30_000);
});
