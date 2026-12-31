// The Join button of a workshop: who is let in, and that only a student's own press is noted.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({
  db: null as unknown as { client: unknown },
  can: true,
  viewing: false,
}));
vi.mock("@/lib/student/context", () => ({
  loadStudentContext: async () => ({ userId: "u1", plan: "cohort", isImpersonating: t.viewing }),
}));
vi.mock("@/lib/student/plan-gate", () => ({ canUse: () => t.can }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => t.db.client }));

import { GET } from "./route";

const EVENT = "00000000-0000-4000-8000-00000000e001";
const ZOOM = "https://zoom.example/w";
const inMinutes = (n: number) => new Date(Date.now() + n * 60_000).toISOString();
let rsvps: Record<string, unknown>[];

function set(event = {}, spot = true) {
  rsvps = spot ? [{ event_id: EVENT, user_id: "u1", joined_at: null }] : [];
  t.db = memorySupabase({
    live_events: [
      {
        id: EVENT,
        kind: "workshop",
        starts_at: inMinutes(-5),
        ends_at: inMinutes(55),
        cancelled_at: null,
        join_url: ZOOM,
        ...event,
      },
    ],
    live_event_rsvps: rsvps,
  });
}
const press = async (id = EVENT) =>
  (
    await GET(new Request(`https://karmanprep.com/api/workshops/${id}/join`), {
      params: Promise.resolve({ id }),
    })
  ).headers.get("location");

beforeEach(() => {
  t.can = true;
  t.viewing = false;
  set();
});

describe("joining a workshop", () => {
  it("opens the meeting and notes the first press, once", async () => {
    expect(await press()).toBe(ZOOM);
    const first = rsvps[0].joined_at;
    expect(first).toBeTruthy();
    expect(await press()).toBe(ZOOM);
    expect(rsvps[0].joined_at).toBe(first);
  });

  it("notes nothing for an admin looking through their eyes", async () => {
    t.viewing = true;
    expect(await press()).toBe(ZOOM);
    expect(rsvps[0].joined_at).toBeNull();
  });

  it.each([
    ["without a saved spot", () => set({}, false)],
    ["when it was called off", () => set({ cancelled_at: inMinutes(-60) })],
    ["before it opens", () => set({ starts_at: inMinutes(45), ends_at: inMinutes(105) })],
    ["after it ended", () => set({ starts_at: inMinutes(-70), ends_at: inMinutes(-10) })],
    ["with a link that is not secure", () => set({ join_url: "http://zoom.example/w" })],
    ["on a plan without workshops", () => void (t.can = false)],
  ])("goes back to the portal %s, and notes nothing", async (_, make) => {
    make();
    expect(await press()).toContain("/dashboard/student");
    expect(rsvps.every((r) => r.joined_at === null)).toBe(true);
  });

  it("goes back for an address that names no workshop", async () => {
    expect(await press("nothing")).toContain("/dashboard/student");
  });
});
