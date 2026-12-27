// Where each card of the Rewards carousel stands (CardCarousel.tsx): side by side round a flat oval, seen from the
// front. The oval is wider than it is deep, and every card takes the same length of it and is turned the way the oval
// runs there, so no card covers its neighbor (founder, 2026-12-24: "an ovular carousel ... not overlapping each other
// too heavily, and not popping out a little too much"). Distances are in CSS pixels.

/** How far away the oval is seen from. The style's `perspective` is the same number. */
export const FAR = 820;
/** The oval's depth against its width. */
const FLAT = 0.66;
/** One card's length of the oval, in card widths: the card and the air beside it. */
const ROOM = 1.04;
/** How much closer the card in front comes, in card widths. */
const CLOSER = 0.5;
/** A card starts to fade at the first turn and is gone at the second, in radians. */
const FADE = [1.0, 1.36] as const;

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

export interface Oval {
  /** One card's width. */
  card: number;
  /** Half the oval's width, and how far back its sides are. */
  wide: number;
  deep: number;
  /** How far the card in front moves when the carousel turns by one card. */
  gap: number;
  /** The place on the oval, as an angle, after each small length of it. */
  along: number[];
  /** How many cards fit from the front to where they start to fade. */
  reach: number;
}

/** Small lengths in one card's place. */
const FINE = 24;
/** The way the oval runs at an angle on it. */
const turnAt = (t: number, wide: number, deep: number) =>
  Math.atan2(deep * Math.sin(t), wide * Math.cos(t));

/** The oval that fills a place this wide with cards this wide. */
export function oval(width: number, cardWidth: number): Oval {
  const card = Math.max(1, cardWidth);
  const half = Math.max(width, card * 2) / 2;
  // the side of the oval, further away than its front, ends at the side of its place
  const wide = half / (1 - (half * FLAT * 0.8) / FAR);
  const deep = wide * FLAT;
  const gap = card * ROOM;
  const along = [0];
  let t = 0;
  while (t < Math.PI / 2 && along.length < 4000) {
    t += gap / FINE / Math.hypot(wide * Math.cos(t), deep * Math.sin(t));
    along.push(Math.min(t, Math.PI / 2));
  }
  const fades = along.findIndex((a) => turnAt(a, wide, deep) > FADE[0]);
  return { card, wide, deep, gap, along, reach: Math.max(1, Math.floor(fades / FINE)) };
}

/** How many cards card `i` stands from the front, the short way round when `n` cards go all the way round. */
export function offset(i: number, pos: number, n: number): number {
  if (!n) return i - pos;
  const d = (((i - pos) % n) + n) % n;
  return d > n / 2 ? d - n : d;
}

/** Where the card `d` cards from the front stands; null once it has gone round the side. */
export function spot(d: number, { card, wide, deep, along }: Oval) {
  const at = Math.abs(d) * FINE;
  const i = Math.floor(at);
  if (i + 1 >= along.length) return null;
  const t = Math.sign(d) * (along[i] + (along[i + 1] - along[i]) * (at - i));
  const turn = turnAt(t, wide, deep);
  const near = Math.exp(-((d / 1.15) ** 2));
  const z = 0 - deep * (1 - Math.cos(t)) - card * CLOSER * (1 - near);
  return {
    x: wide * Math.sin(t),
    y: 0 - deep * (1 - Math.cos(t)) * 0.06,
    z,
    turn: (turn * 180) / Math.PI,
    seen: 1 - smooth((Math.abs(turn) - FADE[0]) / (FADE[1] - FADE[0])),
    /** The light falls on the front of the oval. */
    shade: 0.5 * (1 - near) * (0.35 + 0.65 * Math.min(1, Math.abs(turn))),
    order: Math.round(1000 + z),
  };
}
