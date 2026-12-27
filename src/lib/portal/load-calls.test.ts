// How many database calls the student portal makes before its first screen, and how long they take when
// each is a round trip of 0.15 s and only six run at once, as on a Cloudflare Worker (speed round,
// 2026-12-27). The student is made up and busy (src/test/memory-student.ts): 60 days of quizzes, four
// exams, a study plan, the Pro guarantee. The time is modeled from the calls, not measured on the site.
//
//                                          calls   modeled time   answered
// before the speed round (2026-12-27)       99       3.04 s       1,798 KB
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

import { forgetKeptCounts } from "@/lib/bank/skills72-read";
import { signedInStudent } from "@/lib/student/account";
import { studentContextFor } from "@/lib/student/context";
import { loadPortalData, startPortalReads, type PortalReads } from "./load";

type Db = ReturnType<typeof memorySupabase>;

/** The portal page's own order (app/dashboard/student/page.tsx). */
async function openPortal(db: Db) {
  state.db = db;
  for (const forget of state.forget) forget();
  forgetKeptCounts();
  db.reset();
  const started = performance.now();
  const who = (await signedInStudent())!;
  const early: PortalReads = startPortalReads(who.clerkId, now, true);
  const ctx = (await studentContextFor(who.clerkId, false, early.onAccount))!;
  const data = await loadPortalData(ctx, early, { sittingsLater: true });
  const first = {
    calls: db.stats.requests,
    ms: Math.round(performance.now() - started),
    kb: Math.round(db.stats.bytes / 1024),
    trace: [...db.stats.trace],
  };
  const later = await data.sittingsLater;
  const all = { calls: db.stats.requests, ms: Math.round(performance.now() - started) };
  if (process.env.LOAD_REPORT)
    console.info(
      `first screen ${JSON.stringify({ ...first, trace: undefined })}, sittings ${JSON.stringify(all)}\n` +
        first.trace.map((t) => `  ${t.at} ${t.table} ${t.kb}KB`).join("\n")
    );
  return { data, later, first, all };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("the calls behind the portal's first screen", () => {
  it("stay few, and few of them wait for another", async () => {
    const db = memorySupabase(memoryStudent({ nowMs: now }), { latencyMs: LATENCY, slots: 6 });
    const { data, later, first } = await openPortal(db);
    // the student is really drawn: nothing below is quick because it failed
    expect(data.unread).toBeUndefined();
    expect(data.homework?.failed).toBeUndefined();
    expect(data.homework?.work.length).toBeGreaterThan(5);
    expect(data.proGuarantee?.covered).toBe(true);
    expect(data.rewards.coins).toBeGreaterThan(1000);
    expect(later?.failed).toBe(false);
    expect(later?.sittings.length).toBeGreaterThan(20);
    expect(first.calls).toBeLessThanOrEqual(99);
  }, 30_000);
});
