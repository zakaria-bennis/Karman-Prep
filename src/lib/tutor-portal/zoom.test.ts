// B5: a Zoom recording belongs only to the session whose own time it started in.
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: vi.fn() }));
vi.mock("./links", () => ({ accessFor: vi.fn(), linkReady: () => false }));

import { inWindow, recordingFor } from "./zoom";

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
    expect(recordingFor([at4, at5], five)?.uuid).toBe("m5");
    expect(recordingFor([at4], five)).toBeNull();
    expect(recordingFor([at4, at5], four)?.uuid).toBe("m4");
  });
});
