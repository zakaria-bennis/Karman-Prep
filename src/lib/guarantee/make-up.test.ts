import { describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import type { UntypedAdmin } from "@/lib/school/db";
import { classesMissed, madeUp, stillMissed } from "./make-up";

const at = (day: number) => new Date(Date.UTC(2027, 2, day, 23)).toISOString();

describe("a class made up at a workshop", () => {
  it("makes up one class, missed before the workshop", () => {
    expect([...madeUp([at(1)], [at(4)])]).toEqual([at(1)]);
    expect(madeUp([at(4)], [at(1)]).size).toBe(0);
    expect(madeUp([at(1)], []).size).toBe(0);
  });

  it("is one class and no more, however many workshops they joined", () => {
    expect(stillMissed([at(1), at(3), at(8)], [at(4), at(11), at(18)])).toBe(2);
  });
});

describe("classesMissed", () => {
  const marks = [
    { session_id: "c1", student_user_id: "a", present: false },
    { session_id: "c2", student_user_id: "a", present: false },
    { session_id: "c1", student_user_id: "b", present: false },
    { session_id: "c2", student_user_id: "b", present: true },
  ];
  const startOf = new Map([
    ["c1", at(1)],
    ["c2", at(3)],
  ]);
  const event = { kind: "workshop", starts_at: at(4), cancelled_at: null };
  const count = async (rsvps: Record<string, unknown>[], over = {}) => {
    const db = memorySupabase({
      live_events: [{ id: "w", ...event, ...over }],
      live_event_rsvps: rsvps,
    }).client as unknown as UntypedAdmin;
    return Object.fromEntries(await classesMissed(db, marks, startOf));
  };

  it("counts a workshop only once Join was pressed", async () => {
    expect(await count([{ event_id: "w", user_id: "a", joined_at: null }])).toEqual({ a: 2, b: 1 });
    expect(await count([{ event_id: "w", user_id: "a", joined_at: at(4) }])).toEqual({
      a: 1,
      b: 1,
    });
  });

  it("does not count a workshop that was called off", async () => {
    const joined = [{ event_id: "w", user_id: "a", joined_at: at(4) }];
    expect(await count(joined, { cancelled_at: at(2) })).toEqual({ a: 2, b: 1 });
  });

  it("still answers when the workshops cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = memorySupabase({}, { fails: () => true }).client as unknown as UntypedAdmin;
    expect(Object.fromEntries(await classesMissed(db, marks, startOf))).toEqual({ a: 2, b: 1 });
  });
});
