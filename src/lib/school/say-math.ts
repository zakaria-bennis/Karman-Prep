// A question's math as plain words and signs, for a screen reader: the drawn math is hidden from the name of a
// button or a link. "$\frac{3}{4}x^2 \le 5$" is "3/4x² ≤ 5". Its own small reader, because the calculator's would
// bring a part of the calculator to every page that names a question.
import { splitMathText } from "@/components/learn/math-segments";

// prettier-ignore
const SIGN: Readonly<Record<string, string>> = {
  cdot: " × ", times: " × ", div: " ÷ ", pm: " ± ", mp: " ∓ ",
  le: " ≤ ", leq: " ≤ ", ge: " ≥ ", geq: " ≥ ", lt: " < ", gt: " > ", ne: " ≠ ", neq: " ≠ ",
  approx: " ≈ ", sim: " ~ ", cong: " ≅ ", to: " → ", rightarrow: " → ", parallel: " ∥ ", perp: " ⊥ ",
  pi: "π", theta: "θ", alpha: "α", beta: "β", gamma: "γ", mu: "μ", sigma: "σ", Delta: "Δ",
  circ: "°", degree: "°", angle: "∠", triangle: "△", infty: "∞", ldots: "…", cdots: "…", dots: "…",
  quad: " ", qquad: " ",
};
/** Commands that only say how something is drawn. */
const DRAWN = new Set(["left", "right", "displaystyle", "textstyle", "limits", "big", "Big"]);
const DRAWN_ROUND = new Set([
  "text",
  "textbf",
  "textit",
  "mathrm",
  "mathbf",
  "mathit",
  "operatorname",
  "overline",
  "underline",
  "bar",
  "boxed",
]);

/** `{…}`, a whole command or one character at `i`, and where it ends. */
function part(s: string, i: number): [string, number] {
  while (s[i] === " ") i += 1;
  if (s[i] === "{") {
    let depth = 0;
    for (let k = i; k < s.length; k += 1) {
      if (s[k] === "\\") k += 1;
      else if (s[k] === "{") depth += 1;
      else if (s[k] === "}" && --depth === 0) return [s.slice(i + 1, k), k + 1];
    }
    return [s.slice(i + 1), s.length];
  }
  const word = /^\\(?:[A-Za-z]+|.)/.exec(s.slice(i))?.[0] ?? s[i] ?? "";
  return [word, i + word.length];
}

/** In brackets when it is more than one number or name. */
const held = (x: string) => (/^[\p{L}\d.,²³°√]*$/u.test(x) ? x : `(${x})`);

function read(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; ) {
    const c = s[i];
    if (c === "^" || c === "_") {
      const [raw, end] = part(s, i + 1);
      const x = sayMath(raw);
      i = end;
      if (x === "°") out += x;
      else if (c === "^") out += x === "2" ? "²" : x === "3" ? "³" : `^${held(x)}`;
      else out += `_${held(x)}`;
    } else if (c === "{" && s.startsWith("{,}", i)) {
      out += ",";
      i += 3;
    } else if (c === "{") {
      const [inside, end] = part(s, i);
      out += read(inside);
      i = end;
    } else if (c === "\\") {
      const word = /^\\([A-Za-z]+)/.exec(s.slice(i))?.[1];
      if (!word) {
        const next = s[i + 1] ?? "";
        out += /[,;:! \\]/.test(next) ? " " : next;
        i += 2;
        continue;
      }
      i += word.length + 1;
      if (/^[dt]?frac$/.test(word)) {
        const [top, mid] = part(s, i);
        const [low, end] = part(s, mid);
        out += `${held(sayMath(top))}/${held(sayMath(low))}`;
        i = end;
      } else if (word === "sqrt") {
        const index = /^\s*\[([^\]]*)\]/.exec(s.slice(i));
        const [inside, end] = part(s, i + (index?.[0].length ?? 0));
        const root = index?.[1] ? (index[1] === "3" ? "∛" : `${sayMath(index[1])}√`) : "√";
        out += `${root}${held(sayMath(inside))}`;
        i = end;
      } else if (DRAWN_ROUND.has(word)) {
        const [inside, end] = part(s, i);
        out += /^(text|operatorname)/.test(word)
          ? inside.replace(/\\([%$#&])/g, "$1")
          : read(inside);
        i = end;
      } else if (word === "begin" || word === "end") i = part(s, i)[1];
      else if (DRAWN.has(word)) {
        // "\left." draws nothing
        if (s[i] === ".") i += 1;
      } else out += SIGN[word] ?? word;
    } else {
      if (/[=<>+]/.test(c) || (c === "-" && /[\p{L}\d)²³°]\s*$/u.test(out))) out += ` ${c} `;
      else out += c === "&" || c === "~" ? " " : c;
      i += 1;
    }
  }
  return out;
}

export const sayMath = (latex: string): string => read(latex).replace(/\s+/g, " ").trim();

/** A question's words with its math written out. */
export const spoken = (text: string): string =>
  splitMathText(text, false, true, true)
    .map((x) => (x.kind === "text" ? x.value : ` ${sayMath(x.latex)} `))
    .join("")
    .replace(/\s+([,.;:?!)])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
