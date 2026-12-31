// A tutor's words are never lost: no page writes over words it has not seen, a read that failed never passes for "not
// sent", and one only copied can be opened again.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));

import { keepOwnDraft, keptStatuses, markOwnStatusSent, reopenOwnStatus } from "./own-status-kept";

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
  expect(await keepOwnDraft(who, "s1", words("Late."), { by: "a", n: 1 }, null)).toBe("sent");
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
