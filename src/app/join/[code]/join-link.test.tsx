// @vitest-environment node
// A tutor's link asks before it joins: opening it changes nothing, and only Join puts the student in.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { createMemoryAffiliateDeps } from "@/test/tutor-affiliate-memory-store";

const m = vi.hoisted(() => ({
  deps: null as unknown as ReturnType<typeof createMemoryAffiliateDeps>,
  user: "student_1" as string | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: m.user }) }));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: vi.fn() }));
vi.mock("@/lib/tutor-affiliate/server", () => ({
  get affiliateDeps() {
    return m.deps;
  },
  requireClerkId: async () => m.user,
}));
vi.mock("@/components/portal-kit/JoinFrame", () => ({
  JoinFrame: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <main>
      <h1>{title}</h1>
      {children}
    </main>
  ),
}));

import { joinTutorAction } from "./actions";
import Page from "./page";

const CODE = "ABCD-EFGH";
const open = async (code = CODE) =>
  renderToStaticMarkup(await Page({ params: Promise.resolve({ code }) }));
const press = (code: string) => {
  const form = new FormData();
  form.set("code", code);
  return joinTutorAction(form);
};
const live = () => m.deps.store.links.filter((l) => !l.removedAt);

function tutor(first: string, code: string) {
  const user = m.deps.store.addUser({
    clerkId: `tutor_${first}`,
    role: "affiliate_tutor",
    firstName: first,
    lastName: "Rivera",
  });
  const affiliate = m.deps.store.addAffiliate({ tutorUserId: user.id });
  m.deps.store.addCode(affiliate.id, code);
  m.deps.setSubscription(user.id, "active");
}

beforeEach(() => {
  m.deps = createMemoryAffiliateDeps();
  m.user = "student_1";
  tutor("Maya", CODE);
  m.deps.store.addUser({ clerkId: "student_1", role: "student" });
});

it("names the tutor, says what they will see, and joins no one", async () => {
  const html = await open();
  expect(html).toContain("Maya R. invited you");
  expect(html).toContain("your answers");
  expect(html).toMatch(/<button[^>]*>Join<\/button>/);
  expect(live()).toHaveLength(0);
  expect(m.deps.activeGrants.size).toBe(0);
});

it("joins on the press, and the link then goes straight to the portal", async () => {
  await expect(press(CODE)).rejects.toThrow("redirect:/dashboard/student");
  expect(live()).toHaveLength(1);
  await expect(open()).rejects.toThrow("redirect:/dashboard/student");
});

it("never moves a student out of the group they are in", async () => {
  await press(CODE).catch(() => null);
  tutor("Omar", "WXYZ-2345");
  await expect(open("WXYZ-2345")).rejects.toThrow("code=WXYZ-2345");
  await expect(press("WXYZ-2345")).rejects.toThrow("code=WXYZ-2345");
  expect(live()).toHaveLength(1);
});

it("sends a code that opens nothing to Settings, and a visitor to sign up first", async () => {
  await expect(open("ZZZZ-ZZZZ")).rejects.toThrow("code=ZZZZ-ZZZZ");
  m.user = null;
  await expect(open()).rejects.toThrow("redirect:/auth/sign-up?redirect_url=%2Fjoin%2FABCD-EFGH");
});
