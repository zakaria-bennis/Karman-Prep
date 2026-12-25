/* The page a visitor drops through on the way into the museum (ride.ts), and comes up through on the way out (way.ts):
   a soft hole opens in it at one point of the screen while the page itself rushes past. */

/** A place on the screen, in pixels. */
export interface Point {
  x: number;
  y: number;
}

/** `page` is how much of it is there: 1 all, 0 none. */
export function hole(page: number, at: Point, wide: number, high: number) {
  const open = 1 - page;
  const far = Math.hypot(Math.max(at.x, wide - at.x), Math.max(at.y, high - at.y));
  const soft = far * 0.45;
  const edge = Math.pow(open, 1.3) * (far + soft);
  const cut = (inside: string, outside: string) =>
    `radial-gradient(circle at ${at.x.toFixed(0)}px ${at.y.toFixed(0)}px, ${inside} ${(edge - soft).toFixed(1)}px, ${outside} ${edge.toFixed(1)}px)`;
  return {
    /** How much larger the page is as it comes past the eyes. */
    scale: 1 + 1.7 * open * open,
    /** For what is seen through the hole, and for the page round it. */
    through: cut("#000", "transparent"),
    round: cut("transparent", "#000"),
  };
}
