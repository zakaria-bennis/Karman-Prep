/**
 * Calls `fit` when the words of `line` got another room: `column` became wider or narrower, or the reading size
 * changed. Its height changes by the fitting itself, and in Safari two fits can differ by a hair: a formula that
 * just about filled its line jumped to and fro without end, at every frame (2027-01-01).
 */
export function watchRoom(column: HTMLElement, line: HTMLElement, fit: () => void): () => void {
  if (typeof ResizeObserver === "undefined") return () => undefined;
  const room = () => `${column.clientWidth} ${getComputedStyle(line).fontSize}`;
  let fittedTo = room();
  const observer = new ResizeObserver(() => {
    if (room() === fittedTo) return;
    fittedTo = room();
    fit();
  });
  observer.observe(column);
  return () => observer.disconnect();
}
