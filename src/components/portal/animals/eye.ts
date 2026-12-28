// The eye of an animal with fur: a great dark one with light in it, lids of its own fur above and below, and a smile that
// shuts it into an arc. Each animal says where it is, how large, and what color its lids are.
import { clamp, n } from "./solid";

export type EyePose = {
  lid: number;
  lean: number;
  low: number;
  smile: number;
  lookX: number;
  lookY: number;
  well: number;
};
const INK = "#24180F";

const color = (x: number, y: number, rx: number, ry: number, p: EyePose, i: Iris) => {
  const o = clamp(i.open),
    wide = 0.8 * (i.slit + (1 - i.slit) * o) * (0.55 + 0.45 * o),
    tall = 0.62 + 0.22 * o;
  return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx * 0.9)}" ry="${n(ry * 0.92)}" fill="${i.rim}"/><ellipse cx="${n(x)}" cy="${n(y + ry * 0.3)}" rx="${n(rx * 0.76)}" ry="${n(ry * 0.58)}" fill="${i.lit}"/><ellipse cx="${n(x + p.lookX * 0.9)}" cy="${n(y - p.lookY * 0.7)}" rx="${n(rx * wide)}" ry="${n(ry * tall)}" fill="${INK}"/>`;
};

/** The line of light along the lower lid of an eye that is full. */
export const full = (x: number, y: number, rx: number, ry: number, k: number) =>
  k > 0.03
    ? `<path d="M${n(x - rx * 0.86)} ${n(y + ry * 0.5)}Q${n(x)} ${n(y + ry * 1.36)} ${n(x + rx * 0.86)} ${n(y + ry * 0.5)}Q${n(x)} ${n(y + ry * 1.02)} ${n(x - rx * 0.86)} ${n(y + ry * 0.5)}Z" fill="#eaf6ff" opacity="${n(k * 0.85)}"/>`
    : "";

/** An eye with color round the pupil: the color at its rim, and lit from below; how far the pupil is open, 0 to 1; and how
 *  narrow it gets when it closes (0.2 a cat's slit, 1 round, as a wolf's and a tiger's). */
export type Iris = { rim: string; lit: string; open: number; slit: number };

/** `side`: -1 its left on our left, 1 the other. `turned`: how much of it still faces us, 0 to about 1. */
export function furEye(
  id: string,
  side: number,
  [x, y]: readonly [number, number, number],
  rx0: number,
  ry: number,
  turned: number,
  p: EyePose,
  [upper, lower, glow]: readonly [string, string, string],
  lashes = 0,
  iris?: Iris
): string {
  /** Two lashes at its outer corner, from (`at`) and as long as `k`; `lashes`: how long they are on this animal, 0 for none. */
  const lash = (at: number, cy: number, w: number, k: number) =>
    lashes
      ? `<path d="M${n(at)} ${n(cy)}l${n(side * w * 0.62 * turned * lashes)} ${n(-2.6 * k * lashes)}M${n(at - side * 2.4 * turned)} ${n(cy - 1.7)}l${n(side * w * 0.5 * turned * lashes)} ${n(-3.6 * k * lashes)}" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" fill="none"/>`
      : "";
  const rx = rx0 * turned,
    lid = clamp(p.lid);
  if (p.smile > 0.5) {
    const w = (rx0 + 0.6) * turned;
    return (
      `<path d="M${n(x - w)} ${n(y + 2.4)}Q${n(x)} ${n(y - ry - 0.4)} ${n(x + w)} ${n(y + 2.4)}" fill="none" stroke="${INK}" stroke-width="2.9" stroke-linecap="round"/>` +
      lash(x + side * w, y + 1.4, 5, 0.5)
    );
  }
  // on its way down a lid is round and lower at the outer corner: a flat one looks cross (`soft`: nothing open or shut)
  const ex = x + p.lookX * 1.5 * turned,
    ey = y - p.lookY * 1.3,
    up = ey - ry - 1 + lid * (ry * 2 + 0.4),
    soft = 4 * lid * (1 - lid),
    sl = (p.lean + 2 * soft) * side,
    q = rx + 2.4,
    lo = ey + ry + 1 - p.low * ry * 1.5,
    cut = ey + ry * 0.6,
    upY = Math.min(up, cut),
    bow = lid > 0.85 ? 3.8 : 1.2 - lid * 1.2 - 3.4 * soft;
  let s = `<clipPath id="${id}"><ellipse cx="${n(ex)}" cy="${n(ey)}" rx="${n(rx + 0.6)}" ry="${n(ry + 0.6)}"/></clipPath><g clip-path="url(#${id})"><ellipse cx="${n(ex)}" cy="${n(ey)}" rx="${n(rx)}" ry="${n(ry)}" fill="${INK}"/>${iris ? color(ex, ey, rx, ry, p, iris) : ""}<ellipse cx="${n(ex + p.lookX * 0.8)}" cy="${n(ey + ry * 0.68)}" rx="${n(rx * 0.74)}" ry="${n(ry * 0.4)}" fill="${glow}" opacity="${iris ? 0.3 : 0.8}"/>`;
  s +=
    `<circle cx="${n(ex + (rx0 * 0.34 + p.lookX * 1.6) * turned)}" cy="${n(ey - ry * 0.4 - p.lookY * 1.2)}" r="${n(ry * 0.31)}" fill="#fff"/><circle cx="${n(ex - (rx0 * 0.32 - p.lookX * 1.2) * turned)}" cy="${n(ey + ry * 0.36 - p.lookY)}" r="${n(ry * (0.15 + 0.08 * p.well))}" fill="#fff" opacity=".9"/>` +
    full(ex, ey, rx, ry, p.well);
  if (p.low > 0.03)
    s += `<path d="M${n(ex - q)} ${n(lo)}Q${n(ex)} ${n(lo - 2.6)} ${n(ex + q)} ${n(lo)}V${n(ey + ry + 4)}H${n(ex - q)}Z" fill="${lower}"/>`;
  if (lid > 0.02)
    s += `<path d="M${n(ex - q)} ${n(upY - sl)}Q${n(ex)} ${n(upY + bow)} ${n(ex + q)} ${n(upY + sl)}V${n(ey - ry - 4)}H${n(ex - q)}Z" fill="${upper}"/>`;
  s += "</g>";
  if (lid > 0.12) {
    const k = clamp((upY - ey) / ry, -1, 1),
      w = Math.max(lid > 0.85 ? rx * 0.92 : 0, rx * Math.sqrt(1 - k * k)) + 0.5;
    s += `<path d="M${n(ex - w)} ${n(upY - (sl * w) / q)}Q${n(ex)} ${n(upY + bow)} ${n(ex + w)} ${n(upY + (sl * w) / q)}" fill="none" stroke="${INK}" stroke-width="${n(lid > 0.85 ? 2.3 : 1.6)}" stroke-linecap="round"/>`;
  }
  const shut = clamp((upY - ey) / ry, -1, 1);
  return (
    s +
    lash(
      ex + side * rx * Math.max(0.72, Math.sqrt(1 - shut * shut) * 0.96),
      Math.max(ey - ry * 0.52, upY + sl * side * 0.8),
      5.4,
      lid > 0.7 ? -0.7 : 1
    )
  );
}
