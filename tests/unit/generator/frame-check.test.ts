/* Structure-changed questions: the frame_from code check (scripts/generator/frame-check.ts).
 * Invented question text only (the repo is public). */
import { describe, expect, it } from "vitest";
import { askOf, frameProblems, type FrameReal } from "../../../scripts/generator/frame-check";

const real = (id: string, question_text: string, over: Partial<FrameReal> = {}): FrameReal => ({
  id,
  pool: "practice",
  origin: "original",
  skill72: "m-radians",
  question_text,
  ...over,
});
const toDeg = real(
  "a",
  "Angle P measures 2π/5 radians. What is the measure of angle P, in degrees?"
);
const toRad = real("b", "Which measure, in radians, is equal to (7 · 180)°?");
const trig = real("c", "Angle Q measures π/4 radians. What is the value of sin(Q)?");
const trig2 = real("d", "What is the value of cos(24π)?");
const test = real("e", "Which measure, in radians, is equal to 90°?", { pool: "test" });
const reals = new Map([toDeg, toRad, trig, trig2, test].map((r) => [r.id, r]));

describe("askOf", () => {
  it("reads what the question clause asks for", () => {
    expect(askOf(toDeg.question_text)).toBe("degrees");
    expect(askOf(toRad.question_text)).toBe("radians");
    expect(askOf(trig.question_text)).toBe("trig");
    expect(askOf("If angle R is 4k degrees and π/9 radians, what is the value of k?")).toBe(
      "constant"
    );
    expect(
      askOf(
        "M lies on the unit circle. If the coordinates of M are (a, b), what is the value of a?"
      )
    ).toBe("coordinate");
    expect(askOf("Angle R is \\(\\frac{\\pi}{6}\\) radians. What is \\(\\tan(R)\\)?")).toBe("trig");
  });
});

describe("frameProblems", () => {
  const ok = { slot: "s", source: "a", frame_from: "b", change: "inverse-ask" };
  it("passes an inverse ask that asks as its frame donor asks", () => {
    const q = "Angle P measures 72 degrees. Which measure, in radians, is equal to it?";
    expect(frameProblems({ ...ok, question_text: q }, "m-radians", reals)).toEqual([]);
  });
  it("passes a data-form change that keeps the source's ask", () => {
    const q = "What is the value of sin(17π/4)?";
    const d = { slot: "s", source: "c", frame_from: "d", change: "data-form", question_text: q };
    expect(frameProblems(d, "m-radians", reals)).toEqual([]);
  });
  it("refuses an ask its donor does not use, a wrong change, a test-pool donor and a figure", () => {
    const q = "Angle P measures 72 degrees. What is the value of cos(P)?";
    expect(frameProblems({ ...ok, question_text: q }, "m-radians", reals)[0]).toMatch(
      /asks for trig, but frame_from asks for radians/
    );
    const same = {
      ...ok,
      frame_from: "c",
      change: "inverse-ask",
      question_text: trig2.question_text,
    };
    expect(frameProblems({ ...same, source: "d" }, "m-radians", reals).join()).toMatch(
      /inverse-ask needs frame_from to ask differently/
    );
    expect(
      frameProblems(
        { ...ok, frame_from: "e", question_text: toRad.question_text },
        "m-radians",
        reals
      ).join()
    ).toMatch(/not a practice original/);
    expect(
      frameProblems(
        { ...ok, change: "two-changes", question_text: toRad.question_text },
        "m-radians",
        reals
      ).join()
    ).toMatch(/change must be/);
    expect(
      frameProblems(
        { ...ok, figure_spec: {}, question_text: toRad.question_text },
        "m-radians",
        reals
      ).join()
    ).toMatch(/figure/);
    expect(
      frameProblems(
        { ...ok, frame_from: "a", question_text: toDeg.question_text },
        "m-radians",
        reals
      ).join()
    ).toMatch(/source itself/);
  });
});
