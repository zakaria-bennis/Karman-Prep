// Who pays, decides (review of PR 406, 2026-12-17): the one server check behind every billing read
// and action. A student paying for themself, a parent paying for one child of two, a second parent
// who does not pay, a self-paying student with a linked parent, and an admin viewing as someone.
import { beforeEach, describe, expect, it, vi } from "vitest";

const s = vi.hoisted(() => ({
  signedIn: "user_mom" as string | null,
  viewingAs: null as string | null,
  accounts: {} as Record<string, { id: string; clerkId: string; role: string; email: string }>,
  links: [] as { parent: string; student: string }[],
  /** customer id -> the account that paid (its Clerk id) */
  customers: {} as Record<string, string>,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: s.signedIn }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (real: string) => ({
    clerkId: s.viewingAs ?? real,
    isImpersonating: !!s.viewingAs,
  }),
}));
vi.mock("@/lib/billing-portal/stripe", () => ({
  isPayer: async (customer: string, viewer: { clerkId: string }) =>
    s.customers[customer] === viewer.clerkId,
}));
vi.mock("./billing-stripe", () => ({
  isDev: (id: string) => id.startsWith("sub_dev") || id.startsWith("cus_dev"),
}));
vi.mock("./own-student", () => ({
  PREVIEW: "You're previewing this student, so changes are off.",
  find: async (clerkId: string) => {
    const a = s.accounts[clerkId];
    return a
      ? { id: a.id, clerkId, role: a.role, email: a.email, firstName: null, lastName: null }
      : null;
  },
  portalDb: () => ({
    from: () => {
      const f: Record<string, string> = {};
      const q = {
        select: () => q,
        eq: (k: string, v: string) => ((f[k] = v), q),
        maybeSingle: async () => {
          const link = s.links.find(
            (l) =>
              s.accounts[l.parent]?.id === f.parent_user_id &&
              s.accounts[l.student]?.id === f.student_user_id
          );
          return {
            data: link ? { student: { clerk_id: link.student, role: "student" } } : null,
            error: null,
          };
        },
      };
      return q;
    },
  }),
}));

const { billingFor, pays } = await import("./billing-payer");

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const plan = (user: string, customer: string) =>
  ({
    user_id: user,
    stripe_customer_id: customer,
    stripe_subscription_id: `sub_${user}`,
  }) as never;

beforeEach(() => {
  s.signedIn = "user_mom";
  s.viewingAs = null;
  s.accounts = {
    user_mom: { id: id(1), clerkId: "user_mom", role: "parent", email: "mom@x.invalid" },
    user_dad: { id: id(2), clerkId: "user_dad", role: "parent", email: "dad@x.invalid" },
    user_ava: { id: id(3), clerkId: "user_ava", role: "student", email: "ava@x.invalid" },
    user_ben: { id: id(4), clerkId: "user_ben", role: "student", email: "ben@x.invalid" },
    user_cal: { id: id(5), clerkId: "user_cal", role: "student", email: "cal@x.invalid" },
  };
  s.links = [
    { parent: "user_mom", student: "user_ava" },
    { parent: "user_mom", student: "user_ben" },
    { parent: "user_dad", student: "user_ava" },
    { parent: "user_mom", student: "user_cal" },
  ];
  // mom pays for Ava; Ben's plan is Ben's own; Cal pays for himself too
  s.customers = { cus_mom: "user_mom", cus_ben: "user_ben", cus_cal: "user_cal" };
});

async function payer(child: string | undefined, row: never, change = false) {
  const who = await billingFor(child, change);
  if (!who.ok) return who.error;
  return pays(row, who.viewer);
}

describe("is the signed-in account the payer of this plan", () => {
  it("the parent who pays, for that child only (two children)", async () => {
    expect(await payer(id(3), plan("user_ava", "cus_mom"), true)).toBe(true);
    expect(await payer(id(4), plan("user_ben", "cus_ben"), true)).toBe(false);
  });

  it("two parents, only one pays: the other reads but never changes", async () => {
    s.signedIn = "user_dad";
    expect(await payer(id(3), plan("user_ava", "cus_mom"))).toBe(false);
  });

  it("the student whose parent pays is not the payer", async () => {
    s.signedIn = "user_ava";
    expect(await payer(undefined, plan("user_ava", "cus_mom"), true)).toBe(false);
  });

  it("a student who pays for themself, with a linked parent: the student pays, the parent does not", async () => {
    s.signedIn = "user_cal";
    expect(await payer(undefined, plan("user_cal", "cus_cal"), true)).toBe(true);
    s.signedIn = "user_mom";
    expect(await payer(id(5), plan("user_cal", "cus_cal"), true)).toBe(false);
  });

  it("a child not linked to this parent, or a student naming a child, is refused", async () => {
    s.signedIn = "user_dad";
    expect(await payer(id(4), plan("user_ben", "cus_ben"))).toBe(
      "That student isn't connected to you."
    );
    s.signedIn = "user_ava";
    expect(await payer(id(4), plan("user_ben", "cus_ben"))).toBe(
      "That student isn't connected to you."
    );
  });

  it("an admin viewing as the parent reads what the parent reads, and changes nothing", async () => {
    s.signedIn = "user_admin";
    s.viewingAs = "user_mom";
    expect(await payer(id(3), plan("user_ava", "cus_mom"))).toBe(true);
    expect(await payer(id(3), plan("user_ava", "cus_mom"), true)).toBe(
      "You're previewing this student, so changes are off."
    );
  });

  it("a development seed's plan is the student's own, never a parent's", async () => {
    s.signedIn = "user_ava";
    expect(await payer(undefined, plan("user_ava", "cus_dev_1"))).toBe(true);
    s.signedIn = "user_mom";
    expect(await payer(id(3), plan("user_ava", "cus_dev_1"))).toBe(false);
  });
});
