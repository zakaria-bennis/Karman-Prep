/**
 * Keeps lines and curves off an axis's numbers. The axes set every number at its usual place, below
 * the x-axis or left of the y-axis, before anything is graphed; a graph can then run straight through
 * one. This moves each such number to the nearest clear spot beside its own tick: slid a little along
 * the axis, or on the axis's other side, and never nearer to another tick than to its own. A spot
 * with a line between the number and its tick is taken only where there is no other. A number
 * no line touches keeps its place, and one with no clear spot at all is left out, with an issue that
 * says so. An axis's one-letter name (x, y) moves the same way (founder, 2026-12-21: no line through
 * a number).
 */
import { HOUSE } from "./house";
import { numberBox, pathSegments, segHitsRect, textBox, textOverlap } from "./labels";
import type { AxisNumber, Box, Rect } from "./plane-axes";
import type { SceneIssue, SceneItem } from "./scene";

type TextItem = Extract<SceneItem, { t: "text" }>;
type Seg = [number, number, number, number];
type Spot = Pick<TextItem, "x" | "y" | "anchor">;

/** The least clear room (px) between a number's digits and the middle of a line. */
const ROOM = 2.5;
/** The room (px) a one-letter name's box already holds around the letter. */
const NAME_SLACK = 4.5;
/** What a spot must keep clear (px), the best first: `line` from a graph, `text` from other text. */
const TIERS = [
  { line: 4, text: 5 },
  { line: ROOM, text: 5 },
  { line: ROOM, text: 2 },
  { line: ROOM, text: 0 },
];
/** What moving to the axis's other side costs, as px of sliding. */
const OTHER_SIDE = 14;
/** A line this near its tick (px) runs through the tick, not between the tick and the number. */
const AT_TICK = 5;
/** The furthest a number slides from its tick (px), and as a share of the way to the next one. */
const MAX_SLIDE = 16;
const SLIDE_SHARE = 0.42;
/** So far (px) a number slides without looking out of place. */
const NEAR_SLIDE = 4;
/** The furthest a number stands off its axis, past its usual place (px). */
const MAX_OUT = 26;

const grow = ([l, r, t, b]: Rect, g: number): Rect => [l - g, r + g, t - g, b + g];

const overlap = (a: Rect, b: Rect) => a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3];
/** Could the segment touch the rect? A quick no for one that lies wholly to one side. */
const meets = ([x0, y0, x1, y1]: Seg, [l, r, t, b]: Rect) =>
  Math.min(x0, x1) <= r && Math.max(x0, x1) >= l && Math.min(y0, y1) <= b && Math.max(y0, y1) >= t;

/** A move from a number's usual place: along (or right) and away (or down), and on which side. */
type Move = { d: number; away: number; side: 0 | 1 | 2 | 3; cost: number };

/** Every move, the nearest first. Built once for each kind of number and reach. */
const moves = new Map<string, Move[]>();
function movesFor(axis: AxisNumber["axis"], reach: number): Move[] {
  const key = `${axis === "y" ? "x" : axis} ${reach}`;
  const known = moves.get(key);
  if (known) return known;
  const out: Move[] = [];
  if (axis === "origin") {
    for (let d = 0; d <= MAX_OUT; d++)
      for (let away = 0; away <= MAX_OUT; away++)
        for (const side of [0, 1, 2, 3] as const)
          out.push({ d, away, side, cost: d + away + side });
  } else if (axis === "name") {
    for (let d = -reach; d <= reach; d++)
      for (let away = -reach; away <= reach; away++)
        out.push({ d, away, side: 0, cost: Math.hypot(d, away) });
  } else {
    for (let d = -reach; d <= reach; d++)
      for (let away = 0; away <= MAX_OUT; away++) {
        // slid far along the axis, a number is read at the wrong grid line; farther out it still stands at its own
        const cost = Math.abs(d) + 2 * Math.max(0, Math.abs(d) - NEAR_SLIDE) + 1.5 * away;
        out.push({ d, away, side: 0, cost }, { d, away, side: 1, cost: OTHER_SIDE + cost });
      }
  }
  out.sort((p, q) => p.cost - q.cost);
  moves.set(key, out);
  return out;
}

/** The furthest number of whole px a number may slide along its axis. */
const reachOf = ({ axis, pitch }: AxisNumber) =>
  axis === "x" || axis === "y" ? Math.floor(Math.min(MAX_SLIDE, pitch * SLIDE_SHARE)) : MAX_SLIDE;

/** Where a move puts a number. */
function spotAt({ label, axis, at: [X, Y] }: AxisNumber, { d, away, side }: Move): Spot {
  // Where a number starts on the axis's other side, and the origin's label at any corner.
  const clear = (HOUSE.tickLength + HOUSE.labelOffset) / 2;
  if (axis === "name") return { x: label.x + d, y: label.y + away, anchor: label.anchor };
  if (axis === "origin") {
    // Corners in order: below left, below right, above left, above right.
    const right = side % 2 === 1;
    const below = side < 2;
    return {
      x: right ? X + clear + d : X - clear - d,
      y: below ? Y + HOUSE.tickLength / 2 + HOUSE.font + away : Y - clear - away,
      anchor: right ? "start" : "end",
    };
  }
  if (axis === "x") {
    return { x: label.x + d, y: side ? Y - clear - away : label.y + away, anchor: "middle" };
  }
  return side
    ? { x: X + clear + away, y: label.y + d, anchor: "start" }
    : { x: label.x - away, y: label.y + d, anchor: "end" };
}

/** Does the line piece run between a tick and the middle of its number? */
function between([x0, y0, x1, y1]: Seg, [X, Y]: [number, number], [l, r, t, b]: Rect): boolean {
  const [dx, dy] = [(l + r) / 2 - X, (t + b) / 2 - Y];
  const [ex, ey] = [x1 - x0, y1 - y0];
  const turn = dx * ey - dy * ex;
  if (Math.abs(turn) < 1e-9) return false;
  const u = ((x0 - X) * ey - (y0 - Y) * ex) / turn;
  const v = ((x0 - X) * dy - (y0 - Y) * dx) / turn;
  return u < 1 && u * Math.hypot(dx, dy) > AT_TICK && v >= 0 && v <= 1;
}

/** Pieces of lines by where they are, so a spot is tried only against what is drawn there. */
const CELL = 24;
function pieceMap(segs: Seg[]): (b: Rect) => boolean {
  const cells = new Map<number, Seg[]>();
  const cell = (v: number) => Math.floor(v / CELL);
  const key = (cx: number, cy: number) => cx * 4096 + cy;
  for (const s of segs) {
    const [x0, y0, x1, y1] = s;
    for (let cx = cell(Math.min(x0, x1)); cx <= cell(Math.max(x0, x1)); cx++)
      for (let cy = cell(Math.min(y0, y1)); cy <= cell(Math.max(y0, y1)); cy++) {
        const own = cells.get(key(cx, cy));
        if (own) own.push(s);
        else cells.set(key(cx, cy), [s]);
      }
  }
  return (b) => {
    for (let cx = cell(b[0]); cx <= cell(b[1]); cx++)
      for (let cy = cell(b[2]); cy <= cell(b[3]); cy++)
        if (cells.get(key(cx, cy))?.some((s) => meets(s, b) && segHitsRect(s, b))) return true;
    return false;
  };
}

/**
 * Moves the numbers that a line runs through. `items` is everything drawn so far, the numbers
 * included; both are changed in place. Returns an issue for each number left out.
 */
export function clearNumbers(items: SceneItem[], numbers: AxisNumber[], box: Box): SceneIssue[] {
  const segs: Seg[] = items.flatMap((i) =>
    i.t === "path" && i.weight !== "grid" && i.stroke !== false ? pathSegments(i.d) : []
  );
  const texts = items.filter((i): i is TextItem => i.t === "text");
  const hit = pieceMap(segs);
  const crossed = (n: AxisNumber, t: TextItem, line: number) => {
    // A name's box is roomier than its letter, and it sits close to its own axis.
    const b = grow(numberBox(t), n.axis === "name" ? line - NAME_SLACK : line);
    return hit(b);
  };
  const cutOff = (n: AxisNumber, own: Rect) => {
    if (n.axis !== "x" && n.axis !== "y") return false;
    const [X, Y] = n.at;
    const reach: Rect = [
      Math.min(X, own[0]),
      Math.max(X, own[1]),
      Math.min(Y, own[2]),
      Math.max(Y, own[3]),
    ];
    // A line along the whole axis parts every number of a row from its tick; the row stays whole.
    const along = ([x0, y0, x1, y1]: Seg) => (n.axis === "x" ? y0 === y1 : x0 === x1);
    return segs.some((s) => meets(s, reach) && !along(s) && between(s, n.at, own));
  };
  const place = (n: AxisNumber, but?: TextItem): boolean => {
    const others = texts
      .filter((o) => o !== n.label && o !== but)
      .map((o) => ({ o, zone: grow(textBox(o), TIERS[0].text + 4) }));
    // One pass, the nearest spot first: the first that keeps the best room wins; else the nearest
    // that keeps the next best.
    const best: (Spot | undefined)[] = TIERS.map(() => undefined);
    let across: Spot | undefined;
    for (const move of movesFor(n.axis, reachOf(n))) {
      const s = spotAt(n, move);
      const t = { ...n.label, ...s };
      const own = textBox(t);
      const [l, r, top, bottom] = own;
      if (l < 0 || r > box.width || top < 0 || bottom > box.height) continue;
      if (crossed(n, t, ROOM)) continue;
      const gaps = others.filter((x) => overlap(own, x.zone)).map((x) => textOverlap(t, x.o));
      let wide: boolean | undefined;
      const k = TIERS.findIndex(
        (room, i) =>
          !best[i] &&
          gaps.every(([w, h]) => w <= -room.text || h <= -room.text) &&
          (room.line === ROOM || (wide ??= !crossed(n, t, room.line)))
      );
      if (k < 0) continue;
      if (cutOff(n, own)) {
        across ??= s;
        continue;
      }
      best[k] = s;
      if (k === 0) break;
    }
    const spot = best.find(Boolean) ?? across;
    if (spot) Object.assign(n.label, spot);
    return Boolean(spot);
  };
  // The room asked of a number where it stands is the least one: near is not crossed.
  const inTheWay = numbers.filter((n) => crossed(n, n.label, ROOM));
  const stuck = inTheWay.filter((n) => !place(n));
  // The origin's label can take any corner, so it gives way to a number with nowhere else to go.
  const origin = numbers.find((n) => n.axis === "origin");
  const left = stuck.filter((n) => {
    if (place(n)) return false;
    if (!origin || n === origin) return true;
    const was = [{ ...n.label }, { ...origin.label }];
    if (place(n, origin.label) && place(origin)) return false;
    Object.assign(n.label, was[0]);
    Object.assign(origin.label, was[1]);
    return true;
  });
  // No clear spot at all: the number is left out, its tick stays, and the axis's others give it
  // away. An axis keeps at least two numbers, and always its name.
  const issues: SceneIssue[] = [];
  for (const n of left) {
    const others = numbers.filter((o) => o.axis === n.axis && items.includes(o.label));
    if (n.axis === "name" || (n.axis !== "origin" && others.length < 3)) continue;
    items.splice(items.indexOf(n.label), 1);
    issues.push({
      code: "crowded_ticks",
      partId: "axis",
      detail: `"${n.label.text}" has no spot clear of the graph and was left out`,
    });
  }
  return issues;
}
