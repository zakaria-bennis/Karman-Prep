// Karman's app icon (founder's pick, 2026-12-23): the fox leaning in from the bottom right corner and
// looking up, flat, on a night sky. It is the picture on a phone's home screen and in app lists. The browser
// tab keeps the fox's head alone (foxSvg in logo.ts; founder, 2026-12-17). The PNG files are written by
// scripts/design/brand-icons.mts.

import { FOX_END, FOX_FACE, FOX_NOSE, LOGO_TONES } from "./logo";

const INK = "#24180F";
const STAR = "#FFE9B0";

/** His blush, in the logo's color and places, as pills (founder, 2026-12-23). */
const BLUSH = [-27, 27]
  .map(
    (x) =>
      `<rect x="${x - 6.2}" y="-19.2" width="12.4" height="6.6" rx="3.3" fill="#F28B7E" opacity=".55"/>`
  )
  .join("");
/** His mouth, open and happy. */
const MOUTH = "M-5.6 -8Q0 -5.6 5.6 -8Q5.9 .7 0 1Q-5.9 .7 -5.6 -8Z";
/** Behind him, in his own shaded orange: it joins his ears to his head, where the sky would show through. */
const BEHIND = "M-30 -42L-8 -56L0 -58L8 -56L30 -42L40 -32L0 -20L-40 -32Z";
/** Over the seams of his white facets, which show as hairlines at this size. */
const SEAMS = "M-16 -14L0 8L16 -14";

/** The logo's own fox; only his blush and his mouth are the icon's. */
const fox = (id: string) =>
  `<clipPath id="${id}-mouth"><path d="${MOUTH}"/></clipPath><path d="${BEHIND}" fill="#CC8020"/>${FOX_FACE}<path d="${SEAMS}" fill="none" stroke="#FFF8EE"/>${BLUSH}${FOX_NOSE}` +
  `<path d="${MOUTH}" fill="${INK}"/><ellipse cx="0" cy=".8" rx="4.2" ry="3.6" fill="#EE8478" clip-path="url(#${id}-mouth)"/>${FOX_END}`;

const star = (x: number, y: number, r: number) =>
  `<path transform="translate(${x} ${y}) scale(${r})" d="M0 -1Q.2 -.2 1 0Q.2 .2 0 1Q-.2 .2 -1 0Q-.2 -.2 0 -1Z" fill="${STAR}"/>`;
const dot = (x: number, y: number, r: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${STAR}"/>`;
/** Few and large, so they are still stars at the size of a phone's settings list. */
const STARS =
  star(16, 25, 9) + star(67, 14, 7.5) + dot(9, 10, 1.7) + dot(89, 14, 1.9) + dot(8, 43, 1.7);

/** How the icon's square is cut: "round" for a place that shows it as it is, "square" for the systems that
 *  round the corners themselves (Apple's home screen, Android's maskable icons). */
export type IconShape = "round" | "square";

/**
 * The app icon on a 100 by 100 frame. `id` names this copy's clips: letters, digits, "-" and "_" only.
 * `zoom` below 1 draws the picture smaller around the middle, for Android, which may cut the icon to a circle;
 * the sky still fills the frame.
 */
export function iconMarkup({
  id,
  shape = "round",
  zoom = 1,
}: {
  id: string;
  shape?: IconShape;
  zoom?: number;
}): string {
  return (
    `<linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B2450"/><stop offset="1" stop-color="#5B4A8C"/></linearGradient>` +
    `<clipPath id="${id}-cut"><rect width="100" height="100" rx="${shape === "round" ? 22.5 : 0}"/></clipPath>` +
    `<g clip-path="url(#${id}-cut)"><rect width="100" height="100" fill="url(#${id}-sky)"/>` +
    `<g transform="translate(50 50) scale(${zoom}) translate(-50 -50)">${STARS}<g transform="translate(57.5 65.5) rotate(13) scale(1.07) translate(0 28)" style="--kl-tip:${LOGO_TONES.dark.tip}">${fox(id)}</g></g></g>`
  );
}

/** The app icon as a whole SVG document. */
export function iconSvg(opts: Omit<Parameters<typeof iconMarkup>[0], "id"> = {}): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${iconMarkup({ id: "ki", ...opts })}</svg>`;
}
