import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  user: null as null | { email: string; first_name: string | null },
  run: null as null | { id: string },
  claim: vi.fn(async () => true),
  send: vi.fn(async () => ({})),
}));
vi.mock("@/lib/school/db", async () => {
  const { createAdminClient } = await import("@/lib/supabase/server");
  return { untypedAdmin: createAdminClient };
});
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {
        maybeSingle: async () => ({ data: table === "users" ? m.user : m.run }),
      };
      for (const step of ["select", "eq", "not", "limit"]) q[step] = () => q;
      return q;
    },
  }),
}));
vi.mock("./alerts", () => ({ claimOnce: m.claim }));
vi.mock("@/lib/reserve/notify", () => ({
  appUrl: () => "https://karmanprep.com",
  captured: async () => false,
}));
vi.mock("@/lib/integrations/resend/welcome-email", () => ({ sendWelcomeEmail: m.send }));
import { welcomeStudent } from "./welcome";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("RESEND_API_KEY", "made-up");
  m.user = { email: "sample@example.com", first_name: "Sam" };
  m.run = null;
});

it("sends a new student to the level check, by name", async () => {
  await welcomeStudent("user_1", "sub_1");
  expect(m.send).toHaveBeenCalledWith("sample@example.com", {
    firstName: "Sam",
    plan: "Pro",
    checked: false,
    url: "https://karmanprep.com/learn/diagnostic",
  });
});

it("sends a student who has done the level check to the study plan", async () => {
  m.run = { id: "run_1" };
  await welcomeStudent("user_1", "sub_1");
  expect(m.send).toHaveBeenCalledWith(
    "sample@example.com",
    expect.objectContaining({ checked: true, url: "https://karmanprep.com/dashboard/student" })
  );
});

it("is sent once for a plan, and a refused email never throws", async () => {
  m.claim.mockResolvedValueOnce(false);
  await welcomeStudent("user_1", "sub_1");
  expect(m.send).not.toHaveBeenCalled();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.send.mockRejectedValueOnce(new Error("refused"));
  await expect(welcomeStudent("user_1", "sub_1")).resolves.toBeUndefined();
});
