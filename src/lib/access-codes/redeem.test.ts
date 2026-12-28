import { describe, expect, it } from "vitest";
import type { GrantPlanInput, GrantResult } from "@/lib/plans/resolve";
import { hashCode, normalizeCode, redeemAccessCode, type AccessCode } from "./redeem";

const NOW = new Date("2026-12-18T12:00:00Z");

async function setup(over: Partial<AccessCode> = {}, users: string[] = []) {
  const code: AccessCode = {
    id: "c1",
    planId: "pro",
    maxUses: 2,
    grantDays: null,
    expiresAt: null,
    revokedAt: null,
    ...over,
  };
  const hash = await hashCode("KP-TEST-CODE");
  const granted: GrantPlanInput[] = [];
  const held = users.map((userId) => ({ userId, ended: false }));
  const deps = {
    codeByHash: async (h: string) => (h === hash ? code : null),
    // one round trip to the database: others may be on their way at the same moment
    usersOf: async () => {
      const now = held.map((h) => ({ ...h }));
      await new Promise((done) => setTimeout(done, 5));
      return now;
    },
    takeBack: async (_code: string, userId: string) => {
      held.find((h) => h.userId === userId)!.ended = true;
    },
    grant: async (input: GrantPlanInput): Promise<GrantResult> => {
      granted.push(input);
      if (!held.some((h) => h.userId === input.userId))
        held.push({ userId: input.userId, ended: false });
      const expiresAt = input.expiresAt ? new Date(input.expiresAt).toISOString() : null;
      return {
        status: "created",
        grant: {
          id: "g1",
          userId: input.userId,
          planId: input.planId,
          source: input.source,
          sourceRef: input.sourceRef,
          sponsorUserId: null,
          startsAt: NOW.toISOString(),
          expiresAt,
          revokedAt: null,
          createdAt: NOW.toISOString(),
        },
      } as GrantResult;
    },
  };
  return { deps, granted, held };
}

describe("access codes", () => {
  it("reads a code the same way however it is typed", () => {
    expect(normalizeCode(" kp-test code ")).toBe("KPTESTCODE");
  });

  it("gives the plan as an admin grant tied to the code", async () => {
    const { deps, granted } = await setup();
    const r = await redeemAccessCode(deps, { userId: "u1", code: "kp test code" }, NOW);
    expect(r).toEqual({ ok: true, planId: "pro", endsAt: null });
    expect(granted[0]).toMatchObject({
      userId: "u1",
      planId: "pro",
      source: "admin",
      sourceRef: "code:c1",
    });
  });

  it("ends each grant after the code's days", async () => {
    const { deps } = await setup({ grantDays: 30 });
    const r = await redeemAccessCode(deps, { userId: "u1", code: "KP-TEST-CODE" }, NOW);
    expect(r.ok && r.endsAt).toBe("2027-01-17T12:00:00.000Z");
  });

  it("refuses a wrong, stopped or expired code the same way", async () => {
    for (const over of [{}, { revokedAt: NOW.toISOString() }, { expiresAt: NOW.toISOString() }]) {
      const { deps, granted } = await setup(over);
      const code = Object.keys(over).length ? "KP-TEST-CODE" : "KP-WRONG";
      expect(await redeemAccessCode(deps, { userId: "u1", code }, NOW)).toEqual({
        ok: false,
        reason: "unknown",
      });
      expect(granted).toHaveLength(0);
    }
  });

  it("stops at its number of uses, but lets an account that has it type it again", async () => {
    const full = await setup({}, ["a", "b"]);
    expect(await redeemAccessCode(full.deps, { userId: "u1", code: "KP-TEST-CODE" }, NOW)).toEqual({
      ok: false,
      reason: "used-up",
    });
    expect((await redeemAccessCode(full.deps, { userId: "a", code: "KP-TEST-CODE" }, NOW)).ok).toBe(
      true
    );
  });

  it("stops at its number of uses when several accounts type it at once", async () => {
    const { deps, held } = await setup();
    const all = await Promise.all(
      ["a", "b", "c", "d", "e"].map((userId) =>
        redeemAccessCode(deps, { userId, code: "KP-TEST-CODE" }, NOW)
      )
    );
    expect(all.filter((r) => r.ok)).toHaveLength(2);
    expect(held.filter((h) => !h.ended)).toHaveLength(2);
  });

  it("does not bring back a plan the founder ended", async () => {
    const { deps, granted, held } = await setup();
    await redeemAccessCode(deps, { userId: "a", code: "KP-TEST-CODE" }, NOW);
    held[0].ended = true;
    expect((await redeemAccessCode(deps, { userId: "a", code: "KP-TEST-CODE" }, NOW)).ok).toBe(
      false
    );
    expect(granted).toHaveLength(1);
  });
});
