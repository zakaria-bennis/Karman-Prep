import type { Mail } from "@/lib/mail/mail";
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  user: null as null | { email: string; first_name: string | null },
  run: null as null | { id: string },
  payer: vi.fn(async () => {}),
  claim: vi.fn(async () => true),
  release: vi.fn(async () => {}),
  send: vi.fn(async (_to: string, _mail: Mail) => true),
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
vi.mock("./alerts", () => ({ claimOnce: m.claim, releaseClaim: m.release }));
vi.mock("@/lib/reserve/notify", () => ({
  appUrl: () => "https://karmanprep.com",
}));
vi.mock("./pro-payer", () => ({ tellPayerStarted: m.payer }));
vi.mock("@/lib/mail/send", () => ({ sendMail: m.send }));
import { welcomeStudent } from "./welcome";

beforeEach(() => {
  vi.clearAllMocks();
  m.user = { email: "sample@example.com", first_name: "Sam" };
  m.run = null;
});

it("sends a new student to the level check, by name", async () => {
  await welcomeStudent("user_1", "sub_1");
  const [to, mail] = m.send.mock.calls[0];
  expect(to).toBe("sample@example.com");
  expect(mail.title).toBe("Sam, welcome to Pro");
  expect(mail.body).toContainEqual({
    button: "Start the level check",
    href: "https://karmanprep.com/learn/diagnostic",
  });
});

it("sends a student who has done the level check to the study plan", async () => {
  m.run = { id: "run_1" };
  await welcomeStudent("user_1", "sub_1");
  expect(m.send.mock.calls[0][1].body).toContainEqual({
    button: "Open my study plan",
    href: "https://karmanprep.com/dashboard/student",
  });
});

it("is sent once for a plan, and a refused email never throws", async () => {
  m.claim.mockResolvedValueOnce(false);
  await welcomeStudent("user_1", "sub_1");
  expect(m.send).not.toHaveBeenCalled();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.send.mockRejectedValueOnce(new Error("refused"));
  await expect(welcomeStudent("user_1", "sub_1")).resolves.toBeUndefined();
});

it("gives its claim back when it was not sent, and only then", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await welcomeStudent("user_1", "sub_1");
  expect(m.release).not.toHaveBeenCalled();
  m.send.mockRejectedValueOnce(new Error("refused"));
  await welcomeStudent("user_1", "sub_1");
  m.send.mockResolvedValueOnce(false);
  await welcomeStudent("user_1", "sub_1");
  expect(m.release.mock.calls).toEqual(Array(2).fill(["welcome:sub_1", "welcome"]));
});

it("tells the parent who pays, also when the student has no address", async () => {
  m.user = null;
  await welcomeStudent("user_1", "sub_1");
  expect(m.payer).toHaveBeenCalledExactlyOnceWith("user_1", "sub_1");
  expect(m.send).not.toHaveBeenCalled();
});
