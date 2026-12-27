import { describe, expect, it } from "vitest";
import { isEquationLine, layoutMathStem } from "./math-stem-layout";

// Karman-original stems in the shapes the bank stores (rule 45: never College Board text).
describe("layoutMathStem", () => {
  it("joins a sentence broken by an Enter, even after a one-letter word or before a number", () => {
    const blocks = layoutMathStem(
      "\\(P(t) = 500(2)^{t}\\)\nThe function \\(P\\) gives the number of cells in a dish \\(t\\) days after a\ntrial began. The count doubles, an increase of\n100% every \\(d\\) days. What is \\(d\\)?"
    );
    expect(blocks).toEqual([
      { kind: "display", lines: ["\\(P(t) = 500(2)^{t}\\)"] },
      {
        kind: "prose",
        paragraphs: [
          "The function \\(P\\) gives the number of cells in a dish \\(t\\) days after a trial began. The count doubles, an increase of 100% every \\(d\\) days. What is \\(d\\)?",
        ],
      },
    ]);
  });

  it("sets a system of equations above the question, its lines together", () => {
    expect(layoutMathStem("$$3x + y = 9$$\n$$x - y = 1$$\nWhat is the value of $x$?")).toEqual([
      { kind: "display", lines: ["$$3x + y = 9$$", "$$x - y = 1$$"] },
      { kind: "prose", paragraphs: ["What is the value of $x$?"] },
    ]);
  });

  it("lists statements I and II under the question, apart from the equation", () => {
    expect(
      layoutMathStem(
        "$$2x + y = 7$$\nWhich of the following could be the other equation?\n\nI. $4x + 2y = 14$\nII. $x - y = 2$"
      )
    ).toEqual([
      { kind: "display", lines: ["$$2x + y = 7$$"] },
      { kind: "prose", paragraphs: ["Which of the following could be the other equation?"] },
      { kind: "options", lines: ["I. $4x + 2y = 14$", "II. $x - y = 2$"] },
    ]);
  });

  it("lists statements I and II under the words when there is no equation", () => {
    expect(
      layoutMathStem(
        "The point $(2, 5)$ lies in the $xy$-plane. Which of the following does it satisfy?\n\nI. $y > x$\nII. $y < 2x$"
      )
    ).toEqual([
      {
        kind: "prose",
        paragraphs: [
          "The point $(2, 5)$ lies in the $xy$-plane. Which of the following does it satisfy?",
        ],
      },
      { kind: "options", lines: ["I. $y > x$", "II. $y < 2x$"] },
    ]);
  });

  it("moves a list of numbers up and merges a short setup with its question", () => {
    expect(
      layoutMathStem(
        "The list gives the heights, in cm, of 4 plants.\n\n12, 15, 15, 18\n\nWhat is the mean height?"
      )
    ).toEqual([
      { kind: "display", lines: ["12, 15, 15, 18"] },
      {
        kind: "prose",
        paragraphs: ["The list gives the heights, in cm, of 4 plants. What is the mean height?"],
      },
    ]);
  });

  it("keeps a long setup apart from its question", () => {
    const setup =
      "A gardener planted 60 seedlings of a new bean variety in one bed and 60 of an older variety in a second bed with the same soil, light and water. After six weeks the new variety had grown taller on average.";
    expect(
      layoutMathStem(`${setup}\nBased on the study, which conclusion is appropriate?`)
    ).toEqual([
      {
        kind: "prose",
        paragraphs: [setup, "Based on the study, which conclusion is appropriate?"],
      },
    ]);
  });

  it("keeps in place an equation the words lead into", () => {
    expect(
      layoutMathStem(
        "A shop's profit is modeled by\n$$P = 4n - 30$$\nwhere $n$ is sales. What is $P$ when $n = 10$?"
      )
    ).toEqual([
      { kind: "prose", paragraphs: ["A shop's profit is modeled by"] },
      { kind: "display", lines: ["$$P = 4n - 30$$"] },
      { kind: "prose", paragraphs: ["where $n$ is sales. What is $P$ when $n = 10$?"] },
    ]);
  });

  it("keeps each named list on a line of its own", () => {
    const lists = ["Data set P: $1$, $4$, $7$", "Data set Q: $1$, $4$, $9$, $20$"];
    expect(layoutMathStem([...lists, "Which mean is greater?"].join("\n\n"))).toEqual([
      { kind: "display", lines: lists },
      { kind: "prose", paragraphs: ["Which mean is greater?"] },
    ]);
  });

  it("knows an equation line from a line of words", () => {
    expect(isEquationLine("$$2x + 3 = 11$$")).toBe(true);
    expect(isEquationLine("y = 2x + 1")).toBe(true);
    expect(isEquationLine("I. $y > x$")).toBe(false);
    expect(isEquationLine("What is the value of x?")).toBe(false);
  });
});

it("lists statements stored as math under the question that asks about them", () => {
  const blocks = layoutMathStem(
    "Which of the following inequalities?\n$$\\text{I. } y<3x$$\n$$\\text{II. The mean}$$"
  );
  expect(blocks).toEqual([
    { kind: "prose", paragraphs: ["Which of the following inequalities?"] },
    { kind: "options", lines: ["I. \\(y<3x\\)", "II. The mean"] },
  ]);
});
