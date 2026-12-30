import { describe, expect, it } from "vitest";
import { whyNone, zoomGap } from "./no-transcript";
import { turn } from "./zoom-turn";

const on = (recording: object, type = 2) => ({
  zoom_connected_at: "2026-12-01",
  zoom_check: { user: { type }, settings: { recording } },
});
const GOOD = { cloud_recording: true, recording_audio_transcript: true, auto_recording: "cloud" };

describe("why a session has no transcript", () => {
  it("names the first thing in the way of the tutor's Zoom", () => {
    expect(zoomGap(null, false)).toBe("off");
    expect(zoomGap(null, true)).toBe("connect");
    expect(zoomGap({ zoom_connected_at: null, zoom_lost_at: "2026-12-02" }, true)).toBe("lost");
    expect(zoomGap(on({ ...GOOD, recording_audio_transcript: false }), true)).toBe("transcript");
    expect(zoomGap(on(GOOD, 1), true)).toBe("plan");
    expect(zoomGap(on(GOOD), true)).toBeNull();
  });
  it("never says a setting is off when Zoom has not answered", () => {
    expect(zoomGap({ zoom_connected_at: "2026-12-01", zoom_check: null }, true)).toBeNull();
  });
  it("waits a few hours before saying there is none", () => {
    const end = "2026-12-15T17:00:00Z";
    expect(whyNone(null, end, Date.parse("2026-12-15T18:00:00Z"))).toBe("soon");
    expect(whyNone(null, end, Date.parse("2026-12-16T01:00:00Z"))).toBe("none");
    expect(whyNone("cloud", end, Date.parse("2026-12-15T18:00:00Z"))).toBe("cloud");
  });
});

describe("whose turn it is when more sessions wait than one hour can ask for", () => {
  it("comes round to every one of them", () => {
    const all = Array.from({ length: 63 }, (_, i) => i);
    const seen = new Set<number>();
    for (let h = 0; h < 3; h++) turn(all, 25, h * 3_600_000).forEach((x) => seen.add(x));
    expect(seen.size).toBe(63);
    expect(turn([1, 2], 25, 0)).toEqual([1, 2]);
  });
});
