// The parent sweep's fixes (2026-12-09): a child no longer linked opens the first child, not a 404;
// an admin viewing as someone never claims or accepts an invite for them; a new adult's account
// record is made before the parent invite page reads it.
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  ctx: { isAdmin: false, children: [] as { id: string }[], viewer: { userId: "p1" } },
  requireChild: vi.fn(),
  loadParentView: vi.fn(async (_ctx: unknown, child: unknown) => ({ child })),
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
  effective: { clerkId: "user_a", isImpersonating: false },
  ensureUserRow: vi.fn(async () => "u1"),
  becomeParent: vi.fn(async () => ({ ok: true, userId: "u1" })),
  claimInvite: vi.fn(),
  viewInvite: vi.fn(
    async (): Promise<{ outcome: string; studentFirstName: string | null }> => ({
      outcome: "missing",
      studentFirstName: null,
    })
  ),
  me: null as { id: string } | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: h.redirect, notFound: () => undefined }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/parent/server", () => ({
  requireParentContext: async () => h.ctx,
  requireChild: h.requireChild,
}));
vi.mock("@/lib/parent/view-server", () => ({ loadParentView: h.loadParentView }));
vi.mock("@/components/portal/useKeepZone", () => ({ KeepZone: () => null }));
vi.mock("./_portal/Portal", () => ({ default: () => null }));
// the invite page's frame loads fonts through next/font, which only the Next build provides
vi.mock("@/components/portal-kit/JoinFrame", () => ({ JoinFrame: () => null }));
vi.mock("@/components/parent/SwitchAccount", () => ({ SwitchAccount: () => null }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "user_real" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async () => h.effective,
}));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: h.ensureUserRow }));
vi.mock("@/lib/parent/account", () => ({ becomeParent: h.becomeParent }));
vi.mock("@/lib/parent/invites", () => ({ claimInvite: h.claimInvite, viewInvite: h.viewInvite }));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: h.me }) }) }) }),
  }),
}));

const TOKEN = "a".repeat(32);
const form = (token: string) => {
  const f = new FormData();
  f.set("token", token);
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
  h.ctx = { isAdmin: false, children: [], viewer: { userId: "p1" } };
  h.effective = { clerkId: "user_a", isImpersonating: false };
  h.me = null;
  h.viewInvite.mockResolvedValue({ outcome: "missing", studentFirstName: null });
});

describe("the parent portal's open child", () => {
  const open = async (child?: string) => {
    const { default: Page } = await import("./page");
    await Page({ searchParams: Promise.resolve({ child }) });
    return h.loadParentView.mock.calls[0][1];
  };
  const A = { id: "11111111-1111-4111-8111-111111111111" };
  const B = { id: "22222222-2222-4222-8222-222222222222" };

  it("opens the first child when the asked one is no longer linked (just disconnected)", async () => {
    h.ctx.children = [A];
    expect(await open(B.id)).toBe(A);
    expect(h.requireChild).not.toHaveBeenCalled();
  });

  it("opens nobody, not a 404, when the last child was disconnected", async () => {
    expect(await open(B.id)).toBeNull();
  });

  it("opens the asked child when it is linked", async () => {
    h.ctx.children = [A, B];
    expect(await open(B.id)).toBe(B);
  });

  it("says so when the asked child is no longer connected, and not when nothing was asked", async () => {
    h.ctx.children = [A];
    const { default: Page } = await import("./page");
    const gone = async (child?: string) =>
      (
        (await Page({ searchParams: Promise.resolve({ child }) })) as {
          props: { children: { props: { children: { props: { gone?: boolean } } } }[] };
        }
      ).props.children[1].props.children.props.gone;
    expect(await gone(B.id)).toBe(true);
    expect(await gone(A.id)).toBe(false);
    expect(await gone()).toBe(false);
  });

  it("still checks an admin's support view through requireChild", async () => {
    h.ctx = { isAdmin: true, children: [], viewer: { userId: "p1" } };
    h.requireChild.mockResolvedValue(B);
    expect(await open(B.id)).toBe(B);
    expect(h.requireChild).toHaveBeenCalledWith(h.ctx, B.id);
  });
});

describe("invites while an admin views as someone", () => {
  it("never claims a parent invite or makes the account a parent", async () => {
    h.effective = { clerkId: "user_a", isImpersonating: true };
    const { claimParentInviteAction } = await import("@/app/join/parent/[token]/actions");
    await expect(claimParentInviteAction(form(TOKEN))).rejects.toThrow(
      `redirect:/join/parent/${TOKEN}`
    );
    expect(h.becomeParent).not.toHaveBeenCalled();
    expect(h.claimInvite).not.toHaveBeenCalled();
  });
});

describe("claiming a parent invite that is no longer open", () => {
  it.each(["taken", "closed", "missing"])(
    "leaves the account as it is when the invite reads %s",
    async (outcome) => {
      h.me = { id: "u1" };
      h.viewInvite.mockResolvedValue({ outcome, studentFirstName: null });
      const { claimParentInviteAction } = await import("@/app/join/parent/[token]/actions");
      await expect(claimParentInviteAction(form(TOKEN))).rejects.toThrow(
        `redirect:/join/parent/${TOKEN}`
      );
      expect(h.becomeParent).not.toHaveBeenCalled();
      expect(h.claimInvite).not.toHaveBeenCalled();
    }
  );

  it("becomes a parent and claims when the invite is open", async () => {
    h.me = { id: "u1" };
    h.viewInvite.mockResolvedValue({ outcome: "claimed", studentFirstName: "Sam" });
    const { claimParentInviteAction } = await import("@/app/join/parent/[token]/actions");
    await expect(claimParentInviteAction(form(TOKEN))).rejects.toThrow("redirect:");
    expect(h.becomeParent).toHaveBeenCalledWith("user_a");
    expect(h.claimInvite).toHaveBeenCalledWith({ token: TOKEN }, "u1");
  });
});

describe("the parent invite page for a new adult", () => {
  it("makes no record for a made-up address", async () => {
    const { default: Page } = await import("@/app/join/parent/[token]/page");
    await Page({ params: Promise.resolve({ token: "nope" }), searchParams: Promise.resolve({}) });
    expect(h.ensureUserRow).not.toHaveBeenCalled();
  });

  it("shows a new adult the invite, and makes them nobody's student by it", async () => {
    const had = h.me;
    h.me = null as never;
    h.viewInvite.mockClear();
    const { default: Page } = await import("@/app/join/parent/[token]/page");
    await Page({ params: Promise.resolve({ token: TOKEN }), searchParams: Promise.resolve({}) });
    h.me = had;
    expect(h.viewInvite).toHaveBeenCalledWith({ token: TOKEN }, "");
    expect(h.ensureUserRow).not.toHaveBeenCalled();
  });

  it("makes no record for someone an admin is viewing as", async () => {
    h.effective = { clerkId: "user_a", isImpersonating: true };
    const { default: Page } = await import("@/app/join/parent/[token]/page");
    await Page({ params: Promise.resolve({ token: TOKEN }), searchParams: Promise.resolve({}) });
    expect(h.ensureUserRow).not.toHaveBeenCalled();
  });
});
