// @vitest-environment jsdom
// What a link between a parent and a student says to the one who should not, or can no longer, use it: each is told
// what they can do, and has a way back to their own portal (2027-01-01).
import { cleanup, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  role: "student",
  view: {} as Record<string, unknown>,
  invite: {} as Record<string, unknown>,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/components/portal-kit/JoinFrame", () => ({
  JoinFrame: (p: { title: string; children: React.ReactNode }) => (
    <main>
      <h1>{p.title}</h1>
      {p.children}
    </main>
  ),
}));
vi.mock("@/components/parent/SwitchAccount", () => ({ SwitchAccount: () => null }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "u" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async () => ({ clerkId: "u", isImpersonating: false }),
}));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: async () => "me" }));
vi.mock("@/lib/parent/invites", () => ({ viewInvite: async () => h.view }));
vi.mock("@/lib/parent/student-invites", () => ({ viewStudentInvite: async () => h.invite }));
vi.mock("@/lib/parent/after-invite", () => ({ afterInvite: async () => "/dashboard/mine" }));
vi.mock("./parent/[token]/actions", () => ({ claimParentInviteAction: vi.fn() }));
vi.mock("./student/[token]/actions", () => ({
  acceptStudentInviteAction: vi.fn(),
  declineStudentInviteAction: vi.fn(),
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: { id: "me", role: h.role } }) }),
      }),
    }),
  }),
}));
import ParentPage from "./parent/[token]/page";
import StudentPage from "./student/[token]/page";

// a parent's token and a student's differ in length
const at = {
  params: Promise.resolve({ token: "a".repeat(32) }),
  searchParams: Promise.resolve({}),
};
const text = () => document.body.textContent ?? "";
beforeEach(cleanup);

it("a student at a dead parent link is told how to make a new one, and goes back to their own portal", async () => {
  h.role = "student";
  h.view = { outcome: "expired", studentFirstName: null };
  render(await ParentPage(at));
  expect(text()).toContain("Make a new one in Account");
  expect(text()).not.toContain("Ask your student");
  expect(screen.getByRole("link").getAttribute("href")).toBe("/dashboard/student");
});

it("a student's own link says to send it only while it works", async () => {
  h.role = "student";
  h.view = { outcome: "self", studentFirstName: null, used: false, over: false };
  render(await ParentPage(at));
  expect(text()).toContain("Send this link to your parent");
  cleanup();
  h.view = { outcome: "self", studentFirstName: null, used: true, over: true };
  render(await ParentPage(at));
  expect(text()).toContain("This link was already used");
  expect(text()).not.toContain("Send this link");
});

it("a parent at a dead link is still sent to their student and their portal", async () => {
  h.role = "parent";
  h.view = { outcome: "expired", studentFirstName: null };
  render(await ParentPage(at));
  expect(text()).toContain("Ask your student");
  expect(screen.getByRole("link").getAttribute("href")).toBe("/dashboard/parent");
});

it("a parent who opens a student's link has a way back", async () => {
  h.role = "parent";
  h.invite = {
    state: "open",
    parent: { id: "p", firstName: "Dana", name: "Dana Lee", email: null },
  };
  render(await StudentPage({ ...at, params: Promise.resolve({ token: "a".repeat(43) }) }));
  expect(text()).toContain("Use your student account");
  expect(screen.getByRole("link").getAttribute("href")).toBe("/dashboard/mine");
});
