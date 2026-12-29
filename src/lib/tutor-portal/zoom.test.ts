// B5: a Zoom recording belongs only to the session whose own time it started in.
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: vi.fn() }));
vi.mock("./links", () => ({ accessFor: vi.fn(), linkReady: () => false }));

import { inWindow, recordingsFor } from "./zoom";

const four = { start: "2026-11-28T22:00:00Z", end: "2026-11-28T23:00:00Z" };
const five = { start: "2026-11-28T23:00:00Z", end: "2026-11-29T00:00:00Z" };

describe("a recording's session", () => {
  it("takes a recording that starts a little early or late, inside the session", () => {
    expect(inWindow("2026-11-28T21:50:00Z", four)).toBe(true);
    expect(inWindow("2026-11-28T22:20:00Z", four)).toBe(true);
  });

  it("never gives the 4:00 recording to the 5:00 student on the same personal link", () => {
    const at4 = { uuid: "m4", start_time: "2026-11-28T21:58:00Z" };
    const at5 = { uuid: "m5", start_time: "2026-11-28T23:01:00Z" };
    expect(inWindow(at4.start_time, five)).toBe(false);
    expect(recordingsFor([at4, at5], five)).toEqual([at5]);
    expect(recordingsFor([at4], five)).toEqual([]);
    expect(recordingsFor([at4, at5], four)).toEqual([at4]);
  });

  it("gives a recording begun early for the 5:00 student to nobody else, even with no 4:00 one", () => {
    const early = { uuid: "m5", start_time: "2026-11-28T22:47:00Z" };
    expect(recordingsFor([early], four)).toEqual([]);
    expect(recordingsFor([early], five)).toEqual([early]);
  });

  it("takes both parts of a meeting that was left and started again, in order", () => {
    const one = { id: 7, uuid: "a", start_time: "2026-11-28T22:00:00Z" };
    const two = { id: 7, uuid: "b", start_time: "2026-11-28T22:25:00Z" };
    const other = { id: 8, uuid: "c", start_time: "2026-11-28T22:30:00Z" };
    expect(recordingsFor([two, other, one], four)).toEqual([one, two]);
    expect(recordingsFor([two, other, one], { ...four, meetingId: "8" })).toEqual([other]);
  });

  it("still finds a 15 minute session's", () => {
    const short = { start: "2026-11-28T22:00:00Z", end: "2026-11-28T22:15:00Z" };
    expect(inWindow("2026-11-28T22:02:00Z", short)).toBe(true);
  });
});
