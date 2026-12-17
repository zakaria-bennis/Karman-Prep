// Where Cal.com's way back lands: the tutor portal's account page (there is no /tutor/settings/booking),
// and an account that cannot be read goes there too, never a bare 500 page.
import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";
import { AccountReadError } from "@/lib/auth/account-read";

vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: "user_t1" }) }));
/** What the role read answers: a role, or an error it throws. */
const role = vi.hoisted(() => ({ answer: null as unknown }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  fetchUserRole: async () => {
    if (role.answer instanceof Error) throw role.answer;
    return role.answer;
  },
}));
vi.mock("@/lib/supabase/queries/bookings", () => ({ getUserUuidByClerkId: async () => null }));
vi.mock("@/lib/integrations/cal/oauth", () => ({}));
vi.mock("@/lib/supabase/queries/cal-oauth", () => ({ storeCalConnection: async () => undefined }));

const { GET } = await import("./route");

const back = async () => {
  const res = await GET(
    new NextRequest("https://karmanprep.com/api/cal/oauth/callback?code=c&state=s")
  );
  const to = new URL(res.headers.get("location") ?? "");
  return {
    status: res.status,
    path: to.pathname,
    page: to.searchParams.get("page"),
    error: to.searchParams.get("cal_error"),
  };
};

it("an account that cannot be read goes back to the account page", async () => {
  role.answer = new AccountReadError({ message: "fetch failed" });
  expect(await back()).toMatchObject({
    status: 307,
    path: "/tutor",
    page: "account",
    error: "account_unread",
  });
});

it("a refusal goes back to the account page, which exists", async () => {
  role.answer = "student";
  expect(await back()).toMatchObject({ path: "/tutor", page: "account", error: "forbidden" });
});
