// @vitest-environment node
// A tutor's link asks before it joins: opening it changes nothing, and only Join puts the student in.
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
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
vi.mock("@/lib/security/code-tries", () => ({
  tryCode: vi.fn(async (_: string, enter: () => Promise<unknown>) => enter()),
}));
vi.mock("@/lib/auth/ensure-user", () => ({
  ensureUserRow: async (clerkId: string) =>
    (await m.deps.store.userByClerkId(clerkId)) ??
    m.deps.store.addUser({ clerkId, role: "student" }),
}));
vi.mock("@/lib/tutor-affiliate/server", () => ({
  get affiliateDeps() {
    return m.deps;
  },
  requireClerkId: async () => m.user,
}));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (clerkId: string) => ({ clerkId }),
  resolveEffectiveRole: async (clerkId: string) =>
    (await m.deps.store.userByClerkId(clerkId))?.role ?? null,
}));
vi.mock("@/components/parent/SwitchAccount", () => ({
  SwitchAccount: ({ backTo }: { backTo: string }) => <button>{`switch ${backTo}`}</button>,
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
import ClassLink from "../class/page";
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

describe("opened from an account that is no student's (G97, G98)", () => {
  it("tells a parent it is for their student, and offers the student's own account", async () => {
    m.deps.store.addUser({ clerkId: "parent_1", role: "parent" });
    m.user = "parent_1";
    const html = await open();
    expect(html).toContain("This link is for your student");
    expect(html).toContain('href="/portal"');
    expect(html).toContain(`switch /join/${CODE}`);
    const school = renderToStaticMarkup(
      await ClassLink({ searchParams: Promise.resolve({ code: "math7" }) })
    );
    expect(school).toContain("This link is for your student");
    expect(school).toContain("switch /join/class?code=MATH7");
  });

  it("tells a tutor whose link it is: their own, or another tutor's", async () => {
    tutor("Omar", "WXYZ-2345");
    m.user = "tutor_Maya";
    const own = await open();
    expect(own).toContain("This is your own link");
    expect(own).not.toContain("switch ");
    expect(await open("WXYZ-2345")).toContain("This link is for a student");
  });

  it("a class link still takes a student to Settings, and a visitor to sign up", async () => {
    const go = () => ClassLink({ searchParams: Promise.resolve({ code: "math7" }) });
    await expect(go()).rejects.toThrow("class=MATH7");
    m.user = null;
    await expect(go()).rejects.toThrow("redirect:/auth/sign-up");
  });
});

describe("opened by a new account that has no record yet", () => {
  const record = () => m.deps.store.userByClerkId("new_1");
  beforeEach(() => void (m.user = "new_1"));

  it("shows whose group it is and makes no one a student; Join does", async () => {
    expect(await open()).toContain("Maya R. invited you");
    expect(await record()).toBeNull();
    await expect(press(CODE)).rejects.toThrow("redirect:/dashboard/student");
    expect((await record())?.role).toBe("student");
    expect(live()).toHaveLength(1);
  });

  it("is asked who it is for before a class link or a wrong code, and comes back to it", async () => {
    const school = ClassLink({ searchParams: Promise.resolve({ code: "math7" }) });
    await expect(school).rejects.toThrow(
      "redirect:/onboarding?link=%2Fjoin%2Fclass%3Fcode%3DMATH7"
    );
    await expect(open("ZZZZ-ZZZZ")).rejects.toThrow(
      "redirect:/onboarding?link=%2Fjoin%2FZZZZ-ZZZZ"
    );
    expect(await record()).toBeNull();
  });

  it("does not fetch the portal ahead: Join opened what a new account saw before it", () => {
    const source = readFileSync("src/app/join/[code]/JoinTutor.tsx", "utf8");
    expect(source).toMatch(/href="\/dashboard\/student" prefetch=\{false\}/);
  });
});

it("counts the codes tried by a link with the ones typed in Settings", async () => {
  const { tryCode } = await import("@/lib/security/code-tries");
  vi.mocked(tryCode).mockResolvedValue({ refused: "later" });
  await expect(open()).rejects.toThrow("redirect:");
  await expect(press(CODE)).rejects.toThrow("redirect:");
  expect(tryCode).toHaveBeenCalledWith("student_1", expect.any(Function));
  expect(live()).toHaveLength(0);
});
