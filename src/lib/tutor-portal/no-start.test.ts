import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ plans: {} as Record<string, string>, starts: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/plans/many", () => ({
  getPlans: async () => new Map(Object.entries(t.plans).map(([id, planId]) => [id, { planId }])),
}));
vi.mock("@/lib/guarantee/official-start", async (real) => ({
  ...(await real<typeof import("@/lib/guarantee/official-start")>()),
  loadOfficialStarts: t.starts,
}));
import { NO_START, UNKNOWN_START } from "@/lib/guarantee/official-start";
import { noStartOf } from "./no-start";

const of = () => noStartOf({} as never, Object.keys(t.plans));
beforeEach(() => {
  t.plans = { cohort: "cohort", hers: "private-10", sent: "private-20", pro: "pro" };
  t.starts.mockReset().mockResolvedValue(
    new Map([
      ["cohort", { ...NO_START }],
      ["hers", { ...NO_START, start: { id: "s", score: 1000, source: "placement", at: "" } }],
      ["sent", { ...NO_START, inReview: true, reviewWhy: "report" }],
    ])
  );
});

it("names the students on a guarantee with no exam taken and no report sent", async () => {
  expect([...(await of())]).toEqual(["cohort"]);
  // one with no guarantee is never asked about
  expect(t.starts.mock.calls[0]![1]).toEqual(["cohort", "hers", "sent"]);
});

it("names nobody when it cannot be read", async () => {
  t.starts.mockResolvedValue(new Map([["cohort", UNKNOWN_START]]));
  expect((await of()).size).toBe(0);
  t.starts.mockRejectedValue(new Error("down"));
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  expect((await of()).size).toBe(0);
});
