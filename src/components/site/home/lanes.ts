/*
 * Where the birds of the home page's opening may fly (founder's review, 2027-01-01: none through the headline or the
 * button). The sky over the words or the valley under them, whichever has the room; and whoever still comes near a
 * word is gone before it gets there.
 */

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Lane {
  top: number;
  bottom: number;
}

/** The menu's words end here, in px; the least a lane may be; how near a word a bird may fly, and from where it fades. */
const MENU = 84;
const ROOM = 120;
const NEAR = 8;
const FADE = 46;

/** The lanes clear of all the words, the sky first. `words` are in the canvas's own px. */
export function lanes(H: number, words: Box[]): Lane[] {
  if (!words.length) return [{ top: MENU, bottom: H * 0.5 }];
  const over = { top: MENU, bottom: Math.min(...words.map((w) => w.top)) - NEAR };
  const under = { top: Math.max(...words.map((w) => w.bottom)) + NEAR, bottom: H * 0.94 };
  const size = (l: Lane) => l.bottom - l.top;
  const all = [over, under].filter((l) => size(l) >= ROOM);
  return all.length ? all : [size(over) > size(under) ? over : under];
}

/** How much of a bird shows at (x, y), `half` its wingspan across: 1 away from the words, 0 beside one. */
export function clear(x: number, y: number, half: number, words: Box[]): number {
  let off = Infinity;
  for (const w of words)
    off = Math.min(
      off,
      Math.hypot(Math.max(w.left - x, x - w.right, 0), Math.max(w.top - y, y - w.bottom, 0))
    );
  const t = Math.min(1, Math.max(0, (off - half - NEAR) / FADE));
  return t * t * (3 - 2 * t);
}
