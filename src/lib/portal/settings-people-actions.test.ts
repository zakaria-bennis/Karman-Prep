// Whether a student has a plan besides the one their tutor's code gives (G83).
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ sources: [] as { kind: string }[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({
  getStudentAffiliateStatus: async () => ({ state: "active", tutorName: "Maya R." }),
}));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ sources: m.sources }) }));
vi.mock("@/lib/portal/settings-actions", () => ({ actionSaveName: vi.fn() }));
vi.mock("@/lib/school/join-class", () => ({ joinSchoolClass: vi.fn() }));
vi.mock("@/lib/security/code-tries", () => ({ tryCode: vi.fn() }));
vi.mock("./own-student", () => ({
  viewedStudent: async () => ({ ok: true, student: { id: "u1", clerkId: "c1" } }),
  ownStudent: vi.fn(),
  portalDb: () => ({
    from: () => ({ select: () => ({ eq: () => ({ is: async () => ({ data: [] }) }) }) }),
  }),
}));

import { actionPeople } from "./settings-people-actions";

beforeEach(() => {
  m.sources = [];
});

it.each([
  ["the tutor's alone", ["tutor-affiliate"], false],
  ["a plan they pay for too", ["subscription", "tutor-affiliate"], true],
  ["their school's too", ["tutor-affiliate", "school"], true],
  ["none", [], false],
])("%s", async (_, kinds, otherPlan) => {
  m.sources = kinds.map((kind) => ({ kind }));
  expect(await actionPeople({})).toMatchObject({ ok: true, otherPlan });
});
