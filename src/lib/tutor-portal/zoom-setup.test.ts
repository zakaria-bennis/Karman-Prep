import { expect, it } from "vitest";
import { zoomSettings } from "./zoom-setup";

const on = (facts: Parameters<typeof zoomSettings>[0]) => zoomSettings(facts).map((x) => x.on);

it("reads the plan and the three recording settings, in the setup's order", () => {
  expect(zoomSettings(null).map((x) => x.key)).toEqual(["plan", "cloud", "transcript", "auto"]);
  expect(
    on({
      user: { type: 1 },
      settings: {
        recording: {
          cloud_recording: true,
          recording_audio_transcript: false,
          auto_recording: "local",
        },
      },
    })
  ).toEqual([false, true, false, false]);
  expect(on({ user: { type: 2 }, settings: { recording: { auto_recording: "cloud" } } })).toEqual([
    true,
    null,
    null,
    true,
  ]);
});

it("what Zoom has not said is not known, never off", () => {
  expect(on(null)).toEqual([null, null, null, null]);
});
