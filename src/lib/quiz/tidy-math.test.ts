import { describe, expect, it } from "vitest";
import {
  readablePowers,
  wholeParens,
  withSource,
  raisePowers,
  tidyMathText,
  roomyRows,
  orRows,
  evenSigns,
} from "./tidy-math";

describe("math typed as plain text in an answer", () => {
  it("closes the gap between a number and a letter with a power", () => {
    expect(tidyMathText("−9 x⁶ + 6 x³ + x + 2")).toBe("−9x⁶ + 6x³ + x + 2");
  });
  it("puts a space after a minus stuck to the next term", () => {
    expect(tidyMathText("−9 x⁶ + 6 x³ −13x + 6")).toBe("−9x⁶ + 6x³ − 13x + 6");
  });
  it("leaves evenly typed math as it is", () => {
    expect(tidyMathText("−3x⁹ − 13x − 6")).toBe("−3x⁹ − 13x − 6");
    expect(tidyMathText("−8x⁶ + 3x³ + 4x + 1")).toBe("−8x⁶ + 3x³ + 4x + 1");
  });
  it("leaves a leading negative number, prose and LaTeX alone", () => {
    expect(tidyMathText("−13")).toBe("−13");
    expect(tidyMathText("The graph has 3 x-intercepts")).toBe("The graph has 3 x-intercepts");
    expect(tidyMathText("It rose from 5 to 12 points")).toBe("It rose from 5 to 12 points");
    expect(tidyMathText("\\(10x^{8} + 2 x^{6}\\)")).toBe("\\(10x^{8} + 2 x^{6}\\)");
  });
});

describe("powers typed with a caret", () => {
  it("are shown raised, with a real minus between terms", () => {
    expect(raisePowers("9x^3 + 17x - 4x^2 - 7x = 9x^3 - 4x^2 + 10x.")).toBe(
      "9x³ + 17x − 4x² − 7x = 9x³ − 4x² + 10x."
    );
    expect(raisePowers("x^12")).toBe("x¹²");
  });
  it("leave prose and LaTeX alone", () => {
    expect(raisePowers("a well-known result - see above")).toBe("a well-known result - see above");
    expect(raisePowers("\\(x^{2}\\)")).toBe("\\(x^{2}\\)");
  });
});

describe("roomyRows", () => {
  it("gives room under a line with a fraction, and only there", () => {
    expect(roomyRows("\\begin{aligned}\\frac{1}{p}&=2\\\\[4pt]q&=3\\\\r&=4\\end{aligned}")).toBe(
      "\\begin{aligned}\\frac{1}{p}&=2\\\\[0.95em]q&=3\\\\r&=4\\end{aligned}"
    );
  });
  it("leaves a single line and other tables alone", () => {
    for (const tex of ["\\frac{1}{2}=x", "\\begin{array}{c}\\frac{1}{2}\\\\3\\end{array}"])
      expect(roomyRows(tex)).toBe(tex);
  });
});

describe("orRows", () => {
  it("gives each of two long solutions a line, and leaves short ones on one", () => {
    expect(orRows("x+1=\\sqrt{31}\\text{ or }x+1=-\\sqrt{31}")).toBe(
      "\\begin{aligned}&x+1=\\sqrt{31}\\\\&\\text{or }x+1=-\\sqrt{31}\\end{aligned}"
    );
    for (const tex of ["x=22\\text{ or }x=4", "x-22=1\\text{ or }x-22=-1", "b=54\\text{ or }-54"])
      expect(orRows(tex)).toBe(tex);
  });
});

describe("evenSigns", () => {
  it("gives a sign at the edge of a piece the same room on both sides", () => {
    expect(evenSigns("\\(180-\\) {2:\\(58\\)} \\(=122\\)")).toBe(
      "\\(180\\;-\\) {2:\\(58\\)} \\(=122\\)"
    );
    expect(evenSigns("{1:\\(2w\\)} \\(+w+\\) {1:\\(2w\\)}")).toBe(
      "{1:\\(2w\\)} \\(+\\;w\\;+\\) {1:\\(2w\\)}"
    );
    expect(evenSigns("{1:\\(a\\)} \\(+\\) {2:\\(b\\)}")).toBe("{1:\\(a\\)} \\(+\\) {2:\\(b\\)}");
  });
  it("leaves the plus of a number among words alone", () => {
    for (const same of ["The constant is \\(+40\\).", "\\(+3x\\) and \\(-3x\\) cancel."])
      expect(evenSigns(same)).toBe(same);
    expect(evenSigns("{1:\\(2w\\)} {2:\\(+w\\)}")).toBe("{1:\\(2w\\)} {2:\\(+\\;w\\)}");
  });
});

describe("a fraction in a power", () => {
  it("gets the size of any other power, and so does a long index", () => {
    expect(readablePowers("2^{\\frac{t}{6}}")).toBe(
      "2^{\\frac{\\scriptstyle \\rule[-0.2em]{0pt}{0.2em}t}{\\scriptstyle \\rule[-0.36em]{0pt}{0.91em}6}}"
    );
    expect(readablePowers("\\sqrt[a]{x}")).toBe("\\sqrt[\\scriptstyle a]{x}");
    expect(readablePowers("\\sqrt[2n]{x}")).toBe("\\sqrt[\\scriptstyle 2n]{x}");
    for (const same of ["\\frac{1}{2}x^{2}", "x^{t/6}"]) expect(readablePowers(same)).toBe(same);
  });
  it("asks for no more room under its line", () => {
    const rows = "\\begin{aligned}a&=x^{\\frac{7}{9}}\\\\b&=2\\end{aligned}";
    expect(roomyRows(rows)).toBe(rows);
  });
});

it("keeps what stands in a parenthesis on one line", () => {
  expect(wholeParens("(x-3)^{2}+(y+5)^2=25")).toBe("{(x-3)^{2}}+{(y+5)^2}=25");
  for (const same of ["f(x)=3", "\\left(x+1\\right)^2", "(3,-5"])
    expect(wholeParens(same)).toBe(same);
});

it("lets a list of points end its line between two points, and nothing else", () => {
  expect(wholeParens("(4, 1), (0, 2)")).toBe("(4, 1),\\allowbreak (0, 2)");
  expect(wholeParens("f(2), 3")).toBe("f(2), 3");
});

it("keeps the hidden source of drawn math as it is stored", () => {
  const html = '<annotation encoding="application/x-tex">{(x+1)}</annotation>';
  expect(withSource(html, "(x+1)<2")).toBe(
    '<annotation encoding="application/x-tex">(x+1)&lt;2</annotation>'
  );
});

it("keeps the gap between two pieces of work", () => {
  expect(roomyRows("\\begin{aligned}a&=1\\\\[10pt]b&=2\\end{aligned}")).toBe(
    "\\begin{aligned}a&=1\\\\[0.75em]b&=2\\end{aligned}"
  );
});
