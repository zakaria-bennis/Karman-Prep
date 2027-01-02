// What a parent may buy for a student whose school or outside tutor gives them Pro (founder, 2026-12-31: "No, nothing
// for sale"), and what the parent of an outside tutor's student has.
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  hidden: vi.fn(async (_ids: readonly string[]): Promise<Map<string, string>> => new Map()),
  plan: "practice",
  tutor: false,
  billing: { status: null as string | null, renewing: false, payer: false },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/offers", () => ({ hiddenFromParents: m.hidden }));
vi.mock("@/lib/checkout/cohort-now", () => ({ holdsCohortCached: vi.fn(async () => false) }));
vi.mock("@/lib/checkout/package-rules", () => ({ packageSaleEndsFor: vi.fn(async () => null) }));
vi.mock("@/lib/student/context", () => ({
  studentContextFor: async () => ({ userId: "maya", plan: { id: m.plan } }),
}));
vi.mock("@/lib/student/keep-pro-open", () => ({ dateAskWithHours: async () => null }));
vi.mock("@/lib/chat/extras", () => ({ tutorOf: async () => null }));
vi.mock("@/lib/plans/class-seat", async (real) => ({
  ...(await real<typeof import("@/lib/plans/class-seat")>()),
  cohortPaused: async () => false,
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => {
      throw new Error("no database in this test");
    },
  }),
}));
vi.mock("./billing", () => ({
  billingSource: async () => ({ ...m.billing, customerId: null, placeholder: false, paid: [] }),
}));
vi.mock("@/lib/portal/load", () => ({
  loadPortalData: async () => ({
    planId: m.plan,
    ...(m.tutor ? { proFromTutor: true } : {}),
    testDate: null,
    student: { label: "Maya", days: 0, exams: [], now: 0, testIn: null, blank: true, log: [] },
    streak: 0,
    today: { dailyDone: false, challengeDone: false, kept: false },
    rewards: { face: "fox", outfit: {} },
    prefs: {},
    skills: {},
    reinforce: [],
    homework: null,
    entry: null,
    schedule: null,
  }),
}));

import { pagesOf } from "@/app/dashboard/parent/_portal/nav";
import { loadParentView } from "./view-server";
import type { ParentContext } from "./server";

const kid = (id: string) => ({ id, clerkId: `${id}_clerk`, firstName: id, name: id });
// ids as users.id has them: the pay link is made of one
const MAYA = "da000000-0000-4000-8000-0000000000a1";
const THEO = "da000000-0000-4000-8000-0000000000a2";
const ctx: ParentContext = {
  viewer: { userId: "parent", clerkId: "parent_clerk", firstName: "Rachel", email: null },
  isAdmin: false,
  viewingAs: false,
  children: [kid(MAYA), kid(THEO)],
};
/** What is for sale with this child open: whether Get Pro shows, and each child's Private hours. */
const sold = async (open: string) => {
  const view = await loadParentView(ctx, ctx.children.find((c) => c.id === open)!);
  return [!!view.child?.pay, ...view.children.map((c) => c.hours)];
};

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "secret");
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.hidden.mockImplementation(async () => new Map([[MAYA, "school"]]));
  m.plan = "practice";
  m.tutor = false;
  m.billing = { status: null, renewing: false, payer: false };
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("sells nothing for the child with a school, and the usual for the other", async () => {
  expect(await sold(MAYA)).toEqual([false, "asked", "open"]);
  m.plan = "free";
  expect(await sold(THEO)).toEqual([true, "asked", "open"]);
});

it("brings the offers back when the school's time is over", async () => {
  m.hidden.mockImplementation(async () => new Map());
  m.plan = "free";
  expect(await sold(MAYA)).toEqual([true, "open", "open"]);
});

it("offers nothing when the school could not be read", async () => {
  m.hidden.mockImplementation(async () => Promise.reject(new Error("down")));
  m.plan = "free";
  expect(await sold(THEO)).toEqual([false, "asked", "asked"]);
});

it("leaves a family that pays its own billing, and its Private hours to top up", async () => {
  m.plan = "pro";
  m.billing = { status: "active", renewing: true, payer: true };
  const paying = await loadParentView(ctx, ctx.children[0]);
  expect(paying.child?.billing).toMatchObject({ renewing: true, canManage: true });
  m.plan = "private-10";
  expect(await sold(MAYA)).toEqual([false, "open", "open"]);
});

it("opens the whole parent portal for an outside tutor's student, without the guarantee, and sells nothing", async () => {
  m.tutor = true;
  m.hidden.mockImplementation(async () => new Map([[MAYA, "tutor"]]));
  expect(await sold(MAYA)).toEqual([false, "asked", "open"]);
  const { child } = await loadParentView(ctx, ctx.children[0]);
  expect(pagesOf(child)).toEqual(["home", "progress", "chat", "account", "day"]);
  expect(child).toMatchObject({ planName: "Pro", daily: true, guaranteed: false, pro: null });
});

it("shows what Free shows once the tutor's code gives nothing, with the offers back", async () => {
  m.hidden.mockImplementation(async () => new Map());
  m.plan = "free";
  expect(await sold(MAYA)).toEqual([true, "open", "open"]);
  const { child } = await loadParentView(ctx, ctx.children[0]);
  expect(pagesOf(child)).toEqual(["home", "progress", "account"]);
  expect(child).toMatchObject({ planName: "Free", daily: false });
});
