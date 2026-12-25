// Where each card of the Rewards carousel stands (CardCarousel.tsx): round a drum seen from the front and a little
// above, wider than it is deep, with the card in front brought closer still. Distances are in CSS pixels.

/** How far away the drum is seen from. The style's `perspective` is the same number. */
export const FAR = 720;

export interface Drum {
  /** One card's width. */
  card: number;
  /** Half the drum's width, and how far its sides go back. */
  wide: number;
  deep: number;
  /** The turn from one card to the next, in radians. */
  step: number;
  /** How far the card in front moves when the drum turns by one card. */
  gap: number;
}

/** The turn at which a card has gone round the side. */
const EDGE = 1.36;
/** How much closer the card in front comes. */
const CLOSER = 1.45;

/** The drum that fills a place this wide with cards this wide. */
export function drum(width: number, cardWidth: number): Drum {
  const card = Math.max(1, cardWidth);
  const half = Math.max(width, card * 2) / 2;
  const deep = Math.min(480, half * 1.3);
  const back = deep * (1 - Math.cos(EDGE)) + card * CLOSER;
  const wide = ((half - card * 0.1) / Math.sin(EDGE)) * ((FAR + back) / FAR);
  const step = Math.min(0.62, (card * 1.06) / wide);
  return { card, wide, deep, step, gap: wide * step };
}

/** How many cards card `i` stands from the front, the short way round when `n` cards go all the way round. */
export function offset(i: number, pos: number, n: number): number {
  if (!n) return i - pos;
  const d = (((i - pos) % n) + n) % n;
  return d > n / 2 ? d - n : d;
}

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Where the card `d` cards from the front stands; null once it has gone round the side. */
export function spot(d: number, { card, wide, deep, step }: Drum) {
  const a = d * step;
  if (Math.abs(a) > EDGE + step) return null;
  const near = Math.exp(-((d / 0.98) ** 2));
  const round = deep * (1 - Math.cos(a));
  const z = 0 - round - card * CLOSER * (1 - near);
  // the card in front stands clear of the two beside it
  const aside = Math.sign(d) * card * 0.14 * (1 - near);
  return {
    x: wide * Math.sin(a) + aside * Math.cos(a),
    y: 0 - round * 0.1,
    z,
    turn: a * 52,
    /** Fades as it goes round the side. */
    seen: 1 - smooth((Math.abs(a) - EDGE * 0.76) / (EDGE * 0.24)),
    /** The light falls on the front of the drum. */
    shade: 0.66 * (1 - near) * (0.32 + 0.68 * (Math.abs(a) / EDGE)),
    order: Math.round(1000 + z),
  };
}
