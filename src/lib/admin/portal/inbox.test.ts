import { describe, expect, it } from "vitest";
import { inboxOf, waitingCount, type InboxFamily, type InboxTriage } from "./inbox";

const family = (over: Partial<InboxFamily> = {}): InboxFamily => ({
  parentUserId: "p1",
  studentUserId: "s1",
  parentName: "Pat Example",
  studentName: "Sam Example",
  open: 1,
  lastAt: "2026-12-01T10:00:00Z",
  lastFrom: "parent",
  lastBody: "Can we move Thursday?",
  ...over,
});
const read = (over: Partial<InboxTriage> = {}): InboxTriage => ({
  parent_user_id: "p1",
  student_user_id: "s1",
  state: "fyi",
  summary: "A scheduling note",
  asking: null,
  updated_at: "2026-12-01T10:00:05Z",
  ...over,
});

describe("a parent's message to the tutor about a payment", () => {
  const note = {
    parentUserId: "p1",
    studentUserId: "s1",
    parentName: "Pat Example",
    studentName: "Sam Example",
    tutor: "Elena",
    body: "I was charged twice",
    at: "2026-12-03T10:00:00Z",
  };
  it("waits on him with no chat with support yet, and beside a handled one, once each", () => {
    for (const families of [[], [family({ open: 0 })]]) {
      const rows = inboxOf(families, [], [note]);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        state: "needs_you",
        detail: "To Elena: I was charged twice",
        note,
      });
    }
  });
  it("a newer message to support itself is said first", () => {
    const [row] = inboxOf([family({ lastAt: "2026-12-04T10:00:00Z" })], [], [note]);
    expect(row).toMatchObject({ state: "needs_you", detail: "Can we move Thursday?" });
  });
});

describe("inboxOf", () => {
  it("lists a parent's message the assistant never read, as waiting on him", () => {
    const rows = inboxOf([family()], []);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ state: "needs_you", detail: "Can we move Thursday?" });
    expect(waitingCount(rows)).toBe(1);
  });

  it("uses the assistant's reading when it is newer than the last message", () => {
    const [row] = inboxOf([family()], [read()]);
    expect(row).toMatchObject({ state: "for_you_to_know", detail: "A scheduling note" });
  });

  it("counts a message written after the assistant's last reading as waiting", () => {
    const [row] = inboxOf([family({ lastAt: "2026-12-02T09:00:00Z" })], [read()]);
    expect(row.state).toBe("needs_you");
  });

  it("reads every state the assistant can save", () => {
    const at = (state: string) => inboxOf([family({ open: 0 })], [read({ state })])[0].state;
    expect(at("needs_you")).toBe("needs_you");
    expect(at("handled")).toBe("handled");
    expect(at("something new")).toBe("needs_you");
  });

  it("leaves out a conversation only the team has written in", () => {
    expect(inboxOf([family({ open: 0, lastFrom: "staff" })], [])).toEqual([]);
  });

  it("shows an answered conversation as handled, after the waiting ones", () => {
    const rows = inboxOf(
      [
        family({ parentUserId: "p2", open: 0, lastFrom: "parent" }),
        family({ lastAt: "2026-11-30T10:00:00Z" }),
      ],
      []
    );
    expect(rows.map((r) => r.state)).toEqual(["needs_you", "handled"]);
  });
});
