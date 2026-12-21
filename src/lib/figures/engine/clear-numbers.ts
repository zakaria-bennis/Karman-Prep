/**
 * Keeps lines and curves off an axis's numbers. The axes set every number at its usual place, below
 * the x-axis or left of the y-axis, before anything is graphed; a graph can then run straight through
 * one. This moves each such number to the nearest clear spot beside its own tick: slid a little along
 * the axis, or on the axis's other side, and never nearer to another tick than to its own. A number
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
const OTHER_SIDE = 7;
/** The furthest a number slides from its tick (px), and as a share of the way to the next one. */
const MAX_SLIDE = 16;
const SLIDE_SHARE = 0.42;
/** The furthest a number stands off its axis, past its usual place (px). */
const MAX_OUT = 26;

const grow = ([l, r, t, b]: Rect, g: number): Rect => [l - g, r + g, t - g, b + g];

/** Every spot a number may take, the nearest to its usual one first. */
function spots({ label, axis, at: [X, Y], pitch }: AxisNumber): Spot[] {
  const out: { spot: Spot; cost: number }[] = [];
  const add = (x: number, y: number, anchor: Spot["anchor"], cost: number) =>
    out.push({ spot: { x, y, anchor }, cost });
  // Where a number starts on the axis's other side, and the origin's label at any corner.
  const clear = (HOUSE.tickLength + HOUSE.labelOffset) / 2;
  const below = Y + HOUSE.tickLength / 2 + HOUSE.font;
  if (axis === "origin") {
    for (let out = 0; out <= MAX_OUT; out++) {
      for (let down = 0; down <= MAX_OUT; down++) {
        const far = out + down;
        add(X - clear - out, below + down, "end", far);
        add(X + clear + out, below + down, "start", far + 1);
        add(X - clear - out, Y - clear - down, "end", far + 2);
        add(X + clear + out, Y - clear - down, "start", far + 3);
      }
    }
  } else if (axis === "name") {
    for (let dx = -MAX_SLIDE; dx <= MAX_SLIDE; dx++) {
      for (let dy = -MAX_SLIDE; dy <= MAX_SLIDE; dy++) {
        add(label.x + dx, label.y + dy, label.anchor, Math.hypot(dx, dy));
      }
    }
  } else {
    const reach = Math.min(MAX_SLIDE, pitch * SLIDE_SHARE);
    for (let d = -Math.floor(reach); d <= reach; d++) {
      for (let away = 0; away <= MAX_OUT; away++) {
        const cost = Math.abs(d) + 1.5 * away;
        if (axis === "x") {
          add(label.x + d, label.y + away, "middle", cost);
          add(label.x + d, Y - clear - away, "middle", OTHER_SIDE + cost);
        } else {
          add(label.x - away, label.y + d, "end", cost);
          add(X + clear + away, label.y + d, "start", OTHER_SIDE + cost);
        }
      }
    }
  }
  return out.sort((a, b) => a.cost - b.cost).map((o) => o.spot);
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
  const crossed = (n: AxisNumber, t: TextItem, line: number) => {
    // A name's box is roomier than its letter, and it sits close to its own axis.
    const b = grow(numberBox(t), n.axis === "name" ? line - NAME_SLACK : line);
    return segs.some((s) => segHitsRect(s, b));
  };
  const free = (n: AxisNumber, s: Spot, room: (typeof TIERS)[number], but?: TextItem) => {
    const t = { ...n.label, ...s };
    const [l, r, top, bottom] = textBox(t);
    if (l < 0 || r > box.width || top < 0 || bottom > box.height) return false;
    if (crossed(n, t, room.line)) return false;
    return texts.every((o) => {
      if (o === n.label || o === but) return true;
      const [w, h] = textOverlap(t, o);
      return w <= -room.text || h <= -room.text;
    });
  };
  const place = (n: AxisNumber, but?: TextItem): boolean => {
    const all = spots(n);
    for (const room of TIERS) {
      const spot = all.find((s) => free(n, s, room, but));
      if (spot) {
        Object.assign(n.label, spot);
        return true;
      }
    }
    return false;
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
