// A read that fails is told apart from a student with nothing yet: the Mistake Log and Rewards
// report it, so their screens say "This didn't load" instead of "Nothing yet" or 0 coins (sweep,
// 2026-12-09). Invented ids.
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));
const work = vi.hoisted(() => ({ fail: true }));
vi.mock("@/lib/student/homework", () => ({
  loadStudentHomework: async () => {
    if (work.fail) throw new Error("down");
    return { items: [] };
  },
}));
vi.mock("./review-sets", () => ({ studentSets: async () => [] }));

import { readSittings } from "./mistakes";
import { loadHeld, loadRewards } from "./rewards";
import { homeworkReads } from "./homework";
import type { StudentContext } from "@/lib/student/context";

/** A database where every read answers with an error (the network or the server is down). */
function down(): SupabaseClient {
  const answer = { data: null, error: { message: "down" }, count: null };
  const chain: unknown = new Proxy(() => undefined, {
    get: (_t, key) =>
      key === "then"
        ? (done: (v: unknown) => unknown) => Promise.resolve(answer).then(done)
        : () => chain,
    apply: () => chain,
  });
  return { from: () => chain, rpc: () => chain } as unknown as SupabaseClient;
}

/** A database where every read answers with no rows. */
function empty(): SupabaseClient {
  const answer = { data: [], error: null, count: 0 };
  const chain: unknown = new Proxy(() => undefined, {
    get: (_t, key) =>
      key === "then"
        ? (done: (v: unknown) => unknown) => Promise.resolve(answer).then(done)
        : key === "maybeSingle" || key === "single"
          ? () => Promise.resolve({ data: null, error: null })
          : () => chain,
    apply: () => chain,
  });
  return { from: () => chain, rpc: () => chain } as unknown as SupabaseClient;
}

/** One table fails and the rest answer with no rows. */
function oneDown(table: string): SupabaseClient {
  const [bad, good] = [down(), empty()];
  return {
    from: (t: string) => (t === table ? bad : good).from(t),
    rpc: (...a: unknown[]) => (good.rpc as (...b: unknown[]) => unknown)(...a),
  } as unknown as SupabaseClient;
}

describe("the Mistake Log's reads", () => {
  it("say they failed when only one of them fails (the rest may have loaded)", async () => {
    expect((await readSittings(oneDown("quiz_runs"), "user_invented_student")).failed).toBe(true);
  });

  it("say they failed when the database is down", async () => {
    expect((await readSittings(down(), "user_invented_student")).failed).toBe(true);
  });

  it("do not, for a student with nothing yet", async () => {
    expect((await readSittings(empty(), "user_invented_student")).failed).toBe(false);
  });
});

const zone = Promise.resolve("America/Chicago");
describe("the Rewards read", () => {
  it("says it failed when the database is down, rather than 0 coins", async () => {
    const failed = Promise.reject(new Error("down"));
    const r = await loadRewards(
      down(),
      "user_invented_student",
      Date.now(),
      {
        ...{ exams: failed, runs: failed, challenges: failed, saves: failed },
      },
      zone
    );
    expect(r.failed).toBe(true);
  });

  it("says it failed when only the exams' coins cannot be read, never a balance short of them", async () => {
    const none = Promise.resolve([]);
    const r = await loadRewards(
      empty(),
      "user_invented_student",
      Date.now(),
      {
        ...{ exams: Promise.reject(new Error("down")), runs: none, challenges: none, saves: none },
      },
      zone
    );
    expect(r.failed).toBe(true);
    // the balance read again after a purchase's lost answer is refused the same way
    await expect(
      loadHeld(oneDown("exam_sittings"), "user_invented_student", Date.now())
    ).rejects.toBeTruthy();
    await expect(loadHeld(empty(), "user_invented_student", Date.now())).resolves.toMatchObject({
      coins: 0,
    });
  });
});

describe("the Homework read", () => {
  const ctx = {
    userId: "00000000-0000-4000-8000-000000000001",
    clerkId: "user_invented_student",
    hasTutor: true,
    plan: { id: "private" },
  } as unknown as StudentContext;

  it("says it failed when the tutor's work could not be read, rather than Nothing due", async () => {
    work.fail = true;
    const h = await homeworkReads(empty(), ctx, Date.now());
    expect(h.failed).toBe(true);
    expect(h.items).toEqual([]);
  });

  it("does not, when there is simply no work", async () => {
    work.fail = false;
    expect((await homeworkReads(empty(), ctx, Date.now())).failed).toBe(false);
  });
});
