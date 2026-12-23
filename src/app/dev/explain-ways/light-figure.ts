// The graph's bars and the table's rows a part of the explanation reads stay bright; the rest step back.
// Null while the figure is not drawn yet. Only data attributes are added to the figure as the product draws it, and a number over each lit bar.
import type { Bar } from "./content";

const SVG = "http://www.w3.org/2000/svg";

export function lightFigure(
  shell: ParentNode,
  {
    bars,
    rows,
    bad,
    values,
  }: { bars?: Bar[]; rows?: number[]; bad: boolean; values: Record<string, number[]> }
): (() => void) | null {
  const figure = shell.querySelector("[data-ink-figure]");
  if (!figure) return null;
  const added: Element[] = [];
  const marked: Element[] = [];
  const mark = (el: Element, on: boolean) => {
    el.setAttribute("data-way-light", on ? (bad ? "bad" : "good") : "off");
    marked.push(el);
  };
  if (bars)
    for (const series of Object.keys(values))
      figure
        .querySelectorAll<SVGRectElement>(`rect[data-part="${series}"]:not([data-underlay])`)
        .forEach((rect, i) => {
          const on = bars.includes(`${series}:${i}` as Bar);
          mark(rect, on);
          if (!on) return;
          const box = rect.getBBox();
          const text = document.createElementNS(SVG, "text");
          text.textContent = String(values[series][i]);
          text.setAttribute("x", String(box.x + box.width / 2));
          text.setAttribute("y", String(box.y - 6));
          text.setAttribute("data-way-number", bad ? "bad" : "good");
          rect.parentNode?.append(text);
          added.push(text);
        });
  if (rows) figure.querySelectorAll("tbody tr").forEach((tr, i) => mark(tr, rows.includes(i)));
  if (!marked.length) return null;
  return () => {
    added.forEach((el) => el.remove());
    marked.forEach((el) => el.removeAttribute("data-way-light"));
  };
}
