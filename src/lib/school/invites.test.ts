// An invite that is open already is sent again with the role that was asked for last, when that is an admin's.
import { beforeEach, expect, it, vi } from "vitest";
import { fakeSupabase, type FakeOp } from "@/test/fake-supabase";

vi.mock("server-only", () => ({}));
const t = vi.hoisted(() => ({ ops: [] as FakeOp[], had: "teacher" }));
vi.mock("./db", () => ({
  untypedAdmin: () => {
    const { client } = fakeSupabase((op) => {
      t.ops.push(op);
      if (op.action === "insert") return { error: { message: "one is open", code: "23505" } };
      const { role } = op.payload as { role?: string };
      return { data: [{ role: role ?? t.had }] };
    });
    return client;
  },
}));
import { saveInvite } from "./invites";

const ask = (role: "admin" | "teacher") =>
  saveInvite({ schoolId: "s1", email: "dana@school.test", role, byUserId: "u1" });
beforeEach(() => {
  t.ops = [];
  t.had = "teacher";
});

it("makes an open teacher's invite an admin's", async () => {
  expect(await ask("admin")).toEqual({ role: "admin", again: true });
  expect(t.ops.at(-1)?.payload).toMatchObject({ role: "admin" });
});

it("never makes an open admin's invite a teacher's", async () => {
  t.had = "admin";
  expect(await ask("teacher")).toEqual({ role: "admin", again: true });
  expect(t.ops.at(-1)?.payload).not.toHaveProperty("role");
});
