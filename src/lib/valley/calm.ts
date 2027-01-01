/*
 * How a place that never stops moving comes to rest (founder, 2026-12-31: "a default position for things that are
 * constantly moving"). Whoever asks for less motion while the water ripples does not get that one ripple for good:
 * everything that drifts slows down, the water settles and the camera stands, and then the picture melts into the one
 * chosen for resting (engine.ts, STILL_TIME). Let go, it sets off again slowly from that picture.
 */

/** Seconds to slow down, and to get going again. */
const SLOW = 1.5;

export class Calm {
  /** 0 while everything moves, 1 at rest. */
  at = 0;

  step(dt: number, hold: boolean) {
    this.at = Math.min(1, Math.max(0, this.at + (hold ? dt : -dt) / SLOW));
  }

  /** How fast what drifts goes, 0 to 1. */
  get pace(): number {
    const t = 1 - this.at;
    return t * t * (3 - 2 * t);
  }
}

let over: HTMLCanvasElement | null = null;

/** Lays what is on `canvas` over it, and melts it away in `ms`. Call it in the same breath as the drawing: the canvas
 *  forgets its picture after. `then` comes when the next may begin. */
export function melt(canvas: HTMLCanvasElement, ms: number, then: () => void = () => {}) {
  over?.remove();
  over = null;
  const copy = document.createElement("canvas");
  const g = canvas.parentElement && canvas.width ? copy.getContext?.("2d") : null;
  setTimeout(then, ms);
  if (!g || !copy.animate) return;
  copy.width = canvas.width;
  copy.height = canvas.height;
  copy.className = canvas.className;
  g.drawImage(canvas, 0, 0);
  canvas.after(copy);
  over = copy;
  const gone = () => {
    copy.remove();
    if (over === copy) over = null;
  };
  copy
    .animate({ opacity: [1, 0] }, { duration: ms, easing: "ease-in-out", fill: "forwards" })
    .finished.then(gone, gone);
}
