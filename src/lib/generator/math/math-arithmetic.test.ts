/*
 * Every sum written out in a made-up question's explanation must be true as printed. This is what
 * catches a missing times sign or bracket: 2 times 1 printed as "21" makes "21 - 0 = 2", which is
 * false. Each $...$ is split at its equals signs, the sides that are plain arithmetic are worked
 * out, and neighbors must agree. Sides with a letter in them are left alone.
 *
 * GEN_SEEDS (default 150) sets the seeds per template; GEN_SKILL limits the run to one skill.
 */
import { describe, expect, it } from "vitest";
import { buildItem, isItem } from "./core/build";
import { MATH_TEMPLATES } from "./registry";

const SEEDS = Number(process.env.GEN_SEEDS ?? 150);
const ONLY = process.env.GEN_SKILL;

class NotPlain extends Error {}

/** The value of a piece of LaTeX that holds only numbers and operations; null for anything else. */
function valueOf(tex: string): number | null {
  const s = tex
    .replace(/\{,\}/g, "")
    .replace(/\\(left|right|,|;|!|\$)/g, "")
    .replace(/\\(cdot|times)(?![a-z])/g, "*")
    .replace(/\\div(?![a-z])/g, "/");
  const tokens = s.match(/\d+(\.\d+)?|\.\d+|\\[a-z]+|\S/g) ?? [];
  let i = 0;
  const take = (want: string) => {
    if (tokens[i++] !== want) throw new NotPlain();
  };
  const group = (open: string, close: string): number => {
    take(open);
    const v = sum();
    take(close);
    return v;
  };
  const atom = (): number => {
    const t = tokens[i];
    if (t === "(") return group("(", ")");
    if (t === "{") return group("{", "}");
    if (t === "\\frac") {
      i++;
      const top = group("{", "}");
      return top / group("{", "}");
    }
    if (t === "\\sqrt") {
      i++;
      return Math.sqrt(group("{", "}"));
    }
    if (t === "\\pi") {
      i++;
      return Math.PI;
    }
    if (t === undefined || !/^[\d.]/.test(t)) throw new NotPlain();
    i++;
    return Number(t);
  };
  const power = (): number => {
    const base = atom();
    if (tokens[i] !== "^") return base;
    i++;
    return base ** (tokens[i] === "{" ? group("{", "}") : atom());
  };
  const signedPower = (): number => {
    if (tokens[i] !== "-") return power();
    i++;
    return -signedPower();
  };
  const product = (): number => {
    let v = signedPower();
    for (;;) {
      const t = tokens[i];
      if (t === "*" || t === "/") {
        i++;
        const next = signedPower();
        v = t === "*" ? v * next : v / next;
      } else if (t !== undefined && /^(\(|\\frac|\\sqrt|\\pi)/.test(t)) v *= power();
      else return v;
    }
  };
  const sum = (): number => {
    let v = product();
    while (tokens[i] === "+" || tokens[i] === "-")
      v += tokens[i++] === "+" ? product() : -product();
    return v;
  };
  try {
    const v = sum();
    return i === tokens.length && Number.isFinite(v) ? v : null;
  } catch (error) {
    if (error instanceof NotPlain) return null;
    throw error;
  }
}

const BARE = /^\s*-?[\d.]+\s*$/;

/**
 * The equations in a text whose two sides are plain arithmetic and do not agree. `bareAllowed`
 * lets two bare numbers differ, for work that calls them false: "0 = 5, so no solution".
 */
function falseSums(text: string, bareAllowed = false): string[] {
  const out: string[] = [];
  for (const [, math] of text.matchAll(/\$((?:\\.|[^$\\])+)\$/g)) {
    const sides = math.split("=");
    const values = sides.map(valueOf);
    for (let i = 1; i < sides.length; i++) {
      const [a, b] = [values[i - 1], values[i]];
      if (a === null || b === null) continue;
      if (bareAllowed && BARE.test(sides[i - 1]) && BARE.test(sides[i])) continue;
      if (Math.abs(a - b) > 1e-6 * Math.max(1, Math.abs(a), Math.abs(b))) out.push(math);
    }
  }
  return out;
}

describe("the arithmetic reader", () => {
  it("catches a product printed without its brackets", () => {
    expect(falseSums("$21 - 0 = 2$")).toHaveLength(1);
    expect(falseSums("$y = 66 = 36$")).toHaveLength(1);
    expect(falseSums("so $f(5) = 35 + 2 = 17$")).toHaveLength(1);
    expect(falseSums("$23^2 + 1 = 19$")).toHaveLength(1);
  });

  it("passes the same sums printed properly", () => {
    const good = [
      "$2(1) - 0 = 2$",
      "$f(5) = 3(5) + 2 = 17$",
      "$2(3)^2 + 1 = 19$",
      "$-(-3)^2 - 4(2)(-1) = -1$",
      "$\\frac{1}{2}\\left(-\\frac{4}{3}\\right) = -\\frac{2}{3}$",
      "$\\sqrt{9 \\cdot 2} = 3\\sqrt{2}$",
      "$1{,}200 \\div 4 = 300$",
      "$2x + 1 = 7$",
    ];
    for (const text of good) expect(falseSums(text), text).toEqual([]);
  });
});

describe.each(
  MATH_TEMPLATES.filter((t) => !ONLY || t.skill === ONLY).map((t) => [t.id, t] as const)
)("template %s", (_id, template) => {
  it(`writes only true sums over ${SEEDS} seeds`, () => {
    const bad: string[] = [];
    const bareAllowed = template.skill === "m-number-of-solutions";
    for (let seed = 1; seed <= SEEDS; seed++) {
      const item = buildItem(template, seed);
      if (!isItem(item)) continue;
      for (const sum of falseSums(item.explanation, bareAllowed)) bad.push(`seed ${seed}: ${sum}`);
    }
    expect(bad, bad.slice(0, 8).join("\n")).toEqual([]);
  });
});
