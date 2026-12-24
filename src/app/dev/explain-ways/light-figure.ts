// The graph's bars and the table's rows a part of the explanation reads stay bright; the rest step back.
// Only data attributes are added to the figure as the product draws it, and a number over each lit bar.
import type { Bar, Stop } from "./types";

const SVG = "http://www.w3.org/2000/svg";

type Light = {
  bars?: Bar[];
  rows?: number[];
  cells?: Stop["cells"];
  bad: boolean;
  values: Record<string, number[]>;
};

/** Lights the figure, and again whenever the product redraws it, so a number never sits on an old bar. */
export function lightFigure(shell: Element, light: Light): () => void {
  if (!light.bars && !light.rows && !light.cells) return () => {};
  const watched = {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["x", "y", "width", "height"],
  };
  let undo: (() => void) | null = null;
  let frame = 0;
  const draw = () => {
    observer.disconnect();
    undo?.();
    undo = lightOnce(shell, light);
    observer.observe(shell, watched);
  };
  const observer = new MutationObserver((changes) => {
    const redrawn = changes.some(
      ({ target }) =>
        target instanceof Element &&
        (target.closest("[data-ink-figure]") || target.querySelector("[data-ink-figure]"))
    );
    if (!redrawn) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  });
  draw();
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    undo?.();
  };
}

function lightOnce(shell: Element, { bars, rows, cells, bad, values }: Light): (() => void) | null {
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
  if (cells)
    figure.querySelectorAll("tbody tr").forEach((tr, r) =>
      [...tr.children].forEach((cell, c) => {
        const tint = cells[`${r}:${c}`];
        if (!tint) return;
        cell.setAttribute("data-way-cell", String(tint));
        marked.push(cell);
      })
    );
  return () => {
    added.forEach((el) => el.remove());
    marked.forEach((el) => {
      el.removeAttribute("data-way-light");
      el.removeAttribute("data-way-cell");
    });
  };
}
