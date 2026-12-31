// A deleted student's paying parent and tutor are told, once each, and nobody else (founder, 2026-12-30). Made-up ids.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  on: new Map<string, Date>(),
  post: vi.fn(async (_: { id: string; userId: string; about: string }) => true),
  tutor: { tutorUuid: "karman", cohortId: null } as { tutorUuid: string; cohortId: null } | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { untypedAdmin: () => memorySupabase(t.tables).client };
});
vi.mock("@/lib/mail/post", () => ({ mailsOn: async () => t.on, post: t.post }));
vi.mock("@/lib/chat/extras", () => ({ tutorOf: async () => t.tutor }));
vi.mock("@/lib/parent/billing", () => ({
  billingSource: async (_: unknown, __: string, viewer: { clerkId: string }) => ({
    payer: viewer.clerkId === "c-pays",
  }),
}));
import { tellDeleted, whoToTell } from "./deleted-told";

const person = (id: string, role: string) => ({
  id,
  clerk_id: `c-${id}`,
  email: `${id}@example.com`,
  first_name: id,
  role,
});
beforeEach(() => {
  t.post.mockClear();
  t.on = new Map([
    ["parent/account-deleted", new Date()],
    ["tutor/account-deleted", new Date()],
  ]);
  t.tables = {
    users: [
      person("kid", "student"),
      person("pays", "parent"),
      person("other", "parent"),
      person("karman", "tutor"),
      person("outside", "affiliate_tutor"),
    ],
    parent_student_links: [
      { parent_user_id: "pays", student_user_id: "kid" },
      { parent_user_id: "other", student_user_id: "kid" },
    ],
    tutor_affiliate_redemptions: [{ student_user_id: "kid", removed_at: null, affiliate_id: "g1" }],
    tutor_affiliates: [{ id: "g1", tutor_user_id: "outside" }],
  };
});
const sent = () => t.post.mock.calls.map(([p]) => `${p.id} ${p.userId} ${p.about}`);

it("tells the parent who pays and the tutors, and no other parent", async () => {
  await tellDeleted(await whoToTell("kid"), false);
  expect(sent()).toEqual([
    "parent/account-deleted pays deleted:kid",
    "tutor/account-deleted karman deleted:kid",
    "tutor/account-deleted outside deleted:kid",
  ]);
});

it("tells nobody when a parent or a tutor is deleted, nor while the emails are off", async () => {
  expect(await whoToTell("pays")).toBeNull();
  expect(await whoToTell("karman")).toBeNull();
  await tellDeleted(null, false);
  const kid = await whoToTell("kid");
  t.on = new Map();
  await tellDeleted(kid, false);
  expect(t.post).not.toHaveBeenCalled();
});

it("never stops a deletion", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  t.tables = {};
  t.post.mockRejectedValueOnce(new Error("down"));
  await expect(
    tellDeleted(
      { studentId: "kid", student: "Kid", payers: [person("pays", "parent") as never], tutors: [] },
      true
    )
  ).resolves.toBeUndefined();
});
