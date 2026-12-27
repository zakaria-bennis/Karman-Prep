// The figure engine draws every shape in the same tall frame, which leaves a wide band of nothing above and
// below a low one. In an explanation the picture sits between two paragraphs, so the band is cut away: the
// same cut for every stage, or the figure would jump as it builds. Width is left alone, so nothing is
// drawn larger or smaller.
import { useEffect, type RefObject } from "react";

const ROOM = 8;

export function useCloseCrop(box: RefObject<HTMLElement | null>, count: number) {
  useEffect(() => {
    const root = box.current;
    if (!root) return;
    // what each drawing was cut to: one drawn again (the engine lays out to the width it finds) is cut again
    const cut = new WeakMap<SVGSVGElement, string>();
    const crop = () => {
      const all = [...root.querySelectorAll<SVGSVGElement>("[data-explanation-figure] svg")];
      if (all.length < count || typeof all[0]?.getBBox !== "function") return;
      if (all.every((svg) => cut.get(svg) === svg.getAttribute("viewBox"))) return;
      const drawn = all.map((svg) => {
        const [x, , width] = (svg.getAttribute("viewBox") ?? "").split(/\s+/).map(Number);
        return { svg, x, width, ink: svg.getBBox() };
      });
      if (drawn.some((d) => !d.width || !d.ink.height)) return;
      const top = Math.max(0, Math.floor(Math.min(...drawn.map((d) => d.ink.y)) - ROOM));
      const end = Math.ceil(Math.max(...drawn.map((d) => d.ink.y + d.ink.height)) + ROOM);
      for (const { svg, x, width } of drawn) {
        const box = `${x} ${top} ${width} ${end - top}`;
        cut.set(svg, box);
        svg.setAttribute("viewBox", box);
      }
    };
    crop();
    const seen = new MutationObserver(crop);
    seen.observe(root, { childList: true, subtree: true, attributeFilter: ["viewBox"] });
    return () => seen.disconnect();
  }, [box, count]);
}
