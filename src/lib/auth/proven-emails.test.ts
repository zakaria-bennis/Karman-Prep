// Only an address the signed-in person has verified counts as theirs.
import { expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ me: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ currentUser: async () => m.me, auth: vi.fn() }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: vi.fn() }));
import { provenEmails } from "./proven-emails";

const address = (emailAddress: string, status: string) => ({
  emailAddress,
  verification: { status },
});

it("leaves out an address nobody verified, and another account's", async () => {
  m.me = {
    id: "user_1",
    emailAddresses: [
      address("Dana@Example.com", "verified"),
      address("typed@example.com", "unverified"),
      { emailAddress: "bare@example.com", verification: null },
    ],
  };
  expect(await provenEmails("user_1")).toEqual(["dana@example.com"]);
  expect(await provenEmails("user_2")).toEqual([]);
  m.me = null;
  expect(await provenEmails("user_1")).toEqual([]);
});
