// A page that only fills in a visitor's name makes no record: nobody has asked yet whether they are the student.
import { expect, it, vi } from "vitest";

const made = vi.hoisted(() => vi.fn(async () => "u1"));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: made }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "new" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (clerkId: string) => ({ clerkId, isImpersonating: false }),
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }),
  }),
}));
vi.mock("@clerk/nextjs/server", () => ({
  currentUser: async () => ({
    id: "new",
    firstName: "Ana",
    lastName: "Silva",
    primaryEmailAddressId: "e",
    emailAddresses: [{ id: "e", emailAddress: "ana@example.com" }],
  }),
}));
import { reserveBuyer, reserveProfile } from "./buyer";

it("fills in a new account's name without making its record", async () => {
  expect(await reserveProfile({ record: false })).toMatchObject({
    email: "ana@example.com",
    firstName: "Ana",
    who: null,
  });
  expect(made).not.toHaveBeenCalled();
});

it("makes the record once they reserve", async () => {
  await reserveBuyer();
  expect(made).toHaveBeenCalledWith("new");
});
