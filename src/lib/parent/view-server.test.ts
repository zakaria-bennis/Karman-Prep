import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  ask: vi.fn(async (): Promise<unknown> => null),
  paused: vi.fn(async () => false),
  invites: vi.fn(async (): Promise<unknown> => {
    throw new Error("no database in this test");
  }),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/checkout/cohort-now", () => ({ holdsCohortCached: vi.fn(async () => false) }));
vi.mock("@/lib/checkout/package-rules", () => ({ packageSaleEndsFor: vi.fn(async () => null) }));
vi.mock("@/lib/portal/load", () => ({ loadPortalData: vi.fn() }));
vi.mock("@/lib/student/context", () => ({ studentContextFor: vi.fn() }));
vi.mock("@/lib/chat/extras", () => ({
  // the parent's page asks for a failed lookup to be thrown, never read as "no tutor"
  tutorOf: vi.fn(async (_id: string, how?: { strict?: boolean }) => {
    if (how?.strict) throw new Error("no database in this test");
    return null;
  }),
}));
vi.mock("./student-invites", async (real) => ({
  ...(await real<typeof import("./student-invites")>()),
  listStudentInvites: m.invites,
}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: vi.fn() }));
vi.mock("@/lib/billing-portal/stripe", () => ({
  isPayer: vi.fn(),
  isPlaceholderCustomer: vi.fn(),
  mayCreateTestCustomer: vi.fn(),
}));
vi.mock("@/lib/plans/class-seat", async (real) => ({
  ...(await real<typeof import("@/lib/plans/class-seat")>()),
  cohortPaused: m.paused,
}));
vi.mock("@/lib/student/keep-pro-open", () => ({ dateAskWithHours: m.ask }));
import { loadPortalData } from "@/lib/portal/load";
import { studentContextFor } from "@/lib/student/context";
import { untypedAdmin } from "@/lib/school/db";
import { getPlan } from "@/lib/plans/resolve";
import type { PlanDataSource, PlanGrant } from "@/lib/plans/plan-data";
import { chatLines, loadParentView } from "./view-server";
import type { ParentContext } from "./server";

describe("the tutor chat a parent reads", () => {
  it("shows every word, and names a photo or a shared question", () => {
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
        id: "1b",
        sender_id: "s",
        content: "my notes",
        media_urls: ["y.jpg"],
        question: null,
        from_assistant: false,
        created_at: "ab",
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
      ["1b", "Photo: my notes", "photo", true, ""],
      ["2", "Shared a question: see this", "question", true, ""],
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
    cohortSats: async () => ({ classDays: [], seatDays: {} }),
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
    vi.mocked(studentContextFor).mockResolvedValue({
      userId: "kid",
      plan: { id: plan.planId },
    } as never);
    vi.mocked(loadPortalData).mockResolvedValue({
      planId: plan.planId,
      testDate: sat,
      student: {
        label: "Sofia",
        days: 0,
        exams: [],
        now: 0,
        testIn: null,
        blank: true,
        log: [],
      },
      streak: 0,
      today: { dailyDone: false, challengeDone: false, kept: false },
      rewards: { face: "fox", outfit: {} },
      prefs: {},
      skills: {},
      reinforce: [],
      homework: null,
      entry: null,
      schedule: null,
      unread: ["schedule"],
    } as never);
    return loadParentView(ctx, ctx.children[0]!, {}, now);
  }

  it("names every part that did not load, so a screen never says there is nothing", async () => {
    const view = await viewWithSat("2027-03-06");
    expect(view.child?.failed).toEqual(
      expect.arrayContaining([
        "sessions",
        "hours",
        "notes",
        "messages",
        "chat",
        "parents",
        "raised",
      ])
    );
    expect(view.failed).toEqual(expect.arrayContaining(["settings", "seats"]));
  });

  it("shows a request they said no to by its name, and not one whose name went when they connected", async () => {
    const no = { status: "declined", createdAt: new Date().toISOString() };
    m.invites.mockResolvedValueOnce([
      { ...no, id: "1", label: "Leo" },
      { ...no, id: "2", label: null },
    ]);
    expect((await viewWithSat("2027-03-06")).refused).toEqual([{ id: "1", name: "Leo" }]);
    // a new link for Leo says enough
    m.invites.mockResolvedValueOnce([
      { ...no, id: "1", label: "Leo" },
      { ...no, id: "3", label: "leo Diaz", status: "waiting", createdAt: "2099-01-01T00:00:00Z" },
    ]);
    expect((await viewWithSat("2027-03-06")).refused).toEqual([]);
  });

  it("drops a request they said no to once the same student is asked again", async () => {
    const at = { createdAt: new Date().toISOString() };
    m.invites.mockResolvedValueOnce([
      { ...at, id: "2", label: "leo ", status: "waiting" },
      { ...at, id: "1", label: "Leo", status: "declined" },
      { ...at, id: "0", label: "Mia", status: "declined" },
    ]);
    expect((await viewWithSat("2027-03-06")).refused).toEqual([{ id: "0", name: "Mia" }]);
  });

  it("leaves the student's past questions unread: a parent's page never shows them", async () => {
    await viewWithSat("2027-03-06");
    expect(vi.mocked(loadPortalData).mock.lastCall?.[2]).toEqual({ sittings: "none" });
  });

  it("tells the parent when Pro will stop before the new SAT date, and only then", async () => {
    expect((await viewWithSat("2027-06-05")).child).not.toHaveProperty("proUntil");
    const ask = { date: "2027-06-05", until: "2027-05-01", over: false, hours: false, tutor: true };
    m.ask.mockResolvedValueOnce(ask);
    expect((await viewWithSat("2027-06-05")).child?.proUntil).toBe(
      "Sofia's SAT moved to June 5. Pro stays open until May 1. The tutor or Karman support can keep it going until the new date."
    );
  });

  it("calls a paused Cohort paused, never Free with Pro for sale", async () => {
    vi.stubEnv("CRON_SECRET", "secret");
    const past = new Date("2027-05-01T12:00:00Z");
    // with no plan standing: Free, and Pro is for sale only once billing was read
    const free = await viewWithSat("2027-01-05", past);
    expect([free.child?.planName, free.child?.paused]).toEqual(["Free", undefined]);
    m.paused.mockResolvedValueOnce(true);
    const off = await viewWithSat("2027-01-05", past);
    expect(off.child).toMatchObject({ planName: "9-week Cohort", paused: true, pay: null });
    // unread: the plan's card says so, and nothing is offered over it
    m.paused.mockRejectedValueOnce(new Error("no"));
    const unread = await viewWithSat("2027-01-05", past);
    expect(unread.child?.failed).toContain("billing");
    expect(unread.child?.pay).toBeNull();
    vi.unstubAllEnvs();
  });

  it("is guaranteed, not Private, while the SAT is still ahead", async () => {
    const view = await viewWithSat("2027-01-05");
    expect(view.child?.planId).toBe("cohort");
    expect(view.child?.guaranteed).toBe(true);
    expect(view.child?.private).toBe(false);
  });

  // pins today's rule (founder, 2026-11-08): a one-time purchase counts until 12:00 UTC the day after
  // the SAT (the end of the SAT day everywhere, purchase-access.ts), then the family reads as Free and
  // the menu drops the Guarantee (see FOR-FOUNDER G1)
  it("still counts a minute before noon UTC the day after the SAT", async () => {
    const view = await viewWithSat("2026-12-05", new Date("2026-12-06T11:59:00Z"));
    expect(view.child?.planId).toBe("cohort");
    expect(view.child?.guaranteed).toBe(true);
  });

  it("reads as Free a minute after noon UTC the day after the SAT", async () => {
    const view = await viewWithSat("2026-12-05", new Date("2026-12-06T12:01:00Z"));
    expect(view.child?.planId).toBe("free");
    expect(view.child?.guaranteed).toBe(false);
  });
});
