import { expect, it } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { readNotes, updateNotes } from "./rows";

/** More notes than one read hands over, and more ids than one address holds. */
const id = (i: number) => String(i).padStart(5, "0");
function studio(notes: number) {
  const { client } = memorySupabase({
    page_review_notes: Array.from({ length: notes }, (_, i) => ({
      id: id(i),
      created_at: `2027-01-01T00:00:00.${id(i)}Z`,
      author_id: null,
      page_path: "/",
      persona: "",
      status: "sent",
    })),
    page_review_messages: Array.from({ length: notes }, (_, i) => ({
      id: id(i),
      note_id: id(i),
      author: "claude",
      body: "Done",
      created_at: "2027-01-02T00:00:00Z",
    })),
  });
  let most = 0;
  const real = client as unknown as {
    from: (t: string) => { in: (c: string, v: unknown[]) => unknown };
  };
  const from = (t: string) => {
    const q = real.from(t);
    const was = q.in;
    q.in = (c, v) => ((most = Math.max(most, v.length)), was(c, v));
    return q;
  };
  return { db: { from } as unknown as Parameters<typeof readNotes>[0], most: () => most };
}

it("reads every note, the oldest first, each with its messages", async () => {
  const s = studio(1300);
  const notes = await readNotes(s.db);
  expect(notes.map((n) => n.id)).toEqual(Array.from({ length: 1300 }, (_, i) => id(i)));
  expect(notes.every((n) => n.messages.length === 1)).toBe(true);
  expect(s.most()).toBeLessThanOrEqual(200);
});

it("changes hundreds of notes at once", async () => {
  const s = studio(450);
  const ids = Array.from({ length: 450 }, (_, i) => id(i));
  expect(await updateNotes(s.db, ids, { status: "working" })).toHaveLength(450);
  expect(s.most()).toBeLessThanOrEqual(200);
});
