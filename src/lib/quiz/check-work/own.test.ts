// What the founder's own handwriting showed on 2026-12-24, with made-up questions.
import { describe, expect, it, vi } from "vitest";
import { judgePieces, type Piece } from "./pieces";
import { truthOf, type SolutionStep } from "./truth";

vi.mock("server-only", () => ({}));

type Q = { text: string; choices: string[]; steps: SolutionStep[] };
const say = "";
const ladder: Q = {
  text: "A 10-foot ladder leans against a vertical wall, 6 feet from it. How high does it reach?",
  choices: ["$4$", "$8$", "$12$", "$16$"],
  steps: [
    { math: "h^2+6^2=10^2", say },
    { math: "h^2=100-36=64", say },
    { math: "h=8", say },
  ],
};
const circle: Q = {
  text: "The equation of a circle is $x^2 + y^2 - 6x + 4y = 12$. What is the radius of the circle?",
  choices: ["$5$", "$12$", "$13$", "$25$"],
  steps: [
    { math: "(x-3)^2+(y+2)^2=25", say },
    { math: "r^2=25", say },
    { math: "r=5", say },
  ],
};
const algebra: Q = {
  text: "If $3(x - 4) = x + 10$, what is the value of $2x$?",
  choices: ["$7$", "$11$", "$14$", "$22$"],
  steps: [
    { math: "3x-12=x+10", say },
    { math: "2x=22", say },
  ],
};
const judge = (q: Q, lines: string[], picked = "", correct = "", doubtful: string[] = []) =>
  judgePieces(
    lines.map((math): Piece => ({ math, from: "writing" })),
    truthOf(q),
    q.steps,
    { picked, correct },
    new Set(doubtful)
  );
const is = (q: Q, line: string) => judge(q, [line]).pieces[0].is;

describe("work as a real student writes it", () => {
  it("~ is read as =, and not between two shapes", () => {
    expect(is(algebra, "3x-12\\sim x+10")).toBe("right");
    expect(judge(algebra, ["2x\\sim 24"]).pieces[0]).toMatchObject({
      is: "wrong",
      should: { left: "2x", right: "22" },
    });
    expect(is(algebra, "ABC\\sim DEF")).toBe("unsure");
  });

  it("the question's equation typed with ~ is no slip, and with another number it still is", () => {
    const typed = (math: string) =>
      judgePieces([{ math, from: "calculator" }], truthOf(algebra), algebra.steps, {
        picked: "",
        correct: "",
      }).pieces[0].is;
    expect(typed("3(x-4)\\sim x+10")).toBe("right");
    expect(typed("3(x-4)\\sim x+16")).toBe("wrong");
  });

  it("a line that is true for every number is right, and makes no other line right", () => {
    const q = { ...algebra, steps: [{ math: "3(x-4)=3x-12", say }, ...algebra.steps] };
    expect(is(q, "3(x-4)=3x-12")).toBe("right");
    expect(is(q, "3x-12=x+16")).toBe("wrong");
  });

  it("a letter of their own for what is asked is right when it fits, and never called wrong", () => {
    for (const line of ["6^2+b^2=10^2", "b^2=64", "b=8", "h^2=64"])
      expect(is(ladder, line), line).toBe("right");
    for (const line of ["6^2+10^2=b^2", "b^2=136", "b=4", "a^2+b^2=10^2"])
      expect(is(ladder, line), line).toBe("unsure");
  });

  it("a root or a sum standing alone is right when the solution comes to it", () => {
    expect(is(ladder, "\\sqrt{64}")).toBe("right");
    expect(is(ladder, "\\sqrt{65}")).toBe("unsure");
    expect(is(ladder, "8")).toBe("unsure");
  });

  it("says what their answer is when they stopped a step early", () => {
    const early = { read: "\\(r^2\\)", asked: "\\(r\\)" };
    expect(judge(circle, ["25"], "$25$", "$5$").point).toEqual(early);
    expect(judge(circle, ["r^2=25"], "$25$", "$5$").point).toEqual(early);
    expect(judge(circle, ["25", "12"], "$25$", "$5$").pieces.map((p) => p.means)).toEqual([
      "\\(r^2\\)",
      undefined,
    ]);
    // a sum on the way is not a thing the answer can be
    const steps = [
      { math: "134+c=180", say },
      { math: "c=46", say },
    ];
    expect(judge({ ...circle, steps }, ["180"], "180", "46").point).toBeNull();
    // not in their work, another wrong answer, or a mistake found
    expect(judge(circle, ["12"], "$25$", "$5$").point).toBeNull();
    expect(judge(circle, ["25"], "$13$", "$5$").point).toBeNull();
    expect(judge(circle, ["25", "5\\cdot 5=26"], "$25$", "$5$").point).toBeNull();
  });

  it("a doubtful line that agrees with a sure one is believed", () => {
    const lines = ["2x=24", "x=12"];
    const both = judge(algebra, lines, "", "", ["2x=24"]).pieces.map((p) => p.is);
    expect(both).toEqual(["wrong", "after"]);
    expect(judge(algebra, ["2x=24"], "", "", ["2x=24"]).pieces[0].is).toBe("unsure");
  });
});
