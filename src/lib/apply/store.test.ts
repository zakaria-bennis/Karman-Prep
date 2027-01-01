import { beforeEach, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const t = vi.hoisted(() => ({
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
  ops: [] as FakeOp[],
  removed: [] as string[],
  removeError: null as { message: string } | null,
  left: [] as { name: string }[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  return {
    untypedAdmin: () => ({
      ...fakeSupabase((op) => (t.ops.push(op), t.answer(op))).client,
      storage: {
        from: () => ({
          remove: async (paths: string[]) => (t.removed.push(...paths), { error: t.removeError }),
          list: async () => ({ data: t.left, error: null }),
        }),
      },
    }),
  };
});
import { listApplications, remove, removeFilesOfTutor } from "./store";

const by = (op: FakeOp, column: string) => op.filters.some((f) => f[1] === column);

beforeEach(() => {
  t.ops.length = t.removed.length = 0;
  t.removeError = null;
  t.left = [];
  t.answer = () => ({});
});

it("a tutor's application is found by their account or their exact email, never by name", async () => {
  t.answer = (op) => ({
    data: by(op, "account_user_id") ? [{ id: "a1" }] : [{ id: "a1" }, { id: "a2" }],
  });
  await removeFilesOfTutor("u1", "dana_w@example.com");
  expect(t.removed).toEqual(["a1/resume", "a1/video", "a2/resume", "a2/video"]);
  expect(t.ops.map((o) => o.filters)).toEqual([
    [["eq", "account_user_id", "u1"]],
    // the _ is that character, not any character
    [["ilike", "email", "dana\\_w@example.com"]],
  ]);
});

it("a file that did not go is said, and so is one storage left without an error", async () => {
  t.answer = () => ({ data: [{ id: "a1" }] });
  t.removeError = { message: "down" };
  await expect(removeFilesOfTutor("u1", "dana@example.com")).rejects.toThrow(/down/);
  t.removeError = null;
  t.left = [{ name: "video" }];
  await expect(removeFilesOfTutor("u1", "dana@example.com")).rejects.toThrow(/still there/);
  // and the row stays, so it can be tried again
  await expect(remove("a1")).rejects.toThrow(/still there/);
  expect(t.ops.some((o) => o.action === "delete")).toBe(false);
});

it("lists every application, past the database's own limit of a thousand", async () => {
  const all = Array.from({ length: 1300 }, (_, i) => ({ id: `a${i}` }));
  let page = 0;
  t.answer = () => ({ data: all.slice(page * 1000, ++page * 1000), count: all.length });
  expect(await listApplications()).toHaveLength(1300);
});
