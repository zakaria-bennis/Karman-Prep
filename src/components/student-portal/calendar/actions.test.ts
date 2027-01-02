// Saving a workshop spot asks the database to count and save in one step (live_event_save_spot), never
// counting here first (reliability A11). Mocked database; the step itself is live-event-seat.pg.test.ts.
import { beforeEach, describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  answer: "saved" as string,
  link: "https://zoom.example/w",
  calls: [] as unknown[],
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/student/context", () => ({
  loadStudentContext: async () => ({ userId: "u1", plan: "pro", isImpersonating: false }),
}));
vi.mock("@/lib/student/plan-gate", () => ({ canUse: () => true }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table !== "live_events")
        throw new Error(`the spot was written outside the step: ${table}`);
      const event = {
        id: "e1",
        ends_at: "2999-01-01T00:00:00Z",
        cancelled_at: null,
        capacity: 1,
        join_url: t.link,
      };
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({ data: event, error: null }),
      };
      return q;
    },
    rpc: async (name: string, args: unknown) => {
      t.calls.push([name, args]);
      return { data: t.answer, error: null };
    },
  }),
}));

import { actionSetEventSpot } from "./actions";

const EVENT = "00000000-0000-4000-8000-00000000e001";

beforeEach(() => {
  t.calls = [];
});

describe("saving a workshop spot", () => {
  it("is one step in the database, for this student", async () => {
    t.answer = "saved";
    expect(await actionSetEventSpot({ eventId: EVENT, save: true })).toEqual({
      ok: true,
      saved: true,
      // through the portal, which notes the press; the meeting's own link never reaches the page
      joinUrl: `/api/workshops/${EVENT}/join`,
    });
    expect(t.calls).toEqual([["live_event_save_spot", { p_event: EVENT, p_user: "u1" }]]);
  });

  it("says full or ended when the database does", async () => {
    t.answer = "full";
    expect(await actionSetEventSpot({ eventId: EVENT, save: true })).toMatchObject({
      message: "This one is full.",
    });
    t.answer = "closed";
    expect(await actionSetEventSpot({ eventId: EVENT, save: true })).toMatchObject({ ok: false });
  });

  it("answers with the link only when the spot is saved, and only a secure one", async () => {
    t.answer = "full";
    expect(await actionSetEventSpot({ eventId: EVENT, save: true })).not.toHaveProperty("joinUrl");
    t.answer = "saved";
    t.link = "http://zoom.example/w";
    expect(await actionSetEventSpot({ eventId: EVENT, save: true })).toMatchObject({
      joinUrl: null,
    });
  });
});
