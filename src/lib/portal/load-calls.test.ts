// How many database calls the student portal makes before its first screen, and how long they take when
// each is a round trip of 0.15 s and only six run at once, as on a Cloudflare Worker (speed round,
// 2026-12-27). The student is made up and busy (src/test/memory-student.ts): 60 days of quizzes, four
// exams, a study plan, the Pro guarantee. The time is modeled from the calls, not measured on the site.
//
//                                calls   first screen   loading frame   answered
// before the speed round          100       3.09 s         0.31 s       1,798 KB
// after it                         35       1.02 s         0.15 s         867 KB
//
// Fewer than about 30 would take a change to the database: the rest are different tables with nothing
// that joins them.
//
// LOAD_REPORT=1 prints every call in the order it left.
import { beforeEach, describe, expect, it, vi } from "vitest";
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

/** The layout's order, then the page's, which begins when the layout has answered
 *  (app/dashboard/student/layout.tsx and page.tsx). */
async function openPortal(db: Db, sittings: "later" | "none") {
  state.db = db;
  for (const forget of state.forget) forget();
  // nothing kept from an earlier visitor: the first load on a new server
  forgetKeptCounts();
  forgetKept();
  db.reset();
  const started = performance.now();
  await StudentDashboardLayout({ children: null });
  const frameMs = Math.round(performance.now() - started);
  const who = (await signedInStudent())!;
  const early: PortalReads = startPortalReads(who.clerkId, now, true);
  const ctx = (await studentContextFor(who.clerkId, false, early.onAccount))!;
  const data = await loadPortalData(ctx, early, { sittings });
  const ms = Math.round(performance.now() - started);
  const { requests: calls, bytes, byTable, trace } = db.stats;
  const kb = Math.round(bytes / 1024);
  if (process.env.LOAD_REPORT)
    console.info(
      `sittings ${sittings}: ${JSON.stringify({ frameMs, calls, ms, kb })}\n` +
        trace.map((t) => `  ${t.at} ${t.table} ${t.kb}KB`).join("\n")
    );
  return { data, frameMs, calls, ms, kb, byTable: { ...byTable } };
}

const busy = () => memorySupabase(memoryStudent({ nowMs: now }), { latencyMs: LATENCY, slots: 6 });

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("the calls behind the portal's first screen", () => {
  // tried again for the two times at its end, which a very busy computer can miss; the counts never change
  it("stay few, and few of them wait for another", { retry: 2, timeout: 30_000 }, async () => {
    const { data, frameMs, calls, ms, kb } = await openPortal(busy(), "none");
    // the student is really drawn: nothing below is quick because it failed
    expect(data.unread).toBeUndefined();
    expect(data.homework?.failed).toBeUndefined();
    expect(data.homework?.work.length).toBeGreaterThan(5);
    expect(data.proGuarantee?.covered).toBe(true);
    expect(data.rewards.coins).toBeGreaterThan(1000);
    expect(calls).toBeLessThanOrEqual(35);
    expect(kb).toBeLessThanOrEqual(900);
    // the loading frame waits for one round trip, the account's; both with room for a busy computer
    expect(frameMs).toBeLessThan(2 * LATENCY);
    expect(ms).toBeLessThan(12 * LATENCY);
  });

  it("do not hold the past sittings, which follow the page, or are not read for an email", async () => {
    const page = await openPortal(busy(), "later");
    expect(page.data.student.sittings).toBeUndefined();
    const later = await page.data.sittingsLater;
    expect(later?.failed).toBe(false);
    expect(later?.sittings.length).toBeGreaterThan(20);
    const email = await openPortal(busy(), "none");
    expect(email.data.sittingsLater).toBeUndefined();
    expect(email.byTable.student_saved_questions).toBeUndefined();
  }, 30_000);
});
