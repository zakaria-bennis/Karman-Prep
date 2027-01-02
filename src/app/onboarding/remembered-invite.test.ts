// @vitest-environment node
// Get started goes back to a parent's invite this browser remembers only while it is open: for one that is over, it
// and /portal sent a new account to each other until the page was empty.
import { expect, it, vi } from "vitest";
import { newInviteToken } from "@/lib/parent/invite-core";

const m = vi.hoisted(() => ({ state: "open", token: "" }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: m.token }) }) }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "new_1" }) }));
vi.mock("@/lib/parent/student-invites", () => ({
  viewStudentInvite: async () => ({ state: m.state }),
}));
vi.mock("./OnboardingClient", () => ({ default: () => null }));
vi.mock("@/components/site/SitePage", () => ({ default: () => null }));
vi.mock("@/components/site/home/fonts", () => ({ litFonts: "" }));

it("follows an open invite, and asks the question when it is over", async () => {
  m.token = newInviteToken();
  const { default: Page } = await import("./page");
  const open = () => Page({ searchParams: Promise.resolve({}) });
  await expect(open()).rejects.toThrow("redirect:/portal");
  for (const state of ["used", "expired", "missing"]) {
    m.state = state;
    await expect(open()).resolves.toBeTruthy();
  }
});
