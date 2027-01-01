// An outside tutor never reaches the parents of their students, also now that those students can invite one (founder,
// 2026-12-31): a parent's chat with a tutor is for Karman's own tutors.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  caller: { kind: "affiliate", userId: "tutor", readOnly: false },
  tutorOpens: vi.fn(async () => ({ lines: [], waiting: null })),
  tutorSettles: vi.fn(async () => true),
  tutorWrites: vi.fn(async () => "sent"),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/tutor-parent/server", () => m);
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: async () => m.caller,
  tutorWriter: async () => m.caller,
}));

import { actionParentChat, actionSettleParent, actionWriteParent } from "./parent-actions";

const chat = {
  parentId: "da000000-0000-4000-8000-0000000000a1",
  studentId: "da000000-0000-4000-8000-0000000000a2",
};
const all = () =>
  Promise.all([
    actionParentChat(chat),
    actionWriteParent({ ...chat, body: "Hello" }),
    actionSettleParent(chat),
  ]);
beforeEach(() => vi.clearAllMocks());

it("refuses an outside tutor each of them, and asks the database nothing", async () => {
  m.caller.kind = "affiliate";
  expect((await all()).map((r) => r.ok)).toEqual([false, false, false]);
  for (const reached of [m.tutorOpens, m.tutorWrites, m.tutorSettles])
    expect(reached).not.toHaveBeenCalled();
});

it("opens them to a Karman tutor", async () => {
  m.caller.kind = "staff";
  expect((await all()).map((r) => r.ok)).toEqual([true, true, true]);
});
