import { beforeEach, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const t = vi.hoisted(() => ({
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
  ops: [] as FakeOp[],
  status: "verified",
  down: false,
  welcome: vi.fn(async () => {}),
  ensure: vi.fn(async () => "u1"),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  return { untypedAdmin: () => fakeSupabase((op) => (t.ops.push(op), t.answer(op))).client };
});
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({
    users: {
      getUser: async () => {
        if (t.down) throw new Error("down");
        return {
          primaryEmailAddressId: "e",
          emailAddresses: [
            { id: "e", emailAddress: "dana@example.com", verification: { status: t.status } },
          ],
        };
      },
    },
  }),
}));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: t.ensure }));
vi.mock("@/lib/mail/welcome-team", () => ({ welcomeTeam: t.welcome }));
vi.mock("@/lib/reserve/notify", () => ({ later: (f: () => Promise<unknown>) => f() }));
import { openTutorAccount, openingFor } from "./open-account";

/** What the database holds; `changed` is what each update says it changed. */
const holds = (x: {
  role?: string | null;
  app?: boolean;
  plans?: number;
  used?: boolean;
  roleSet?: boolean;
}) => {
  t.answer = (op) => {
    if (op.table === "users")
      return op.action === "update"
        ? { data: x.roleSet === false ? [] : [{ id: "u1" }] }
        : { data: x.role === null ? null : { id: "u1", role: x.role ?? "student" } };
    if (op.table === "tutor_applications")
      return op.action === "update"
        ? { data: x.used ? [] : [{ id: "a1" }] }
        : { data: x.app === false ? null : { id: "a1" } };
    return { count: op.table === "subscriptions" ? (x.plans ?? 0) : 0 };
  };
};
const roleWrites = () => t.ops.filter((o) => o.table === "users" && o.action === "update");

beforeEach(() => {
  t.ops.length = 0;
  t.status = "verified";
  t.down = false;
  t.welcome.mockClear();
  t.ensure.mockClear();
});

it("opens a tutor account for the email that was accepted, and uses the application up first", async () => {
  holds({});
  expect(await openTutorAccount("c1")).toBe("tutor");
  const writes = t.ops.filter((o) => o.action === "update").map((o) => o.table);
  expect(writes).toEqual(["tutor_applications", "users"]);
  expect(t.ops.find((o) => o.action === "update")!.payload).toMatchObject({
    account_user_id: "u1",
  });
  expect(roleWrites()[0].payload).toEqual({ role: "tutor" });
  expect(t.welcome).toHaveBeenCalledWith("u1");
});

it("makes a new account's record only when the button is pressed, never by looking or with the wrong email", async () => {
  holds({ role: null });
  expect(await openingFor("c1")).toBe("ready");
  holds({ role: null, app: false });
  expect(await openTutorAccount("c1")).toBe("none");
  expect(t.ensure).not.toHaveBeenCalled();
  holds({ role: null });
  expect(await openTutorAccount("c1")).toBe("tutor");
  expect(t.ensure).toHaveBeenCalledWith("c1");
});

it("opens nothing for an email nobody proved, or with no accepted application", async () => {
  holds({});
  t.status = "unverified";
  expect(await openTutorAccount("c1")).toBe("none");
  t.status = "verified";
  holds({ app: false });
  expect(await openTutorAccount("c1")).toBe("none");
  expect(roleWrites()).toEqual([]);
});

it("asks only for one accepted in the last 30 days that opened no account yet", async () => {
  holds({});
  await openingFor("c1", new Date("2027-01-31T00:00:00Z"));
  const asked = t.ops.find((o) => o.table === "tutor_applications")!;
  expect(asked.filters).toEqual(
    expect.arrayContaining([
      ["eq", "status", "accepted"],
      ["is", "account_opened_at", null],
      ["gt", "decided_at", "2027-01-01T00:00:00.000Z"],
    ])
  );
});

it("leaves an account that is somebody's already", async () => {
  holds({ role: "parent" });
  expect(await openTutorAccount("c1")).toBe("taken");
  holds({ plans: 1 });
  expect(await openTutorAccount("c1")).toBe("taken");
  holds({ role: "tutor" });
  expect(await openTutorAccount("c1")).toBe("tutor");
  expect(roleWrites()).toEqual([]);
});

it("two presses open one, and a role that did not change gives the application back", async () => {
  holds({ used: true });
  expect(await openTutorAccount("c1")).toBe("none");
  expect(roleWrites()).toEqual([]);
  holds({ roleSet: false });
  await expect(openTutorAccount("c1")).rejects.toThrow(/did not change/);
  expect(t.ops.at(-1)).toMatchObject({
    payload: { account_opened_at: null, account_user_id: null },
  });
});

it("a sign-in that could not be read is not called the wrong email", async () => {
  holds({});
  t.down = true;
  await expect(openingFor("c1")).rejects.toThrow("down");
});
