// Where the tour's spotlight and card go (Tour.tsx). Pure: boxes in, boxes out, all in the window's
// own pixels.

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Size {
  w: number;
  h: number;
}
export interface Point {
  x: number;
  y: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

/** The spotlight around a target: a hair of air on each side, so it never reaches the item beside it. It ends
 *  at the menu's own edge (`within`): the closed rail cuts its rows off, and a row is wider than the rail. */
export function holeFor(
  r: { left: number; top: number; width: number; height: number },
  view: Size,
  within?: { left: number; top: number; right: number; bottom: number },
  pad = 2
): Box {
  const edge = within ?? { left: 0, top: 0, right: view.w, bottom: view.h };
  const x = Math.max(0, edge.left, r.left - pad);
  const y = Math.max(0, edge.top, r.top - pad);
  const right = Math.min(view.w, edge.right, r.left + r.width + pad);
  const bottom = Math.min(view.h, edge.bottom, r.top + r.height + pad);
  return { x, y, w: Math.max(0, right - x), h: Math.max(0, bottom - y) };
}

/** The card's top left corner: beside the spotlight, on the side with the most room that holds the
 *  whole card; in the middle of the window when there is no spotlight or no side has room. It is
 *  always `edge` inside the window, so it never causes sideways scroll. The page's `name`, at the top
 *  of the page, stays readable: a card that would lie on it stands under it instead. */
export function placeCard(
  hole: Box | null,
  card: Size,
  view: Size,
  name: Box | null = null,
  gap = 14,
  edge = 12
): Point {
  const maxX = view.w - card.w - edge;
  const maxY = view.h - card.h - edge;
  const center = {
    x: clamp((view.w - card.w) / 2, edge, maxX),
    y: clamp((view.h - card.h) / 2, edge, maxY),
  };
  if (!hole) return center;
  const midX = clamp(hole.x + hole.w / 2 - card.w / 2, edge, maxX);
  const midY = clamp(hole.y + hole.h / 2 - card.h / 2, edge, maxY);
  const sides = [
    {
      room: view.w - (hole.x + hole.w) - gap - edge,
      need: card.w,
      x: hole.x + hole.w + gap,
      y: midY,
    },
    { room: hole.x - gap - edge, need: card.w, x: hole.x - gap - card.w, y: midY },
    { room: hole.y - gap - edge, need: card.h, x: midX, y: hole.y - gap - card.h },
    {
      room: view.h - (hole.y + hole.h) - gap - edge,
      need: card.h,
      x: midX,
      y: hole.y + hole.h + gap,
    },
  ];
  const best = sides.filter((s) => s.room >= s.need).sort((a, b) => b.room - a.room)[0];
  const at = best ? { x: best.x, y: best.y } : center;
  const under = name ? name.y + name.h + edge : 0;
  const covers = name !== null && at.x < name.x + name.w && at.x + card.w > name.x && at.y < under;
  return covers && under <= maxY ? { x: at.x, y: under } : at;
}
