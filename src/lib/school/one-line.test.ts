// A question's words in a row: the equation its sentence speaks of is there, apart from the sentence.
import { expect, it } from "vitest";
import { askedOf, heardOf, oneLine, rowLine } from "./one-line";
import { spoken } from "./say-math";

it("keeps the equation a closed row's sentence speaks of", () => {
  const prompt = "$$c(x) = 9x + 4$$\n\nThe function gives the cost of $x$ tickets. What is $c(2)$?";
  const line = askedOf(prompt, true);
  expect(line).toBe(
    "$c(x) = 9x + 4$\u2003The function gives the cost of $x$ tickets. What is $c(2)$?"
  );
  expect(spoken(heardOf(line))).toBe(
    "c(x) = 9x + 4. The function gives the cost of x tickets. What is c(2)?"
  );
  // one written in plain words is drawn too, in Math
  expect(askedOf("c(x) = 9x + 4\n\nThe function gives the cost.", true)).toMatch(
    /^\$c\(x\) = ?9x ?\+ ?4\$\u2003The function/
  );
});

it("leaves out what comes before the question, when it is words", () => {
  expect(askedOf("A shop sells tea.\n\nWhat is the cost?", true)).toBe("What is the cost?");
  expect(askedOf("A shop sells tea.\n\n$$y = 2x$$\n\nWhat is $x$?", true)).toBe(
    "$y = 2x$\u2003What is $x$?"
  );
});

it("sets an equation apart from the sentence after it, and not from one it is part of", () => {
  expect(oneLine("$$6(t + 1) = 20$$\nWhat value of $t$ works?")).toBe(
    "$6(t + 1) = 20$\u2003What value of $t$ works?"
  );
  expect(oneLine("In the equation\n$$y = kx$$\n$k$ is a constant.")).toMatch(/equation \$y = kx\$/);
  expect(oneLine("The line\n$$y = 3x$$\nmeets the axis.")).toBe(
    "The line $y = 3x$ meets the axis."
  );
  expect(oneLine("$$y = 3x$$\n$$y = 9$$\nWhat is $x$?")).toBe(
    "$y = 3x$, $y = 9$\u2003What is $x$?"
  );
});

it("is cut at a word, never inside an equation", () => {
  const long = `${"word ".repeat(5)}$a + b = c$ and more`;
  expect(oneLine(long, { most: 30 })).toBe("word word word word word…");
  expect(oneLine(long, { most: 37 })).toBe("word word word word word $a + b = c$…");
  expect(oneLine("short", { most: 30 })).toBe("short");
});

it("says a title in italics as its words, and leaves the signs of a math question alone", () => {
  expect(oneLine("From the novel <i>Iola Leroy</i>.")).toBe("From the novel Iola Leroy.");
  expect(oneLine("Where $a<b>c$, what is b?", { math: true })).toBe("Where $a<b>c$, what is b?");
});

it("tells reading questions apart by how their passage begins, for they all ask the same", () => {
  const ask = "Which choice completes the text?";
  expect(rowLine({ prompt: ask, above: { passage: "The <i>museum</i> opened." } }, false)).toBe(
    "The museum opened."
  );
  expect(rowLine({ prompt: `Ferns grow slowly.\n\n${ask}` }, false)).toMatch(/^Ferns grow/);
  expect(rowLine({ prompt: "A bus leaves.\n\nWhat is $x$?" }, true)).toBe("What is $x$?");
});
