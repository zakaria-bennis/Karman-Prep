// Karman's app icon (founder's pick, 2026-12-23): the logo's own fox at dusk, flat, leaning in from the bottom
// right corner and looking up. His place, size and tilt follow the Finch app's icon, which the founder asked
// for. The sky stays empty: no stars. It is the picture on a phone's home screen and in app lists. The browser
// tab keeps the fox's head alone (foxSvg in logo.ts; founder, 2026-12-17). The PNG files are written by
// scripts/design/brand-icons.mts.

import { FOX_END, FOX_FACE, FOX_NOSE, FOX_SMILE, LOGO_TONES } from "./logo";

/** He looks up, so his ears are seen at a slant: 0.61 of their length, on a base almost as wide. This is the
 *  left ear's, held at the middle of its base; the right one is its mirror image. */
const EAR_SLANT = earSlant(0.61, 0.94);

function earSlant(length: number, width: number): string {
  const [bx, by] = [22, -14]; // along the ear's base
  const [tx, ty] = [-15, -31]; // from the middle of the base to the tip
  const [mx, my] = [-19, -49]; // the middle of the base
  const det = bx * ty - tx * by;
  const a = (width * bx * ty - length * tx * by) / det;
  const b = (width * by * ty - length * ty * by) / det;
  const c = (length * tx * bx - width * bx * tx) / det;
  const d = (length * ty * bx - width * by * tx) / det;
  const at = [a, b, c, d, mx - a * mx - c * my, my - b * mx - d * my];
  return `matrix(${at.map((n) => n.toFixed(4)).join(" ")})`;
}

const FACE = FOX_FACE.replace('data-part="ear1"', `transform="${EAR_SLANT}"`).replace(
  'data-part="ear2"',
  `transform="scale(-1 1) ${EAR_SLANT} scale(-1 1)"`
);
/** His blush, in the logo's color and places, as pills (founder, 2026-12-23). */
const BLUSH = [-27, 27]
  .map(
    (x) =>
      `<rect x="${x - 6.2}" y="-19.2" width="12.4" height="6.6" rx="3.3" fill="#F28B7E" opacity=".55"/>`
  )
  .join("");
/** His back, behind his head: he fills the corner, with no sky to his right. */
const BACK = `<path d="M28 -44L31 -64L70 -64L70 50L0 50L0 0Z" fill="#B86F18"/>`;
/** In his own shaded orange, it joins his ears to his head, where the sky would show through. */
const CROWN = `<path d="M-30 -42L-8 -56L0 -58L8 -56L30 -42L40 -32L0 -20L-40 -32Z" fill="#CC8020" stroke="#CC8020" stroke-width="1.2" stroke-linejoin="round"/>`;
/** Over the seams of his white facets, which show as hairlines at this size. */
const SEAMS = `<path d="M-16 -14L0 8L16 -14" fill="none" stroke="#FFF8EE"/>`;

/** How the icon's square is cut: "round" for a place that shows it as it is, "square" for the systems that
 *  round the corners themselves (Apple's home screen, Android's maskable icons). */
export type IconShape = "round" | "square";

/** The app icon on a 100 by 100 frame. `id` names this copy's sky and cut: letters, digits, "-" and "_"
 *  only. */
export function iconMarkup({ id, shape = "round" }: { id: string; shape?: IconShape }): string {
  return (
    `<linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1D2C52"/><stop offset=".5" stop-color="#586C98"/><stop offset="1" stop-color="#D9B9A2"/></linearGradient>` +
    `<clipPath id="${id}-cut"><rect width="100" height="100" rx="${shape === "round" ? 22.5 : 0}"/></clipPath>` +
    `<g clip-path="url(#${id}-cut)"><rect width="100" height="100" fill="url(#${id}-sky)"/>` +
    `<g transform="translate(57 63) rotate(14) scale(1.27) translate(0 28)" style="--kl-tip:${LOGO_TONES.dark.tip}">` +
    `${BACK}${CROWN}${FACE}${SEAMS}${BLUSH}${FOX_NOSE}${FOX_SMILE}${FOX_END}</g></g>`
  );
}

/** The app icon as a whole SVG document. */
export function iconSvg(shape?: IconShape): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${iconMarkup({ id: "ki", shape })}</svg>`;
}
