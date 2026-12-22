// A line of the calculator's math as it is typed: what the line holds after each key. A command goes in
// whole ("\le", "\frac{1}{2}"), so the line can be read at every moment, and what a bracket or an
// exponent holds goes in with it.
export function keystrokes(latex: string): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < latex.length) {
    let end = i + 1;
    if (latex[i] === "\\") while (/[a-zA-Z]/.test(latex[end] ?? "")) end++;
    // "\left(" ... "\right)" goes in as one: half a bracket cannot be drawn
    if (latex.startsWith("\\left", i)) {
      let depth = 0;
      const pair = /\\(left|right)(?![a-zA-Z])/g;
      pair.lastIndex = i;
      for (let m = pair.exec(latex); m; m = pair.exec(latex)) {
        depth += m[1] === "left" ? 1 : -1;
        if (depth === 0) {
          end = pair.lastIndex + 1;
          break;
        }
      }
    }
    // the groups that belong to it: {..}, [..] after a command, and what follows ^ or _
    for (;;) {
      const open = latex[end];
      const script = open === "^" || open === "_";
      const from = script ? end + 1 : end;
      const root = latex[from] === "[" && latex.slice(i, end) === "\\sqrt";
      if (latex[from] === "{" || root) {
        let depth = 0;
        let k = from;
        for (; k < latex.length; k++) {
          if (latex[k] === "{" || latex[k] === "[") depth++;
          else if ((latex[k] === "}" || latex[k] === "]") && --depth === 0) break;
        }
        end = k + 1;
      } else if (script) end = from + 1;
      else break;
    }
    out.push(latex.slice(0, end));
    i = end;
  }
  return out.filter((s, k) => k === 0 || s.trim() !== out[k - 1].trim());
}
