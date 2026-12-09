import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/checkout/cohort-now", () => ({ holdsCohortCached: vi.fn(async () => false) }));
vi.mock("@/lib/checkout/package-rules", () => ({ packageSaleEndsFor: vi.fn(async () => null) }));
vi.mock("@/lib/portal/load", () => ({ loadPortalData: vi.fn() }));
vi.mock("@/lib/student/context", () => ({ studentContextFor: vi.fn() }));
vi.mock("@/lib/chat/extras", () => ({ tutorOf: vi.fn() }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: vi.fn() }));
// the claim window reads the same fake source as getPlan (set per test below)
const claimSource = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/lib/plans/claim-window", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/plans/claim-window")>();
  return {
    ...actual,
    getClaimPlan: (id: string, _source: unknown, now?: Date) =>
      actual.getClaimPlan(id, claimSource.current as never, now),
  };
});
vi.mock("@/lib/billing-portal/stripe", () => ({
  isPayer: vi.fn(),
  isPlaceholderCustomer: vi.fn(),
  mayCreateTestCustomer: vi.fn(),
}));
import { loadPortalData } from "@/lib/portal/load";
import { studentContextFor } from "@/lib/student/context";
import { untypedAdmin } from "@/lib/school/db";
import { getPlan } from "@/lib/plans/resolve";
import type { PlanDataSource, PlanGrant } from "@/lib/plans/plan-data";
import { GUARANTEE } from "@/lib/marketing/offer";
import { chatLines, loadParentView } from "./view-server";

const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
import type { ParentContext } from "./server";

describe("the tutor chat a parent reads", () => {
  it("shows words, and only names a photo or a shared question", () => {
    const rows = [
      {
        id: "3",
        sender_id: "t",
        content: "Nice",
        media_urls: [],
        question: null,
        from_assistant: false,
        created_at: "c",
      },
      {
        id: "2",
        sender_id: "s",
        content: "see this",
        media_urls: [],
        question: { id: "q" },
        from_assistant: false,
        created_at: "b",
      },
      {
        id: "1",
        sender_id: "s",
        content: null,
        media_urls: ["x.jpg"],
        question: null,
        from_assistant: false,
        created_at: "a",
      },
      {
        id: "0",
        sender_id: "t",
        content: "  ",
        media_urls: [],
        question: null,
        from_assistant: true,
        created_at: "0",
      },
    ];
    const lines = chatLines(rows, "s", "David");
    expect(lines.map((l) => [l.id, l.text, l.extra, l.mine, l.who])).toEqual([
      ["1", null, "photo", true, ""],
      ["2", null, "question", true, ""],
      ["3", "Nice", null, false, "David"],
    ]);
  });
});

// A child bought a one-time Cohort seat. The real plan rules (getPlan) decide the plan from that grant
// and the child's SAT date, and the parent view turns the plan into the Guarantee flag the menu reads.
describe("a Cohort purchase in the parent view", () => {
  const NOW = new Date("2026-12-08T18:00:00Z");
  const grant: PlanGrant = {
    id: "g1",
    userId: "kid_clerk",
    planId: "cohort",
    source: "purchase",
    sourceRef: "cs_test",
    sponsorUserId: null,
    startsAt: "2026-10-01T00:00:00Z",
    expiresAt: null,
    revokedAt: null,
    createdAt: "2026-10-01T00:00:00Z",
  };
  const source = (sat: string | null): PlanDataSource => ({
    subscriptions: async () => [],
    grants: async () => [grant],
    sponsoredGrants: async () => [],
    insertGrant: async () => {
      throw new Error("not used");
    },
    restoreGrant: async () => {
      throw new Error("not used");
    },
    revokeGrants: async () => 0,
    answeredQuestionCount: async () => 0,
    satTestDate: async () => sat,
    cohortSatDate: async () => null,
    testerPlan: async () => null,
    saveTesterPlan: async () => {},
  });
  const ctx: ParentContext = {
    viewer: { userId: "parent", clerkId: "parent_clerk", firstName: "Rachel", email: null },
    isAdmin: false,
    viewingAs: false,
    children: [{ id: "kid", clerkId: "kid_clerk", firstName: "Sofia", name: "Sofia Garcia" }],
  };

  // each failed read is logged by design; keep the test output quiet
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  async function viewWithSat(sat: string | null, now = NOW) {
    claimSource.current = source(sat);
    const plan = await getPlan("kid_clerk", source(sat), now, {});
    // every database read fails, and the parent view falls back to empties for each
    vi.mocked(untypedAdmin).mockReturnValue(
      new Proxy(
        {},
        {
          get: () => () => {
            throw new Error("no database in this test");
          },
        }
      ) as never
    );
    vi.mocked(studentContextFor).mockResolvedValue({ userId: "kid" } as never);
    vi.mocked(loadPortalData).mockResolvedValue({
      planId: plan.planId,
      testDate: sat,
      student: {
        label: "Sofia",
        days: [],
        exams: [],
        now: null,
        testIn: null,
        blank: true,
        log: [],
      },
      streak: 0,
      today: null,
      skills: {},
      reinforce: [],
      homework: null,
      entry: null,
      schedule: null,
    } as never);
    return loadParentView(ctx, ctx.children[0]!, {}, now);
  }

  it("is guaranteed, not Private, while the SAT is still ahead", async () => {
    const view = await viewWithSat("2027-01-05");
    expect(view.child?.planId).toBe("cohort");
    expect(view.child?.guaranteed).toBe(true);
    expect(view.child?.private).toBe(false);
  });

  // a one-time purchase counts until 12:00 UTC the day after the SAT (the end of the SAT day everywhere,
  // purchase-access.ts), then the family reads as Free; the Guarantee stays while its claim is open
  // (GUARANTEE.claimDays after the SAT, plans/claim-window.ts)
  it("still counts a minute before noon UTC the day after the SAT", async () => {
    const view = await viewWithSat("2026-12-05", new Date("2026-12-06T11:59:00Z"));
    expect(view.child?.planId).toBe("cohort");
    expect(view.child?.guaranteed).toBe(true);
  });

  it("reads as Free a minute after noon UTC the day after the SAT, and keeps the Guarantee", async () => {
    const view = await viewWithSat("2026-12-05", new Date("2026-12-06T12:01:00Z"));
    expect(view.child?.planId).toBe("free");
    expect(view.child?.guaranteed).toBe(true);
    expect(view.child?.promise).not.toBeNull();
    expect(view.child?.guarantee?.plan).toBeTruthy();
  });

  it("keeps the Guarantee through the last day of the claim, then drops it", async () => {
    const last = addDays("2026-12-05", GUARANTEE.claimDays);
    const lastDay = await viewWithSat("2026-12-05", new Date(`${last}T18:00:00Z`));
    expect(lastDay.child?.guaranteed).toBe(true);
    const after = await viewWithSat("2026-12-05", new Date(`${addDays(last, 1)}T18:00:00Z`));
    expect(after.child?.planId).toBe("free");
    expect(after.child?.guaranteed).toBe(false);
    expect(after.child?.guarantee).toBeNull();
  });
});
