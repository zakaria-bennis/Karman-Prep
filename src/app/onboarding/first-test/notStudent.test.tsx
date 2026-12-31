// @vitest-environment node
// A signed-in parent or tutor who presses "Take the practice test" is told whose test it is (G101).
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ user: "u1" as string | null, role: "parent" }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: m.user }) }));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: vi.fn() }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (clerkId: string) => ({ clerkId }),
  resolveEffectiveRole: async () => m.role,
}));
vi.mock("./FirstTest", () => ({ FirstTest: () => <p>the choice</p> }));
vi.mock("@/components/site/home/fonts", () => ({ litFonts: "" }));
vi.mock("@/components/site/SitePage", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/portal-kit/JoinFrame", () => ({
  JoinFrame: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <main>
      <h1>{title}</h1>
      {children}
    </main>
  ),
}));
vi.mock("@/components/parent/SwitchAccount", () => ({
  SwitchAccount: ({ backTo }: { backTo: string }) => <button>{`switch ${backTo}`}</button>,
}));

import Page from "./page";

const open = async (test?: string) =>
  renderToStaticMarkup(await Page({ searchParams: Promise.resolve({ test }) }));

beforeEach(() => {
  m.user = "u1";
  m.role = "parent";
});

it("tells a parent it is for their student, and keeps the test they chose for that account", async () => {
  const html = await open("full");
  expect(html).toContain("The test is for your student");
  expect(html).toContain('href="/portal"');
  expect(html).toContain("switch /onboarding/first-test?test=full");
  expect(await open("nonsense")).toContain("switch /onboarding/first-test<");
});

it("tells a tutor it is for students", async () => {
  m.role = "affiliate_tutor";
  expect(await open()).toContain("The test is for students");
});

it("opens for a student, and sends a visitor to sign up", async () => {
  m.role = "student";
  expect(await open()).toContain("the choice");
  m.user = null;
  await expect(open("short")).rejects.toThrow("redirect:/auth/sign-up");
});
