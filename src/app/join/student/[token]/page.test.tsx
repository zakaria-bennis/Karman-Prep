// The invitation says which child it is for (founder, 2027-01-01), on the page and while it is open, nowhere else.
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ view: {} as unknown, family: false }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "user_kai" }) }));
const made = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: made }));
vi.mock("@/lib/reserve/buyer", () => ({
  reserveProfile: async () => ({ email: "new@example.com" }),
}));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (clerkId: string) => ({ clerkId }),
}));
const kai = { id: "kai", role: "student", first_name: null, email: "kai@example.com" };
let me: typeof kai | null = kai;
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: me }) }) }) }),
  }),
}));
vi.mock("@/lib/parent/after-invite", () => ({ afterInvite: async () => "/learn/diagnostic" }));
vi.mock("@/lib/parent/messages", () => ({ isLinkedFamily: async () => m.family }));
vi.mock("@/lib/parent/student-invites", () => ({ viewStudentInvite: async () => m.view }));
vi.mock("@/components/parent/SwitchAccount", () => ({ SwitchAccount: () => null }));
vi.mock("./actions", () => ({ acceptStudentInviteAction: "", declineStudentInviteAction: "" }));
vi.mock("@/components/portal-kit/JoinFrame", () => ({
  JoinFrame: (p: { title: string; children: React.ReactNode }) => (
    <main>
      <h1>{p.title}</h1>
      {p.children}
    </main>
  ),
}));

const { default: Page, metadata } = await import("./page");
const open = (forName: string | null) => ({
  state: "open",
  parent: { id: "mom", firstName: "Nadia", name: "Nadia", email: "mom@example.com" },
  forName,
});
const shown = async (view: unknown, family = false) => {
  Object.assign(m, { view, family });
  const page = await Page({
    params: Promise.resolve({ token: "a".repeat(43) }),
    searchParams: Promise.resolve({}),
  });
  return renderToStaticMarkup(page);
};

it("says who the link is for, also to a brother or sister already connected", async () => {
  for (const family of [false, true])
    expect(await shown(open("Lea"), family)).toContain("This link is for Lea.");
  expect(await shown(open("Lea"))).toMatch(/your brother or sister, leave it for them/);
  expect(JSON.stringify(metadata)).not.toContain("Lea");
});

it("says nothing of it when no name was typed, or once the link is over", async () => {
  for (const view of [open(null), { state: "used" }, { state: "expired", parentId: "mom" }])
    expect(await shown(view)).not.toContain("This link is for");
});

it("shows a new account the invite, and makes it nobody's student by looking", async () => {
  me = null;
  const page = await shown(open("Lea"));
  me = kai;
  expect(page).toContain("Connect");
  expect(page).toContain("signed in as new@example.com");
  expect(made).not.toHaveBeenCalled();
});
