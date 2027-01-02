// The arrow keys inside a grid of buttons (the days and the times of Schedule): Tab comes to the grid once, and the
// arrows walk in it. What cannot be pressed is stepped over.

/** The button a key leads to from `from`, or null when the key is not one of these or nothing is there. */
export function arrowTo(all: HTMLButtonElement[], from: Element | null, key: string) {
  const at = all.indexOf(from as HTMLButtonElement);
  const open = (b: HTMLButtonElement) => !b.disabled;
  if (at < 0) return null;
  const on = all.slice(at + 1).filter(open);
  const back = all.slice(0, at).filter(open).reverse();
  const inColumn = (b: HTMLButtonElement) =>
    Math.abs(b.getBoundingClientRect().left - all[at].getBoundingClientRect().left) < 2;
  if (key === "ArrowRight") return on[0] ?? null;
  if (key === "ArrowLeft") return back[0] ?? null;
  if (key === "ArrowDown") return on.find(inColumn) ?? null;
  if (key === "ArrowUp") return back.find(inColumn) ?? null;
  if (key === "Home") return back[back.length - 1] ?? null;
  if (key === "End") return on[on.length - 1] ?? null;
  return null;
}
