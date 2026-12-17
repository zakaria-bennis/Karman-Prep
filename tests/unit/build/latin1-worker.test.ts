import { describe, expect, it } from "vitest";
import { escapeLiteral, toLatin1 } from "../../../scripts/build/latin1-worker.mjs";

/** Runs a module body and returns what it exports as `out`. */
function run(source: string): unknown {
  return new Function(`${source}; return out;`)();
}

describe("Worker script without characters above U+00FF", () => {
  it("escapes regular expressions, strings, plain templates and property names to the same meaning", () => {
    const source = [
      "const minus = /^[+−-]?\\d+$/;",
      "const identity = /a\\−b/;",
      "const emoji = /😀/u;",
      'const text = "≤ 5";',
      "const template = `${1} ≥`;",
      'const keys = {А: "A"};',
      "// a comment with π",
      "const out = [minus.test('−4'), identity.test('a−b'), emoji.test('😀'), text, template, keys.А];",
    ].join("\n");
    const rewritten = toLatin1(source);
    expect(rewritten).not.toMatch(/[^\x00-\xff]/);
    expect(run(rewritten)).toEqual(run(source));
  });

  it("leaves a source that is already one byte per character untouched", () => {
    const source = 'const out = /é/.test("é");';
    expect(toLatin1(source)).toBe(source);
  });

  it("refuses a tagged template, whose raw text it cannot change without changing its meaning", () => {
    expect(() => toLatin1("const out = String.raw`’`;", "x.js")).toThrow(/x\.js[\s\S]*String\.raw/);
  });

  it("drops the backslash of an identity escape and handles surrogate pairs", () => {
    expect(escapeLiteral("/\\−/")).toBe("/\\u2212/");
    expect(escapeLiteral('"\\\\−"')).toBe('"\\\\\\u2212"');
    expect(escapeLiteral('"😀"')).toBe('"\\uD83D\\uDE00"');
  });
});
