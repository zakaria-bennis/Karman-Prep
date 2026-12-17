// The first words of a question as plain text, for "See the questions" (Dishonesty.tsx). The bank
// writes math in TeX ($x^{2}$, \frac{3}{4}) and money as an escaped dollar (\$245); a one-line
// preview shows them as they read on paper: $245, x², 3/4, 50%. Pure, so it is tested on its own.

const SUP: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "-": "⁻",
};
const SUB: Record<string, string> = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
};
const SYMBOL: Record<string, string> = {
  times: "×",
  cdot: "×",
  div: "÷",
  pm: "±",
  le: "≤",
  leq: "≤",
  ge: "≥",
  geq: "≥",
  ne: "≠",
  neq: "≠",
  approx: "≈",
  pi: "π",
  theta: "θ",
  alpha: "α",
  beta: "β",
  angle: "∠",
  triangle: "△",
  circ: "°",
  degree: "°",
  infty: "∞",
  sqrt: "√",
};
/** Commands that only shape how math is drawn: their group is kept, the command dropped. */
const KEEP = new Set(["text", "mathrm", "textbf", "mathbf", "textit", "overline", "mathit"]);
const FRAC = new Set(["frac", "dfrac", "tfrac"]);

/** The text of the `{...}` group starting at `i`, and where it ends. A bare token counts too. */
function group(s: string, i: number): [string, number] {
  while (s[i] === " ") i++;
  if (s[i] === "\\") {
    const name = /^[a-zA-Z]+/.exec(s.slice(i + 1))?.[0] ?? s[i + 1] ?? "";
    return [s.slice(i, i + 1 + name.length), i + 1 + name.length];
  }
  if (s[i] !== "{") return [s[i] ?? "", i + 1];
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === "{") depth++;
    else if (s[j] === "}" && --depth === 0) return [s.slice(i + 1, j), j + 1];
  }
  return [s.slice(i + 1), s.length];
}

const wrap = (x: string) => (/^[\w.√]+$/.test(x) ? x : `(${x})`);
const script = (x: string, map: Record<string, string>, mark: string) =>
  [...x].every((c) => map[c]) ? [...x].map((c) => map[c]).join("") : `${mark}${wrap(x)}`;

/** TeX to plain text, one piece at a time. */
function plain(s: string): string {
  let out = "";
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === "\\") {
      const name = /^[a-zA-Z]+/.exec(s.slice(i + 1))?.[0];
      if (!name) {
        // \$ \% \{ \} and spacing (\, \; \ )
        const next = s[i + 1] ?? "";
        out += /[$%{}&#_]/.test(next) ? next : " ";
        i += 2;
        continue;
      }
      i += 1 + name.length;
      if (FRAC.has(name)) {
        const [top, a] = group(s, i);
        const [bottom, b] = group(s, a);
        out += `${wrap(plain(top))}/${wrap(plain(bottom))}`;
        i = b;
      } else if (name === "sqrt") {
        const [inside, a] = group(s, i);
        out += `√${wrap(plain(inside))}`;
        i = a;
      } else if (KEEP.has(name)) {
        const [inside, a] = group(s, i);
        out += plain(inside);
        i = a;
      } else if (name === "left" || name === "right") {
        // the bracket after it is kept as it is
      } else out += SYMBOL[name] ?? " ";
    } else if (c === "^" || c === "_") {
      const [inside, a] = group(s, i + 1);
      const text = plain(inside);
      out += text === "°" ? "°" : c === "^" ? script(text, SUP, "^") : script(text, SUB, "_");
      i = a;
    } else if (c === "{" || c === "}") i++;
    else {
      out += c;
      i++;
    }
  }
  return out;
}

/** The first `words` words of a question, plain, with "..." when there is more. */
export function opening(text: string, words = 12): string {
  const DOLLAR = "\u0000";
  const flat = plain(
    text
      .replace(/\\\$/g, DOLLAR) // money, written \$245
      .replace(/\$+/g, "") // math delimiters: "$xy$-plane" reads "xy-plane"
      .replaceAll(DOLLAR, "\\$")
  )
    .replace(/\s+([,.;:!?%)])/g, "$1")
    .replace(/\(\s+/g, "(")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return flat.slice(0, words).join(" ") + (flat.length > words ? "..." : "");
}
