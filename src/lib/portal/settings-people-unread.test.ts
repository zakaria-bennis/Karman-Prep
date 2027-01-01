// A student's classes that cannot be read are said to have not loaded, never shown as no classes.
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({ getStudentAffiliateStatus: async () => null }));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ sources: [] }) }));
vi.mock("@/lib/portal/settings-actions", () => ({ actionSaveName: vi.fn() }));
vi.mock("@/lib/school/join-class", () => ({ joinSchoolClass: vi.fn() }));
vi.mock("@/lib/security/code-tries", () => ({ tryCode: vi.fn() }));
vi.mock("./own-student", () => ({
  viewedStudent: async () => ({ ok: true, student: { id: "u1", clerkId: "c1" } }),
  ownStudent: vi.fn(),
  portalDb: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ is: async () => ({ data: null, error: { message: "fetch failed" } }) }),
      }),
    }),
  }),
}));

import { actionPeople } from "./settings-people-actions";

it("says it did not load", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await actionPeople({})).toMatchObject({ ok: false });
});
