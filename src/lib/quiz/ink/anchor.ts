import type { InkAnchor, InkPoint, InkStroke } from "./types";

/** Live positions of anchor targets, in pane-content pixels. */
export interface AnchorLayout {
  /** Figure origin plus pixels per unit: a viewBox unit, or a hundredth of what an engine figure
   *  draws, whose viewBox changes with the pane's width. */
  figure(id: string): { left: number; top: number; scaleX: number; scaleY: number } | null;
  /** The character's box origin and the font size (px per em) at that character. */
  char(blockId: string, offset: number): { left: number; top: number; em: number } | null;
  choice(letter: string): { left: number; top: number; em: number } | null;
  block(blockId: string): { left: number; top: number; em: number } | null;
  /** How wide the pane is now. */
  width?: number;
}

/** What the pointer started on. It decides the anchor of the whole stroke. */
export type AnchorHit = InkAnchor;

type Frame = { left: number; top: number; sx: number; sy: number };

/** Where an anchor is on screen now, and how large its units are. */
export function frameFor(anchor: InkAnchor, layout: AnchorLayout): Frame | null {
  switch (anchor.kind) {
    case "figure": {
      const f = layout.figure(anchor.figureId);
      return f && { left: f.left, top: f.top, sx: f.scaleX, sy: f.scaleY };
    }
    case "text": {
      const c = layout.char(anchor.blockId, anchor.charOffset);
      return c && { left: c.left, top: c.top, sx: c.em, sy: c.em };
    }
    case "choice": {
      const c = layout.choice(anchor.letter);
      return c && { left: c.left, top: c.top, sx: c.em, sy: c.em };
    }
    case "block": {
      const b = layout.block(anchor.blockId);
      return b && { left: b.left, top: b.top, sx: b.em, sy: b.em };
    }
  }
}

/** Converts pane points into the anchor's own units: the figure's own units for figures, em elsewhere.
 *  A stroke is kept only against something that can be found on screen now: when what the pointer
 *  started on cannot (a text anchor's character, say), the stroke is attached to that text's block,
 *  then to `fallback` (the pane itself), so it is never stored against nothing and lost on lift. */
export function toAnchored(
  hit: AnchorHit,
  layout: AnchorLayout,
  panePoints: InkPoint[],
  fallback?: InkAnchor
): { anchor: InkAnchor; points: InkPoint[] } {
  const tries: InkAnchor[] = [hit];
  if (hit.kind === "text") tries.push({ kind: "block", blockId: hit.blockId });
  if (fallback) tries.push(fallback);
  const found = tries
    .map((a) => ({ a, f: frameFor(a, layout) }))
    .find((t): t is { a: InkAnchor; f: Frame } => t.f !== null);
  const anchor = found?.a ?? hit;
  const f = found?.f ?? { left: 0, top: 0, sx: 1, sy: 1 };
  return {
    anchor,
    points: panePoints.map((p) => ({
      x: (p.x - f.left) / f.sx,
      y: (p.y - f.top) / f.sy,
      ...(p.p === undefined ? {} : { p: p.p }),
    })),
  };
}

/** Ink stops this short of a narrowed pane's right edge. */
const EDGE = 14;

type Place = { move(p: { x: number; y: number }): { x: number; y: number }; scale: number };

/** Where a stored stroke goes in the current layout, or null when its anchor is gone. In a pane narrower
 *  than the one it was drawn in (the explanation came in beside it), a stroke that would run out of the
 *  pane is made smaller from its left end, and one that begins too near the edge for that is moved in
 *  first, so no mark is cut off or lost. As soon as there is room again it is as it was drawn. */
export function placeOf(stroke: InkStroke, layout: AnchorLayout): Place | null {
  const f = frameFor(stroke.anchor, layout);
  if (!f) return null;
  const plain = (p: { x: number; y: number }) => ({
    x: f.left + p.x * f.sx,
    y: f.top + p.y * f.sy,
  });
  const as = { move: plain, scale: f.sx };
  if (!stroke.wide || !layout.width || layout.width >= stroke.wide) return as;
  const at = stroke.points.map(plain);
  const left = at.reduce((m, p) => Math.min(m, p.x), Infinity);
  const right = at.reduce((m, p) => Math.max(m, p.x), -Infinity);
  const edge = layout.width - EDGE;
  if (right <= edge || right <= left) return as;
  const long = right - left;
  const start = edge - left >= long / 2 ? left : Math.max(EDGE, edge - long);
  const k = Math.min(1, (edge - start) / long);
  if (k <= 0) return as;
  const top = at.reduce((m, p) => Math.min(m, p.y), Infinity);
  const bottom = at.reduce((m, p) => Math.max(m, p.y), -Infinity);
  const middle = (top + bottom) / 2;
  return {
    move: (p) => {
      const q = plain(p);
      return { x: start + (q.x - left) * k, y: middle + (q.y - middle) * k };
    },
    scale: f.sx * k,
  };
}

/** Places a stored stroke in the current layout, or null when its anchor is gone. */
export function toPane(stroke: InkStroke, layout: AnchorLayout): { x: number; y: number }[] | null {
  const place = placeOf(stroke, layout);
  return place && stroke.points.map(place.move);
}
