// Who may push a class session: an admin, and nobody else. It writes sessions and sends email. Invented people.
import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  userId: null as string | null,
  account: { data: null, error: null } as { data: unknown; error: unknown },
  asked: [] as string[],
  sent: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: t.userId }) }));
vi.mock("next/headers", () => ({
  // an admin's "view as" cookie gives nobody a right
  cookies: async () => ({ get: () => ({ value: "admin" }) }),
}));
vi.mock("@/lib/integrations/resend/booking-emails", () => ({ sendBookingConfirmation: t.sent }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      t.asked.push(table);
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => (table === "users" ? t.account : { data: null, error: null }),
      };
      return query;
    },
  }),
}));

import { POST } from "./route";

const push = () =>
  POST(
    new NextRequest("https://k.test/api/sessions/push", {
      method: "POST",
      body: JSON.stringify({
        cohortId: "00000000-0000-4000-8000-0000000000c1",
        sessionStart: "2027-01-05T23:00:00Z",
        sessionEnd: "2027-01-06T00:00:00Z",
        zoomJoinUrl: "https://zoom.us/j/123456789",
      }),
    })
  );

beforeEach(() => {
  t.userId = "someone";
  t.account = { data: null, error: null };
  t.asked = [];
  t.sent.mockClear();
});

it("is closed to someone who is not signed in", async () => {
  t.userId = null;
  expect((await push()).status).toBe(401);
  expect(t.asked).toEqual([]);
});

it.each(["student", "parent", "tutor", "affiliate_tutor", "teacher", "", null])(
  "is closed to a person whose role is %s",
  async (role) => {
    t.account.data = { role, email: "someone@example.invalid" };
    expect((await push()).status).toBe(403);
    // only who they are was read
    expect(new Set(t.asked)).toEqual(new Set(["users"]));
    expect(t.sent).not.toHaveBeenCalled();
  }
);

it("is closed to a person with no account here, and when who they are cannot be read", async () => {
  expect((await push()).status).toBe(403);
  t.account = { data: null, error: { message: "down" } };
  await expect(push()).rejects.toBeTruthy();
  expect(new Set(t.asked)).toEqual(new Set(["users"]));
});

it("goes on for an admin", async () => {
  t.account.data = { role: "admin", email: "boss@example.invalid" };
  expect((await push()).status).toBe(404);
  expect(t.asked).toContain("cohorts");
});
