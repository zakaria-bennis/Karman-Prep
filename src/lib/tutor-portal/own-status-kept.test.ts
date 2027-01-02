// A tutor's words are never lost: no page writes over words it has not seen, a read that failed never passes for "not
// sent", and one only copied can be opened again.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));

import {
  keepOwnDraft,
  keptStatuses,
  markOwnStatusSent,
  ownStatusEmailed,
  reopenOwnStatus,
} from "./own-status-kept";

const who = { tutorUserId: "priya", studentUserId: "leo" };
const words = (text: string | null) => ({ text, homework: null });
let row: Record<string, unknown>;
let notes: Record<string, unknown>[];
const db = (fails?: () => boolean) => {
  const mem = memorySupabase({ tutor_own_sessions: [row], parent_session_notes: notes }, { fails });
  m.client = mem.client;
  return mem;
};
beforeEach(() => {
  row = {
    id: "s1",
    tutor_user_id: "priya",
    student_user_id: "leo",
    canceled_at: null,
    status_draft: null,
    status_sent_at: null,
    status_sent_text: null,
    status_sent_how: null,
  };
  notes = [];
  db();
});
const text = () => (row.status_draft as { text: string } | null)?.text ?? null;

it("keeps the newer words when an older page saves", async () => {
  const [a, b] = ["page-a", "page-b"];
  expect(await keepOwnDraft(who, "s1", words("A1"), { by: a, n: 1 }, null)).toBe("kept");
  // b opened on A1, and changes it; then a, opened before, types on
  expect(await keepOwnDraft(who, "s1", words("B1"), { by: b, n: 1 }, { by: a, n: 1 })).toBe("kept");
  const refused = await keepOwnDraft(who, "s1", words("A2"), { by: a, n: 2 }, null);
  expect(refused).toMatchObject({ newer: { text: "B1", by: b, n: 1 } });
  expect(text()).toBe("B1");
  // taking everything back is a change too
  expect(await keepOwnDraft(who, "s1", words(null), { by: a, n: 3 }, null)).toHaveProperty("newer");
  expect(text()).toBe("B1");
  // shown the newer ones, the tutor kept their own
  expect(await keepOwnDraft(who, "s1", words("A3"), { by: a, n: 4 }, { by: b, n: 1 })).toBe("kept");
  expect(text()).toBe("A3");
});

it("knows a page's own saves, and a save made since the page it opened on", async () => {
  await keepOwnDraft(who, "s1", words("A1"), { by: "a", n: 1 }, null);
  expect(await keepOwnDraft(who, "s1", words("A2"), { by: "a", n: 2 }, null)).toBe("kept");
  // b opened on A1; a has saved A2 since
  expect(
    await keepOwnDraft(who, "s1", words("B1"), { by: "b", n: 1 }, { by: "a", n: 1 })
  ).toHaveProperty("newer");
  expect(text()).toBe("A2");
});

it("says a status has gone rather than writing over it", async () => {
  await markOwnStatusSent("priya", "s1", "Went.", "karman");
  expect(await keepOwnDraft(who, "s1", words("Late."), { by: "a", n: 1 }, null)).toEqual({
    sent: { at: expect.any(String), text: "Went.", how: "karman" },
  });
  expect(row.status_sent_text).toBe("Went.");
});

it("throws when it can't be read: a sent one never opens as one to send", async () => {
  row.status_sent_at = "2027-01-04T18:00:00Z";
  db(() => true);
  await expect(keptStatuses("priya", ["s1"])).rejects.toThrow();
});

it("still knows what went before its columns are in the database", async () => {
  const rows = { data: [{ id: "s1", status_sent_at: "2027-01-04T18:00:00Z" }], error: null };
  const none = { data: null, error: { code: "42703", message: "no column" } };
  m.client = {
    from: () => ({
      select: (c: string) => ({
        eq: () => ({ in: async () => (c.includes("status_draft") ? none : rows) }),
      }),
    }),
  };
  expect((await keptStatuses("priya", ["s1"])).get("s1")).toEqual({
    draft: null,
    went: { at: "2027-01-04T18:00:00Z", text: null, how: null },
  });
});

it("opens one again that was copied and never sent, and takes back that the parents were told", async () => {
  await markOwnStatusSent("priya", "s1", "Copied words.", "copy");
  notes = [
    { id: "n1", tutor_user_id: "priya", student_user_id: "leo", body: "Older.", created_at: "1" },
    {
      id: "n2",
      tutor_user_id: "priya",
      student_user_id: "leo",
      body: "Copied words.",
      created_at: "2",
    },
  ];
  const mem = db();
  expect(await reopenOwnStatus(who, "s1", { by: "a", n: 1 })).toBe(true);
  expect(row).toMatchObject({ status_sent_at: null, status_sent_how: null });
  // it sets no homework the email doesn't name
  expect(row.status_draft).toEqual({ text: "Copied words.", homework: [], by: "a", n: 1 });
  expect(mem.tables.parent_session_notes.map((n) => n.id)).toEqual(["n1"]);
});

it("never opens again one that Karman emailed", async () => {
  await markOwnStatusSent("priya", "s1", "Went.", "karman");
  expect(await reopenOwnStatus(who, "s1", { by: "a", n: 1 })).toBe(false);
  expect(row.status_sent_how).toBe("karman");
});

it("never lets an earlier save of a page replace a later one, taken back or not", async () => {
  await keepOwnDraft(who, "s1", words("Tenth."), { by: "a", n: 10 }, null);
  expect(await keepOwnDraft(who, "s1", words("Ninth."), { by: "a", n: 9 }, null)).toBe("kept");
  expect(text()).toBe("Tenth.");
  await keepOwnDraft(who, "s1", words(null), { by: "a", n: 12 }, null);
  expect(await keepOwnDraft(who, "s1", words("Eleventh."), { by: "a", n: 11 }, null)).toBe("kept");
  expect(text()).toBe(null);
  expect((await keptStatuses("priya", ["s1"])).get("s1")!.draft).toBe(null);
  // nothing is there to choose from: another page simply writes
  expect(await keepOwnDraft(who, "s1", words("B."), { by: "b", n: 1 }, null)).toBe("kept");
});

it("counts one that went, with no word of how, as emailed, and says when nothing was marked", async () => {
  row.status_sent_at = "2027-01-04T18:00:00Z";
  expect(await ownStatusEmailed(who, "s1")).toBe(true);
  // copied from an old page: what the parents have stays
  expect(await markOwnStatusSent("priya", "s1", "Copied.", "copy")).toBe(false);
  expect(row.status_sent_text).toBe(null);
  expect(await reopenOwnStatus(who, "s1", { by: "a", n: 1 })).toBe(false);
});

it("doesn't say a later save was kept when its session was canceled on another page", async () => {
  await keepOwnDraft(who, "s1", words("One."), { by: "a", n: 1 }, null);
  row.canceled_at = "2027-01-04T18:00:00Z";
  expect(await keepOwnDraft(who, "s1", words("Two."), { by: "a", n: 2 }, null)).toBe("failed");
});

it("marks one that went with words not known, keeps the tutor's own, and takes the words once they are", async () => {
  await keepOwnDraft(who, "s1", words("Mine."), { by: "a", n: 1 }, null);
  expect(await markOwnStatusSent("priya", "s1", null, "karman")).toBe(true);
  expect(await ownStatusEmailed(who, "s1")).toBe(true);
  expect(text()).toBe("Mine.");
  expect(await markOwnStatusSent("priya", "s1", "Went.", "karman")).toBe(true);
  expect(await markOwnStatusSent("priya", "s1", null, "karman")).toBe(false);
  expect(row.status_sent_text).toBe("Went.");
});

it("counts a copied one as not emailed, and then as sent from here", async () => {
  expect(await markOwnStatusSent("priya", "s1", "One.", "copy")).toBe(true);
  expect(await ownStatusEmailed(who, "s1")).toBe(false);
  row.status_sent_at = "2027-01-04T18:00:00Z";
  expect(await markOwnStatusSent("priya", "s1", "Two.", "karman")).toBe(true);
  expect(row).toMatchObject({ status_sent_text: "Two." });
  // the parents have it from now, not from when it was copied
  expect(row.status_sent_at).not.toBe("2027-01-04T18:00:00Z");
  expect(await ownStatusEmailed(who, "s1")).toBe(true);
});

it("doesn't take one student's session for another's", async () => {
  await expect(ownStatusEmailed({ ...who, studentUserId: "mia" }, "s1")).rejects.toThrow();
  await expect(ownStatusEmailed({ ...who, tutorUserId: "omar" }, "s1")).rejects.toThrow();
});

it("keeps a time put in alone, and another page does not write over it", async () => {
  const at = { start: "2027-01-04T18:00:00.000Z", minutes: 90 };
  await keepOwnDraft(who, "s1", { ...words(null), homework: null, at }, { by: "a", n: 1 }, null);
  expect((await keptStatuses("priya", ["s1"])).get("s1")?.draft).toMatchObject({ at });
  expect(await keepOwnDraft(who, "s1", words("B1"), { by: "b", n: 1 }, null)).toMatchObject({
    newer: { at },
  });
});
