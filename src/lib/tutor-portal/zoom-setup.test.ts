import { describe, expect, it } from "vitest";
import { allReady, setupLines } from "./zoom-setup";

const states = (l: ReturnType<typeof setupLines>) => l.map((x) => x.state);

describe("setupLines", () => {
  it("follows the guide's order", () => {
    expect(setupLines({ ready: false, connected: false, facts: null }).map((l) => l.key)).toEqual([
      "plan",
      "cloud",
      "transcript",
      "auto",
      "connected",
      "test",
    ]);
  });

  it("knows nothing, and offers no Connect, while Karman's Zoom app isn't registered", () => {
    const l = setupLines({ ready: false, connected: false, facts: null });
    expect(states(l)).toEqual(Array(6).fill("unknown"));
    expect(l[4].fix).toBeNull();
  });

  it("offers Connect once the app is registered", () => {
    const l = setupLines({ ready: true, connected: false, facts: { user: { type: 2 } } });
    expect(l[4]).toMatchObject({ state: "off", fix: { label: "Connect Zoom" } });
    // facts are ignored until connected
    expect(l[0].state).toBe("unknown");
  });

  it("reads the plan, the three recording settings and the test once connected", () => {
    const l = setupLines({
      ready: true,
      connected: true,
      facts: {
        user: { type: 1 },
        settings: {
          recording: {
            cloud_recording: true,
            recording_audio_transcript: false,
            auto_recording: "local",
          },
        },
        recentTranscript: false,
      },
    });
    expect(states(l)).toEqual(["off", "ready", "off", "off", "ready", "off"]);
    expect(allReady(l)).toBe(false);
  });

  it("is all set with a paid plan, every setting on and a test transcript", () => {
    const l = setupLines({
      ready: true,
      connected: true,
      facts: {
        user: { type: 2 },
        settings: {
          recording: {
            cloud_recording: true,
            recording_audio_transcript: true,
            auto_recording: "cloud",
          },
        },
        recentTranscript: true,
      },
    });
    expect(allReady(l)).toBe(true);
  });
});
