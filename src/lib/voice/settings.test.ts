import { describe, expect, it } from "vitest";
import {
  aloud,
  monthlySeconds,
  MOST_BYTES,
  RATE,
  secondsForEveryone,
  toWav,
  voiceOn,
  wavSeconds,
} from "./settings";

const on = { QUESTION_VOICE: "on", QUESTION_ASK: "on", ANTHROPIC_API_KEY: "k" };

describe("the switch and the minutes", () => {
  it("is on only with the ask bar, and only when said", () => {
    expect(voiceOn(on)).toBe(true);
    for (const off of [{ QUESTION_VOICE: "" }, { QUESTION_ASK: "" }, { ANTHROPIC_API_KEY: "" }])
      expect(voiceOn({ ...on, ...off })).toBe(false);
  });
  it("is an hour a month with the full tutor and none on Free, with a top for the day", () => {
    expect(monthlySeconds("pro")).toBe(3600);
    expect(monthlySeconds("cohort")).toBe(3600);
    expect(monthlySeconds("free")).toBe(0);
    expect(secondsForEveryone({})).toBe(60_000);
    expect(secondsForEveryone({ VOICE_MOST_MINUTES: "0" })).toBe(0);
    expect(secondsForEveryone({ VOICE_MOST_MINUTES: "lots" })).toBe(60_000);
  });
});

describe("the recording", () => {
  it("is read back as the seconds it holds", () => {
    expect(wavSeconds(toWav(new Float32Array(RATE * 2)))).toBe(2);
  });
  it("is refused when it is anything else, empty, or longer than a turn", () => {
    const ours = toWav(new Float32Array(RATE));
    const other = ours.slice();
    other[24] = 0x44;
    expect(wavSeconds(other)).toBeNull();
    expect(
      wavSeconds(new TextEncoder().encode("not a sound at all, but long enough to look at"))
    ).toBeNull();
    expect(wavSeconds(toWav(new Float32Array(0)))).toBeNull();
    expect(wavSeconds(new Uint8Array(MOST_BYTES + 1))).toBeNull();
  });
});

describe("read out loud", () => {
  it.each([
    ["x^2 + 3 = 12", "x squared plus 3 equals 12"],
    ["Take 3/4 of 8.", "Take 3 over 4 of 8."],
    ["sqrt(5) is the radius", "the square root of 5 is the radius"],
    ["The slope is -2, so y < 0", "The slope is negative 2, so y is less than 0"],
    ["2 * 5 - 3", "2 times 5 minus 3"],
    ["a well-known, half-right choice", "a well-known, half-right choice"],
  ])("%s", (text, said) => expect(aloud(text)).toBe(said));
});
