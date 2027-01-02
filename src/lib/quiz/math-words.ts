// A line with math in it, in words, for a screen reader. An answer is one button, and a button's name leaves
// typeset math out: every math answer was read as its letter alone (blind test, 2027-01-01).

import { splitMathText } from "@/components/learn/math-segments";

const SIGNS: Record<string, string> = {
  le: "is less than or equal to",
  leq: "is less than or equal to",
  ge: "is greater than or equal to",
  geq: "is greater than or equal to",
  lt: "is less than",
  gt: "is greater than",
  ne: "is not equal to",
  neq: "is not equal to",
  approx: "is about",
  times: "times",
  cdot: "times",
  div: "divided by",
  pm: "plus or minus",
  degree: "degrees",
  circ: "degrees",
  angle: "angle",
  triangle: "triangle",
  parallel: "is parallel to",
  perp: "is perpendicular to",
  cong: "is congruent to",
  sim: "is similar to",
  infty: "infinity",
  ldots: "and so on",
  dots: "and so on",
  overline: "segment",
  ell: "l",
  quad: ",",
  qquad: ",",
};
const QUIET =
  /^(left|right|big|Big|bigl|bigr|Bigl|Bigr|displaystyle|limits|mathrm|text|textit|textbf|mathit|mathbf|operatorname|mathbb)$/;
const PLAIN: Record<string, string> = {
  "+": "plus",
  "-": "minus",
  "−": "minus",
  "=": "equals",
  "<": "is less than",
  ">": "is greater than",
  "≤": "is less than or equal to",
  "≥": "is greater than or equal to",
  "≠": "is not equal to",
  "×": "times",
  "·": "times",
  "÷": "divided by",
  "/": "over",
  "|": "bar",
  "°": "degrees",
  "%": "percent",
  "(": "open parenthesis",
  ")": "close parenthesis",
  "[": "open bracket",
  "]": "close bracket",
};

type At = { s: string; i: number };

/** One braced group, or one sign, letter or command. */
function piece(p: At): string {
  while (p.s[p.i] === " ") p.i++;
  if (p.s[p.i] === "{") {
    p.i++;
    return run(p, "}");
  }
  return one(p);
}

const NUMBER = /^\d[\d,]*(?:\.\d+)?|^\.\d+/;

/** Where the bar that closes the one at `from` stands, in the same group; 0 when none does. */
function barAfter(s: string, from: number): number {
  for (let i = from + 1, deep = 0; i < s.length && deep >= 0; i++) {
    if (s[i] === "{") deep++;
    else if (s[i] === "}") deep--;
    else if (s[i] === "|" && !deep) return i;
  }
  return 0;
}

const short = (words: string) => !/ /.test(words);

function one(p: At): string {
  const c = p.s[p.i];
  if (c === undefined) return "";
  if (c === "\\") {
    const name = /^[a-zA-Z]+/.exec(p.s.slice(p.i + 1))?.[0];
    if (!name) {
      const sign = p.s[p.i + 1];
      p.i += 2;
      if (sign === "$") {
        const amount = NUMBER.exec(p.s.slice(p.i))?.[0].replace(/,$/, "");
        p.i += amount?.length ?? 0;
        return amount ? `${amount} dollars` : "dollars";
      }
      return sign === "%" ? "percent" : /[{}]/.test(sign) ? sign : "";
    }
    p.i += 1 + name.length;
    if (/^[dt]?frac$/.test(name)) {
      const [top, foot] = [piece(p), piece(p)];
      return short(top) && short(foot)
        ? `${top} over ${foot}`
        : `the fraction ${top}, over ${foot}, end fraction`;
    }
    if (name === "sqrt") {
      let root = "square";
      if (p.s[p.i] === "[") {
        p.i++;
        const n = run(p, "]");
        root = n === "3" ? "cube" : `${n}th`;
      }
      const of = piece(p);
      if (!of) return `the ${root} root sign`;
      return `the ${root} root of ${of}${short(of) ? "" : ", end root"}`;
    }
    if (QUIET.test(name)) return "";
    return SIGNS[name] ?? name;
  }
  if (c === "^") {
    p.i++;
    const power = piece(p);
    if (power === "degrees") return power;
    return power === "2" ? "squared" : power === "3" ? "cubed" : `to the power ${power}`;
  }
  if (c === "_") {
    p.i++;
    return `sub ${piece(p)}`;
  }
  if (c === "|") {
    const end = barAfter(p.s, p.i);
    if (end) {
      p.i++;
      return `the absolute value of ${run(p, "|")}, end absolute value`;
    }
  }
  const number = NUMBER.exec(p.s.slice(p.i))?.[0].replace(/,$/, "");
  if (number) {
    p.i += number.length;
    return number;
  }
  // f(x): "f of x"
  const call = /^([a-zA-Z])\(([a-zA-Z]|-?\d+)\)/.exec(p.s.slice(p.i));
  if (call) {
    p.i += call[0].length;
    return `${call[1]} of ${call[2].replace("-", "minus ")}`;
  }
  p.i++;
  return PLAIN[c] ?? c;
}

function run(p: At, end?: string): string {
  const out: string[] = [];
  while (p.i < p.s.length) {
    const c = p.s[p.i];
    if (c === end) {
      p.i++;
      break;
    }
    if (c === "{") out.push(piece(p));
    else if (/\s|~|&/.test(c)) p.i++;
    else {
      // \text{ miles per hour}: words stay words
      const words = /^\\(?:text|mathrm|textit|textbf|operatorname)\{([^{}]*)\}/.exec(
        p.s.slice(p.i)
      );
      if (words) {
        p.i += words[0].length;
        out.push(words[1].trim());
      } else out.push(one(p));
    }
  }
  return out.filter(Boolean).join(" ").replace(/ ,/g, ",");
}

/** The line in words; null when it has no typeset math, and reads well as it stands. */
export function mathInWords(text: string): string | null {
  // the split the page itself draws by, so "$145 and $3" stays money
  const parts = splitMathText(text, false, false, false);
  if (parts.every((part) => part.kind === "text")) return null;
  const words = parts.map((part) => {
    if (part.kind === "text") return part.value;
    const math = part.latex;
    const plain = math
      .replace(/\{,\}/g, ",")
      // a system: its lines, one after another
      .replace(/\\(?:begin|end)\{[a-z*]+\}(?:\{[lcr|]+\})?/g, " ")
      // where the lines stand and how far apart is for the eye alone
      .replace(/\\[hv]?phantom\s*(?:\{[^{}]*\}|.)|\\(?:hspace|vspace)\*?\{[^{}]*\}/g, "")
      .replace(/\\\\(?:\s*\[-?[\d.]+\s*(?:pt|em|ex|mm|cm|px)\])?/g, "\\text{ and }")
      .replace(/\\[lr]?vert(?![a-zA-Z])/g, "|");
    return ` ${run({ s: plain, i: 0 })} `;
  });
  return (
    words
      .join("")
      // two equations on two lines are two
      .replace(/([^\s.,;:?!])[ \t]*\n\s*/g, "$1, ")
      .replace(/\\([$%])/g, "$1")
      .replace(/\s+/g, " ")
      .replace(/ ([,.;:?])/g, "$1")
      .trim()
  );
}
