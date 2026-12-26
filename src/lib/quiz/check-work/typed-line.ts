// A line of math as a student types it to put a misread one right: 3/4, x^2, sqrt(5). Pure.

/** What stands in the brackets that open at `at`, and where they close. */
function inside(s: string, at: number, open: string, close: string): [string, number] | null {
  let deep = 0;
  for (let i = at; i < s.length; i++) {
    if (s[i] === open) deep++;
    else if (s[i] === close && --deep === 0) return [s.slice(at + 1, i), i + 1];
  }
  return null;
}

const plainOne = (s: string) => (/^[\w.]+$/.test(s) ? s : `(${s})`);

export function toTyped(latex: string): string {
  let s = latex.replace(/\\(left|right|,|;|!|:)(?![a-zA-Z])/g, "").replace(/\\[dt]frac/g, "\\frac");
  for (let i = s.indexOf("\\frac"); i >= 0; i = s.indexOf("\\frac")) {
    const top = inside(s, i + 5, "{", "}");
    const low = top && inside(s, top[1], "{", "}");
    if (!top || !low) break;
    s = `${s.slice(0, i)}${plainOne(top[0])}/${plainOne(low[0])}${s.slice(low[1])}`;
  }
  for (let i = s.indexOf("\\sqrt{"); i >= 0; i = s.indexOf("\\sqrt{")) {
    const under = inside(s, i + 5, "{", "}");
    if (!under) break;
    s = `${s.slice(0, i)}sqrt(${under[0]})${s.slice(under[1])}`;
  }
  return s
    .replace(/\^\{([^{}]*)\}/g, (_, p: string) => (/^\w$/.test(p) ? `^${p}` : `^(${p})`))
    .replace(/\\(cdot|times)\s*/g, "*")
    .replace(/\\div\s*/g, "/")
    .replace(/\\leq?(?![a-z])\s*/g, "<=")
    .replace(/\\geq?(?![a-z])\s*/g, ">=")
    .replace(/\\angle\s*/g, "angle ")
    .replace(/\^\\circ|\^\{\\circ\}/g, "°")
    .replace(/\\([a-zA-Z]+)\s*/g, "$1")
    .replace(/[{}]/g, "")
    .trim();
}

export function fromTyped(text: string): string {
  let s = text.trim().replace(/−/g, "-").replace(/≤/g, "<=").replace(/≥/g, ">=");
  for (let i = s.indexOf("sqrt("); i >= 0; i = s.indexOf("sqrt(")) {
    const under = inside(s, i + 4, "(", ")");
    if (!under) break;
    s = `${s.slice(0, i)}\\sqrt{${under[0]}}${s.slice(under[1])}`;
  }
  for (let i = s.indexOf("^("); i >= 0; i = s.indexOf("^(")) {
    const up = inside(s, i + 1, "(", ")");
    if (!up) break;
    s = `${s.slice(0, i)}^{${up[0]}}${s.slice(up[1])}`;
  }
  return s
    .replace(/(?<![\w.)}])(\w+|\d+\.\d+)\/(\w+|\d+\.\d+)(?![\w.({])/g, "\\frac{$1}{$2}")
    .replace(/\^(\d{2,})/g, "^{$1}")
    .replace(/<=/g, "\\le ")
    .replace(/>=/g, "\\ge ")
    .replace(/\*/g, "\\cdot ")
    .replace(/°/g, "^\\circ")
    .replace(/\bangle\s+(?=[A-Z])/g, "\\angle ")
    .replace(/(?<![\\a-zA-Z])(pi|sin|cos|tan)(?![a-zA-Z])/g, "\\$1 ");
}
