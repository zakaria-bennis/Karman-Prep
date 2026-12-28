// The admin's portal view: counts that could not be read are null (the Library then shows its usual
// single count, never made-up zeros), and a slow count still leaves the viewer an admin. Invented data.
import { beforeEach, describe, expect, it, vi } from "vitest";

const view = vi.hoisted(() => ({
  answer: { data: null as unknown, error: null as unknown },
  calls: 0,
  slow: false,
}));
const admin = vi.hoisted(() => ({ is: true }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/admin-guard", () => ({
  adminOrNull: async () => (admin.is ? { id: "user_invented_admin" } : null),
}));
vi.mock("@/lib/auth/dev-auth", () => ({
  safeAuth: async () => ({ userId: "user_invented_admin" }),
}));
vi.mock("@/lib/student/account", () => ({
  accountRow: async () => ({ role: admin.is ? "admin" : "student" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => {
        view.calls++;
        return view.slow ? new Promise(() => undefined) : Promise.resolve(view.answer);
      },
    }),
  }),
}));

const { forgetOriginCounts, generatedAdminView } = await import("./admin");
const { originCountOf } = await import("@/app/dashboard/student/_portal/portalData");

beforeEach(() => {
  forgetOriginCounts();
  admin.is = true;
  view.calls = 0;
  view.slow = false;
  view.answer = { data: null, error: { message: "canceling statement due to statement timeout" } };
});

describe("generatedAdminView", () => {
  it("gives null counts when the view fails, and does not ask it again for a while", async () => {
    expect(await generatedAdminView()).toEqual({ counts: null });
    expect(await generatedAdminView()).toEqual({ counts: null });
    expect(view.calls).toBe(1);
  });

  it("gives the counts the view read", async () => {
    view.answer = {
      data: [
        { skill_id: "rw-main-idea", origin: "original", questions: 40 },
        { skill_id: "rw-main-idea", origin: "generated", questions: 9 },
      ],
      error: null,
    };
    const got = await generatedAdminView();
    expect(Object.values(got!.counts!)).toEqual([{ original: 40, generated: 9 }]);
  });

  it("keeps the viewer an admin when the counts are given up on", async () => {
    view.slow = true;
    const got = await generatedAdminView(async () => null);
    expect(got).toEqual({ counts: null });
  });

  it("is null for everyone who is not an admin", async () => {
    admin.is = false;
    expect(await generatedAdminView()).toBeNull();
  });
});

describe("originCountOf (the Library's admin count)", () => {
  it("is null, never zeros, when the counts were not read", () => {
    expect(originCountOf({ counts: null }, "Main Idea")).toBeNull();
    expect(originCountOf(null, "Main Idea")).toBeNull();
    expect(originCountOf(undefined, "Main Idea")).toBeNull();
  });

  it("is zero for a skill missing from counts that were read", () => {
    expect(originCountOf({ counts: {} }, "Main Idea")).toEqual({ original: 0, generated: 0 });
    expect(
      originCountOf({ counts: { "Main Idea": { original: 3, generated: 1 } } }, "Main Idea")
    ).toEqual({ original: 3, generated: 1 });
  });
});
