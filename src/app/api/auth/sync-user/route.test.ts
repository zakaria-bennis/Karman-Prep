import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  lookup: vi.fn(),
  upsert: vi.fn(),
  userId: "synthetic",
  first: "",
  hours: vi.fn(async (..._: unknown[]) => {}),
}));
vi.mock("@/lib/auth/ensure-user", () => ({ waitingHours: m.hours }));
vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => ({ userId: m.userId }),
  currentUser: async () => ({
    emailAddresses: [{ emailAddress: "fixture@example.invalid" }],
    firstName: m.first,
  }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: m.lookup }) }),
      upsert: m.upsert,
    }),
  }),
}));
import { POST } from "./route";
const request = (role?: string, headers: Record<string, string> = {}) =>
  new Request("https://example.invalid/api/auth/sync-user", {
    method: "POST",
    headers,
    body: JSON.stringify(role ? { role } : {}),
  });
beforeEach(() => {
  vi.clearAllMocks();
  m.userId = "synthetic";
  m.lookup.mockResolvedValue({ data: null, error: null });
  m.upsert.mockResolvedValue({ error: null });
  vi.stubGlobal("fetch", () => {
    throw new Error("Network disabled in regression test");
  });
});
it.each([null, { role: "student" }])(
  "rejects unapproved tutor selection with profile %j",
  async (profile) => {
    m.lookup.mockResolvedValue({ data: profile, error: null });
    expect((await POST(request("tutor") as never)).status).toBe(403);
    expect(m.upsert).not.toHaveBeenCalled();
  }
);
it("creates only a student and atomically ignores existing Clerk identities", async () => {
  expect((await POST(request() as never)).status).toBe(200);
  expect(m.upsert).toHaveBeenCalledWith(expect.objectContaining({ role: "student" }), {
    onConflict: "clerk_id",
    ignoreDuplicates: true,
  });
});
it.each(["tutor", "admin", "parent"])(
  "preserves approved existing %s during ordinary sync",
  async (role) => {
    m.lookup.mockResolvedValue({ data: { role, signup_ip: "fixture" }, error: null });
    expect((await POST(request(role === "tutor" ? "tutor" : undefined) as never)).status).toBe(200);
    expect(m.upsert.mock.calls[0][1]).toEqual({ onConflict: "clerk_id", ignoreDuplicates: true });
  }
);
it("fails closed on role lookup failure", async () => {
  m.lookup.mockResolvedValue({ error: new Error("Synthetic lookup failure") });
  expect((await POST(request() as never)).status).toBe(500);
  expect(m.upsert).not.toHaveBeenCalled();
});
it("rejects admin self-selection", async () => {
  expect((await POST(request("admin") as never)).status).toBe(400);
  expect(m.upsert).not.toHaveBeenCalled();
});
it("keeps the address Cloudflare saw, never one the visitor wrote", async () => {
  await POST(request(undefined, { "x-forwarded-for": "198.51.100.1" }) as never);
  expect(m.upsert.mock.calls[0][0]).toMatchObject({ signup_ip: null });
  const seen = { "x-forwarded-for": "198.51.100.1", "cf-connecting-ip": "203.0.113.7" };
  await POST(request(undefined, seen) as never);
  expect(m.upsert.mock.calls[1][0]).toMatchObject({ signup_ip: "203.0.113.7" });
});
it("says nothing of the database when a save is refused", async () => {
  m.upsert.mockResolvedValue({ error: { message: 'relation "users" said no' } });
  const res = await POST(request() as never);
  expect(res.status).toBe(500);
  expect(await res.text()).not.toContain("users");
});
it("keeps a real first name, and none in place of a swear word", async () => {
  for (const [first, first_name] of [
    ["Dick", "Dick"],
    ["Shit", null],
  ] as const) {
    m.first = first;
    await POST(request() as never);
    expect(m.upsert.mock.lastCall![0]).toMatchObject({ first_name });
  }
  m.first = "";
});
it("adds the hours waiting for an account it makes, and asks nothing for one that was there", async () => {
  m.lookup.mockResolvedValueOnce({ data: null, error: null });
  m.lookup.mockResolvedValueOnce({ data: { id: "u1", role: "student" }, error: null });
  expect((await POST(request() as never)).status).toBe(200);
  expect(m.hours).toHaveBeenCalledExactlyOnceWith(
    { id: "u1", clerk_id: "synthetic" },
    expect.anything()
  );
  m.lookup.mockResolvedValue({ data: { id: "u1", role: "student" }, error: null });
  expect((await POST(request() as never)).status).toBe(200);
  expect(m.hours).toHaveBeenCalledOnce();
});
