import { describe, expect, it, vi } from "vitest";
import { judgePieces } from "./pieces";
import { slipOf } from "./slip";
import { truthOf } from "./truth";

vi.mock("server-only", () => ({}));

const slip = (
  text: string,
  steps: { math?: string; say: string }[],
  wrote: string,
  answers = { picked: "1", correct: "2" }
) => {
  const truth = truthOf({ text, choices: [], steps });
  const pieces = [{ math: wrote, from: "writing" as const }];
  return slipOf(judgePieces(pieces, truth, steps, answers), steps);
};

describe("the note a mistake leaves", () => {
  it.each([
    ["4x=22+6=28", "4x=16", "subtracts a number that has to be added"],
    ["4x=28-6=22", "4x=34", "adds a number that has to be subtracted"],
    ["x=28\\div 4=7", "x=112", "multiplies by a number that has to divide"],
    ["x=\\frac{28}{4}=7", "x=112", "multiplies by a number that has to divide"],
    ["x=28\\cdot 4=112", "x=7", "divides by a number that has to multiply"],
    ["x=5-12=-7", "x=7", "loses a minus sign"],
  ])("%s, written as %s: %s", (math, wrote, note) => {
    const left = math.split("=")[0];
    const text = `If $${left}=${math.split("=").at(-1)}$, what is $x$?`;
    expect(slip(text, [{ math, say: "Work it out." }], wrote)).toBe(note);
  });

  it("names the step when the kind of slip is not plain, with its math as a person types it", () => {
    const steps = [{ math: "4x=22+6=28", say: "Add 6 to both sides of \\(\\frac{x}{2}\\)." }];
    expect(slip("If $4x-6=22$, what is $x$?", steps, "4x=27")).toBe(
      "goes wrong at the step: Add 6 to both sides of x/2."
    );
  });

  it("is nothing when nothing is known to be wrong", () => {
    const steps = [{ math: "4x=22+6=28", say: "Add 6." }];
    expect(slip("If $4x-6=22$, what is $x$?", steps, "4x=28")).toBeNull();
  });

  it("says which quantity was answered with, when that was the mistake", () => {
    expect(
      slipOf({ pieces: [], point: { read: "the x-coordinate", asked: "the y-coordinate" } }, [])
    ).toBe("answers with the x-coordinate when the question asks for the y-coordinate");
  });
});
