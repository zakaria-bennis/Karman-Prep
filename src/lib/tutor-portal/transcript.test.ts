import { describe, expect, it } from "vitest";
import { parseTranscript, transcriptGlance, transcriptText } from "./transcript";

const ZOOM = `WEBVTT

1
00:00:01.120 --> 00:00:04.500
Dana Reyes: Let's start with probability.

2
00:00:04.900 --> 00:00:07.000
Dana Reyes: Open the first one.

3
00:01:10.000 --> 00:01:13.250
Maya Chen: I picked B because the total is 40.
`;

describe("parseTranscript", () => {
  it("reads Zoom's audio transcript: who spoke, when, every word", () => {
    const t = parseTranscript(ZOOM);
    expect(t.speakers).toEqual(["Dana Reyes", "Maya Chen"]);
    expect(t.turns).toEqual([
      {
        at: "0:00:01",
        speaker: "Dana Reyes",
        text: "Let's start with probability. Open the first one.",
      },
      { at: "0:01:10", speaker: "Maya Chen", text: "I picked B because the total is 40." },
    ]);
    expect(transcriptText(t)).toBe(
      "[0:00:01] Dana Reyes: Let's start with probability. Open the first one.\n[0:01:10] Maya Chen: I picked B because the total is 40."
    );
  });

  it("reads WebVTT voice tags and .srt times", () => {
    const vtt = parseTranscript(
      "WEBVTT\n\n00:00:02.000 --> 00:00:03.000\n<v Speaker 1>Hello <b>there</b></v>"
    );
    expect(vtt.turns).toEqual([{ at: "0:00:02", speaker: "Speaker 1", text: "Hello there" }]);
    const srt = parseTranscript("1\n01:02:03,400 --> 01:02:05,000\nMaya: Done.\n");
    expect(srt.turns).toEqual([{ at: "1:02:03", speaker: "Maya", text: "Done." }]);
  });

  it("keeps plain notes as they are, and doesn't take a sentence for a name", () => {
    const t = parseTranscript("Then we covered: linear equations\nMaya: got it");
    expect(t.turns).toEqual([
      { at: null, speaker: null, text: "Then we covered: linear equations" },
      { at: null, speaker: "Maya", text: "got it" },
    ]);
  });

  it("counts a kept transcript's turns and speakers", () => {
    expect(transcriptGlance(transcriptText(parseTranscript(ZOOM)))).toEqual({
      lines: 2,
      speakers: ["Dana Reyes", "Maya Chen"],
    });
  });
});
