// A scholarship is approved for the report the admin looked at, never for one sent since. Made-up ids.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  claim: {} as Record<string, unknown>,
  sat: "",
  update: vi.fn(async (..._a: unknown[]): Promise<object | null> => ({})),
}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("./queries", () => ({
  getClaim: async () => t.claim,
  getCohort: async () => ({ tier: "small_group", satDate: t.sat }),
  cohortClaims: async () => [],
  updateClaim: t.update,
  addEvent: vi.fn(),
  toRankInput: (c: unknown) => c,
}));
vi.mock("./ranking", async (real) => ({
  ...(await real<typeof import("./ranking")>()),
  canApprove: () => ({ ok: true, shareCents: 100, tiedWith: 0 }),
}));
import { NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { approveClaimSchema } from "./schemas";
import { approveClaim } from "./service";

const SEEN = "a".repeat(64);
beforeEach(() => {
  t.update.mockClear();
  t.sat = NEXT_PROGRAMS[0].satDate;
  t.claim = { check_verdict: "pass", cohort_id: "c1", report_sha256: SEEN };
});

it("approves the report on the screen, and only while it is still that one", async () => {
  await approveClaim("k1", "admin", { note: "", report: SEEN });
  expect(t.update.mock.calls[0][2]).toEqual({ status: ["submitted"], report: SEEN });
});

it("a report sent since is not approved", async () => {
  t.claim.report_sha256 = "b".repeat(64);
  await expect(approveClaim("k1", "admin", { note: "", report: SEEN })).rejects.toThrow(
    "another report"
  );
  expect(t.update).not.toHaveBeenCalled();
});

it("a claim from a class the scholarship is not for is not approved", async () => {
  t.sat = NEXT_PROGRAMS[1].satDate;
  await expect(approveClaim("k1", "admin", { note: "", report: SEEN })).rejects.toThrow(
    "The Summit Scholarship is only for the class that starts"
  );
  expect(t.update).not.toHaveBeenCalled();
});

it("an approval must name its report", () => {
  const claimId = "00000000-0000-4000-8000-000000000001";
  expect(approveClaimSchema.safeParse({ claimId }).success).toBe(false);
  expect(approveClaimSchema.safeParse({ claimId, report: SEEN }).success).toBe(true);
});
