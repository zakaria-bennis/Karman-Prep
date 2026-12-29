import { beforeEach, describe, expect, it, vi } from "vitest";
import { BOX_PRICE, PASSES, UNSURE } from "@/app/dashboard/student/_portal/rewardsData";
import { ACCESSORY_COUNT } from "./box-prize";

/** One student's row, and a stand-in for portal_spend that keeps the database's own rules
 *  (migration 20261122040100): never the same thing twice, never more than is earned. */
const m = vi.hoisted(() => ({
  role: "student" as string | null,
  impersonating: false,
  signedIn: true,
  earned: 0,
  spent: 0,
  owned: [] as string[],
  /** Things another tab wins between this action's read and its charge, one a charge. */
  rival: [] as string[],
  rpcFails: false,
  readFails: false,
  charges: 0,
  /** What the database's refusal carries: a code when it answered, none when no answer came. */
  code: "57014" as string | undefined,
  /** Whose row each charge was made on. */
  charged: [] as string[],
  wears: [] as Record<string, unknown>[],
}));

vi.mock("server-only", () => ({}));
// what a switch of character reads (the whole portal) has its own test: switch-character.test.ts
vi.mock("./switch-character", () => ({ characterIsUnlocked: async () => false }));
vi.mock("@/lib/auth/dev-auth", () => ({
  safeAuth: async () => ({ userId: m.signedIn ? "user_1" : null }),
}));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (id: string) => ({
    clerkId: m.impersonating ? "user_viewed" : id,
    isImpersonating: m.impersonating,
  }),
  fetchUserRole: async () => m.role,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      const q = {
        select: () => q,
        eq: () => q,
        order: () => q,
        gt: () => q,
        range: async () => ({ data: [], error: null }),
        limit: async () => ({ data: [], error: null }),
        // the mark of when a pass was bought (its own test: buy-saver.test.ts)
        update: () => ({
          eq: () => ({ eq: () => ({ select: async () => ({ data: [{}], error: null }) }) }),
        }),
        upsert: async (row: Record<string, unknown>) => (m.wears.push(row), { error: null }),
        maybeSingle: async () =>
          m.readFails
            ? { data: null, error: { message: "down" } }
            : { data: { spent: m.spent, owned: [...m.owned], passes: {} }, error: null },
      };
      return q;
    },
    rpc: async (
      _name: string,
      args: { p_student: string; p_price: number; p_add_owned: string | null }
    ) => {
      m.charges++;
      m.charged.push(args.p_student);
      if (m.rpcFails) return { data: null, error: { message: "down", code: m.code } };
      const taken = m.rival.shift();
      if (taken) m.owned.push(taken);
      const balance = m.earned - m.spent;
      if (balance < args.p_price)
        return { data: { ok: false, error: "not_enough", coins: balance }, error: null };
      if (args.p_add_owned !== null) {
        if (m.owned.includes(args.p_add_owned))
          return { data: { ok: false, error: "owned", owned: [...m.owned] }, error: null };
        if (m.owned.length >= 100)
          return { data: { ok: false, error: "full", owned: [...m.owned] }, error: null };
        m.owned.push(args.p_add_owned);
      }
      m.spent += args.p_price;
      return {
        data: { ok: true, coins: balance - args.p_price, owned: [...m.owned], passes: {} },
        error: null,
      };
    },
  }),
}));

import { actionBuyPass, actionHeld, actionOpenBox, actionWear } from "./reward-actions";

beforeEach(() => {
  Object.assign(m, {
    role: "student",
    impersonating: false,
    signedIn: true,
    earned: BOX_PRICE * (ACCESSORY_COUNT + 5),
    spent: 0,
    owned: [],
    rival: [],
    rpcFails: false,
    readFails: false,
    charges: 0,
    code: "57014",
    charged: [],
    wears: [],
  });
});

describe("opening a mystery box", () => {
  it("gives a new thing every time until all are won, then says so and takes nothing", async () => {
    // every box, start to finish, five times over
    const firsts = new Set<string>();
    for (let run = 0; run < 5; run++) {
      Object.assign(m, { spent: 0, owned: [] });
      const won: string[] = [];
      for (let n = 1; n <= ACCESSORY_COUNT; n++) {
        const r = await actionOpenBox();
        if (!r.ok) throw new Error(`box ${n}: ${r.error}`);
        expect(won).not.toContain(r.prizeId);
        won.push(r.prizeId);
        // the answer is what the server kept: the prize, everything held, the coins left
        expect(r.owned).toEqual(won);
        expect(r.coins).toBe(m.earned - n * BOX_PRICE);
      }
      expect(new Set(won).size).toBe(ACCESSORY_COUNT);
      expect([...won].sort()).toEqual(Array.from({ length: 100 }, (_, i) => String(i)).sort());
      firsts.add(won.slice(0, 3).join(","));

      const spent = m.spent;
      const after = await actionOpenBox();
      expect(after).toEqual({ ok: false, error: "Every box has been opened.", owned: won });
      expect(m.spent).toBe(spent);
    }
    // chance, not one fixed order: five runs never open on the same three things
    expect(firsts.size).toBeGreaterThan(1);
  });

  it("with one thing held, the next is not always the Ski goggles (id 48)", async () => {
    const next = new Set<string>();
    for (let i = 0; i < 40; i++) {
      Object.assign(m, { spent: 0, owned: ["11"] });
      const r = await actionOpenBox();
      if (!r.ok) throw new Error(r.error);
      expect(r.prizeId).not.toBe("11");
      next.add(r.prizeId);
    }
    expect(next.size).toBeGreaterThan(10);
  });

  it("picks again when another tab wins the same thing in the same moment", async () => {
    // all but two are held; whichever this box picks, the other tab takes it first
    m.owned = Array.from({ length: 98 }, (_, i) => String(i));
    m.rival = ["98"];
    const first = vi.spyOn(crypto, "getRandomValues").mockImplementationOnce((a) => {
      (a as Uint32Array)[0] = 0; // the first thing left: "98"
      return a;
    });
    const r = await actionOpenBox().finally(() => first.mockRestore());
    expect(r).toEqual({
      ok: true,
      prizeId: "99",
      owned: [...Array.from({ length: 99 }, (_, i) => String(i)), "99"],
      coins: m.earned - BOX_PRICE,
    });
    // charged once: the refused pick took nothing
    expect(m.spent).toBe(BOX_PRICE);
    expect(m.charges).toBe(2);
  });

  it("takes nothing and gives nothing without the coins for it", async () => {
    m.earned = BOX_PRICE - 1;
    expect(await actionOpenBox()).toEqual({
      ok: false,
      error: "Not enough coins yet.",
      owned: undefined,
    });
    expect(m.owned).toEqual([]);
    expect(m.spent).toBe(0);
  });

  it("lets an admin signed in as themselves spend on their own row", async () => {
    m.role = "admin";
    expect((await actionOpenBox()).ok).toBe(true);
    expect((await actionBuyPass({ name: PASSES[0].name })).ok).toBe(true);
    expect(m.charged).toEqual(["user_1", "user_1"]);
    // only what is theirs is kept on
    m.owned = ["7"];
    expect((await actionWear({ outfit: { head: "7", eyes: "9" } })).ok).toBe(true);
    expect(m.wears[0]).toMatchObject({ student_id: "user_1", outfit: { head: "7" } });
  });

  it("changes nothing for an admin previewing a student", async () => {
    m.impersonating = true;
    for (const role of ["admin", "student"]) {
      m.role = role;
      expect((await actionOpenBox()).ok).toBe(false);
      expect((await actionBuyPass({ name: PASSES[0].name })).ok).toBe(false);
      expect((await actionWear({ outfit: {} })).ok).toBe(false);
      expect((await actionHeld()).ok).toBe(false);
    }
    expect(m.charges).toBe(0);
    expect(m.wears).toEqual([]);
  });

  it("is refused, with the reason, for every other account", async () => {
    for (const role of ["parent", "tutor", null]) {
      m.role = role;
      expect(await actionOpenBox()).toEqual({
        ok: false,
        error: "Only a student account can spend coins.",
      });
    }
    m.role = "student";
    m.impersonating = true;
    expect(await actionOpenBox()).toEqual({
      ok: false,
      error: "You're previewing this student, so changes are off.",
    });
    m.impersonating = false;
    m.signedIn = false;
    expect(await actionOpenBox()).toEqual({
      ok: false,
      error: "Sign in as a student to spend coins.",
    });
    expect(m.charges).toBe(0);
    expect(m.owned).toEqual([]);
  });

  it("says nothing was spent when the student's things cannot be read or the charge fails", async () => {
    m.readFails = true;
    expect(await actionOpenBox()).toEqual({ ok: false, error: "No coins were spent. Try again." });
    expect(m.charges).toBe(0);
    m.readFails = false;
    m.rpcFails = true;
    expect(await actionOpenBox()).toEqual({ ok: false, error: "No coins were spent. Try again." });
    expect(m.owned).toEqual([]);
  });

  it("never says nothing was spent when no answer came back", async () => {
    m.rpcFails = true;
    m.code = undefined;
    const lost = { ok: false, error: UNSURE, unsure: true };
    expect(await actionOpenBox()).toEqual(lost);
    expect(await actionBuyPass({ name: PASSES[0].name })).toEqual(lost);
  });
});

describe("reading again what is held", () => {
  it("answers with the coins, things and passes, or says it could not", async () => {
    m.owned = ["7"];
    expect(await actionHeld()).toEqual({ ok: true, coins: 0, owned: ["7"], passes: {} });
    m.readFails = true;
    expect(await actionHeld()).toEqual({ ok: false });
  });
});
