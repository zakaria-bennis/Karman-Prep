// Who may spend coins in Rewards, and what a box gives (founder, 2026-12-26: his own admin account
// was refused, so every box showed the same first prize; the order is now random for each student).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ACCESSORY_COUNT, boxSeedOf, nextPrize } from "./box-order";

/** Who is signed in, what they own, and every spend the database was asked for. */
const m = vi.hoisted(() => ({
  userId: "user_me" as string | null,
  role: "student" as string | null,
  viewingAs: false,
  owned: [] as string[],
  spends: [] as Record<string, unknown>[],
  wears: [] as Record<string, unknown>[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: m.userId }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  // an admin previewing a student is handed the student's id, marked as viewing
  resolveEffectiveClerkId: async (id: string) => ({
    clerkId: m.viewingAs ? "user_student" : id,
    isImpersonating: m.viewingAs,
  }),
  fetchUserRole: async () => (m.viewingAs ? "student" : m.role),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    rpc: async (_name: string, args: Record<string, unknown>) => {
      m.spends.push(args);
      const owned = args.p_add_owned ? [...m.owned, args.p_add_owned] : m.owned;
      return { data: { ok: true, coins: 5, owned }, error: null };
    },
    from: () => ({
      upsert: async (row: Record<string, unknown>) => (m.wears.push(row), { error: null }),
    }),
  }),
}));
vi.mock("./rewards", () => ({
  loadRewardRow: async () => ({ spent: 0, owned: m.owned, passes: {}, face: "fox", outfit: {} }),
}));

import { PASSES } from "@/app/dashboard/student/_portal/rewardsData";
import { actionBuyPass, actionOpenBox, actionWear } from "./reward-actions";

beforeEach(() => {
  Object.assign(m, { userId: "user_me", role: "student", viewingAs: false, owned: [] });
  m.spends = [];
  m.wears = [];
});

const mine = (owned: string[] = m.owned) => nextPrize(owned, boxSeedOf("user_me"))!;

describe("opening a box", () => {
  it("gives a student the next thing in their own order, and charges for it", async () => {
    const r = await actionOpenBox({ prizeId: mine() });
    expect(r).toMatchObject({ ok: true, owned: [mine()] });
    expect(m.spends).toHaveLength(1);
    expect(m.spends[0]).toMatchObject({ p_student: "user_me", p_add_owned: mine() });
  });

  it("refuses a thing the page chose for itself, with no coins taken", async () => {
    const other = String((Number(mine()) + 1) % ACCESSORY_COUNT);
    const r = await actionOpenBox({ prizeId: other });
    expect(r.ok).toBe(false);
    expect(m.spends).toEqual([]);
  });

  it("gives something new each time until all are won, then says so and takes no coins", async () => {
    for (let i = 0; i < ACCESSORY_COUNT; i++) {
      const prize = mine();
      expect(m.owned).not.toContain(prize);
      const r = await actionOpenBox({ prizeId: prize });
      expect(r.ok).toBe(true);
      m.owned = [...m.owned, prize];
    }
    expect(new Set(m.owned).size).toBe(ACCESSORY_COUNT);
    m.spends = [];
    const r = await actionOpenBox({ prizeId: "0" });
    expect(r).toMatchObject({ ok: false, error: "Every box has been opened." });
    expect(m.spends).toEqual([]);
  });

  it("lets an admin signed in as themselves open one on their own row", async () => {
    m.role = "admin";
    const r = await actionOpenBox({ prizeId: mine() });
    expect(r.ok).toBe(true);
    expect(m.spends[0]).toMatchObject({ p_student: "user_me" });
  });

  it("never spends for an admin previewing a student", async () => {
    m.role = "admin";
    m.viewingAs = true;
    const prize = nextPrize([], boxSeedOf("user_student"))!;
    expect((await actionOpenBox({ prizeId: prize })).ok).toBe(false);
    expect((await actionBuyPass({ name: PASSES[0].name })).ok).toBe(false);
    expect((await actionWear({ face: "fox", outfit: {} })).ok).toBe(false);
    expect(m.spends).toEqual([]);
    expect(m.wears).toEqual([]);
  });

  it("refuses a parent, a tutor and a signed-out visitor", async () => {
    for (const role of ["parent", "tutor", null]) {
      m.role = role;
      expect((await actionOpenBox({ prizeId: mine() })).ok).toBe(false);
    }
    m.userId = null;
    expect((await actionOpenBox({ prizeId: mine() })).ok).toBe(false);
    expect(m.spends).toEqual([]);
  });
});

describe("an admin's own passes and outfit", () => {
  it("buys a pass and dresses the character on their own row", async () => {
    m.role = "admin";
    m.owned = ["7"];
    expect((await actionBuyPass({ name: PASSES[0].name })).ok).toBe(true);
    expect(m.spends[0]).toMatchObject({ p_student: "user_me", p_pass: PASSES[0].name });
    // only what is theirs is kept on
    expect((await actionWear({ face: "fox", outfit: { head: "7", eyes: "9" } })).ok).toBe(true);
    expect(m.wears[0]).toMatchObject({ student_id: "user_me", outfit: { head: "7" } });
  });
});
