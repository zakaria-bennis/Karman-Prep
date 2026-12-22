// Every place a code is typed stops an account that tries many of them in a minute, before looking the
// code up; and the counts in the code match the ones the Worker is given.
import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ within: vi.fn(async () => false), looked: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("./rate-limit", async (real) => ({
  ...(await real<typeof import("./rate-limit")>()),
  withinLimit: m.within,
}));
vi.mock("@/lib/tutor-affiliate/server", () => ({
  requireClerkId: async () => "user_me",
  affiliateDeps: {},
}));
vi.mock("@/lib/tutor-affiliate/service", () => ({
  redeemAffiliateCode: m.looked,
  leaveAffiliateTutor: vi.fn(),
  getStudentAffiliateStatus: vi.fn(),
}));
vi.mock("@/lib/access-codes/server", () => ({ accessCodeDeps: () => ({}) }));
vi.mock("@/lib/access-codes/redeem", async (real) => ({
  ...(await real<typeof import("@/lib/access-codes/redeem")>()),
  redeemAccessCode: m.looked,
}));
vi.mock("@/lib/school/join-class", () => ({ joinSchoolClass: m.looked }));
vi.mock("@/lib/portal/own-student", () => ({
  ownStudent: async () => ({ ok: true, student: { id: "s1", clerkId: "user_me" } }),
  viewedStudent: vi.fn(),
  portalDb: vi.fn(),
}));

import { redeemCodeAction } from "@/app/join/actions";
import { actionRedeemAccessCode } from "@/lib/portal/access-code-actions";
import { actionJoinClass } from "@/lib/portal/settings-people-actions";
import { LIMITS, TOO_MANY_TRIES } from "./rate-limit";

beforeEach(() => vi.clearAllMocks());

it.each([
  ["a tutor's code", () => redeemCodeAction({ code: "ABCDEF" })],
  ["an access code", () => actionRedeemAccessCode({ code: "ABCDEF" })],
  ["a class code", () => actionJoinClass({ code: "LKV3PQ" })],
])("%s: says to wait, and looks nothing up", async (_name, enter) => {
  const answer = await enter();
  expect(answer.ok).toBe(false);
  expect(JSON.stringify(answer)).toContain(TOO_MANY_TRIES);
  expect(m.within).toHaveBeenCalledWith("form", "user_me");
  expect(m.looked).not.toHaveBeenCalled();
});

it("counts the same as the Worker is told to", () => {
  const toml = readFileSync("wrangler.toml", "utf8");
  for (const [kind, limit] of Object.entries(LIMITS))
    expect(toml).toMatch(
      new RegExp(
        `name = "${kind.toUpperCase()}_LIMITER"\\n.*\\nsimple = \\{ limit = ${limit}, period = 60 \\}`
      )
    );
});
