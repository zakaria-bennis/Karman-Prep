// Who the server hands a lesson film to (founder, 2026-12-25: "Paid plans only"). The plan is worked out from
// the student's own rows, as in the app; nothing the page sends can change the answer.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlanDataSource } from "@/lib/plans/plan-data";
import { NOW, STUDENT, TUTOR, at, fakeSource, grant, sub } from "@/lib/plans/resolve.fake";

const now = vi.hoisted(() => ({
  user: null as string | null,
  source: null as PlanDataSource | null,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("tests use a fake data source");
  },
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: now.user }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (clerkId: string) => ({ clerkId }),
}));
vi.mock("@/lib/plans", async (original) => {
  const plans = await original<typeof import("@/lib/plans")>();
  return { ...plans, getPlan: (id: string) => plans.getPlan(id, now.source!, NOW) };
});

import { openFilmAction } from "./film-actions";
import { readPass } from "./film-door";
import { FILMED } from "./films";

const SECRET = "a secret for the test";
const SKILL = FILMED[0];
const ask = (rows: Parameters<typeof fakeSource>[0] = {}) => {
  now.source = fakeSource(rows).source;
  return openFilmAction(SKILL);
};
const opens = (address: string) =>
  readPass(SECRET, address.split("/").pop() ?? "", Date.now())?.part ?? null;

beforeEach(() => {
  vi.stubEnv("LESSON_FILMS_SECRET", SECRET);
  now.user = STUDENT;
});

describe("the lesson film", () => {
  it.each([
    ["Free", {}],
    ["a canceled Pro", { subscriptions: [sub(STUDENT, "pro", "canceled")] }],
    ["a trial that was not paid", { subscriptions: [sub(STUDENT, "pro", "incomplete_expired")] }],
    ["an unpaid Pro, its month over", { subscriptions: [sub(STUDENT, "pro", "past_due", -1)] }],
    [
      "a Cohort whose SAT is over",
      {
        grants: [grant(STUDENT, "cohort", "purchase", { startsAt: at(-60) })],
        satTestDate: at(-3).slice(0, 10),
      },
    ],
    [
      "a refunded Private",
      {
        grants: [grant(STUDENT, "private-10", "purchase", { revokedAt: at(-1) })],
      },
    ],
    ["another student's Pro", { subscriptions: [sub("user_other", "pro")] }],
  ])("gives %s the still, and no pass for the film or its captions", async (_, rows) => {
    const got = await ask(rows);
    expect(got?.watch).toBeNull();
    expect(opens(got!.still)).toBe("jpg");
    expect(JSON.stringify(got)).not.toMatch(/\.(mp4|vtt)\./);
  });

  it.each([
    ["Pro", { subscriptions: [sub(STUDENT, "pro")] }],
    ["a trial of Pro", { subscriptions: [sub(STUDENT, "pro", "trialing", 3)] }],
    ["a school's student", { grants: [grant(STUDENT, "practice", "school")] }],
    [
      "a tutor's student",
      {
        subscriptions: [sub(TUTOR, "tutor-affiliate")],
        grants: [grant(STUDENT, "practice", "tutor-affiliate")],
      },
    ],
    ["the Cohort", { grants: [grant(STUDENT, "cohort", "purchase")] }],
    ["Private 10", { grants: [grant(STUDENT, "private-10", "purchase")] }],
    ["Private 20", { grants: [grant(STUDENT, "private-20", "purchase")] }],
  ])("gives %s the film and its captions", async (_, rows) => {
    const got = await ask(rows);
    expect(opens(got!.watch!.video)).toBe("mp4");
    expect(opens(got!.watch!.captions)).toBe("vtt");
  });

  it("gives nothing to someone not signed in", async () => {
    now.user = null;
    expect(await ask({ subscriptions: [sub(STUDENT, "pro")] })).toBeNull();
  });

  it("does not take a still's pass for the film", async () => {
    const still = (await ask())!.still;
    expect(opens(still.replace(".jpg.", ".mp4."))).toBeNull();
  });
});
