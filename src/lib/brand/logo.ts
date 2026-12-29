// Karman's logo (founder's pick, 2026-12-17; straightened at his word the same day: "if it's just the
// straight logo, it would look at least somewhat similar to a high school SAT prep program"): the word
// "karman" with every letter on one baseline and the fox's head in front of the first a, and the app icon, the fox's head on a yellow square. Drawn by
// Karman-Prep-ops/finish-1217/logos-8/draw.py and icons.py; the letterforms and their spacing are
// those files' unchanged, only the per-letter offsets and tilts are gone (the jumping files are kept in
// logo-final/jumping-old).
//
// The light and dark logos differ only in three colors, so one drawing reads them from CSS variables
// (--kl-ink, --kl-shade, --kl-tip), and LOGO_STYLE, carried inside each logo, picks them from the theme
// the screen really shows. It needs no stylesheet, so the error and not-found screens (which must import
// none) and pages built as text can show it too. Each copy's mask gets its own id, so two logos on one page
// never share one. For motion (the home intro and the loading logo, components/shared/logoMotion.module.css, on logoLayers),
// every moving piece is a group named by data-part that carries no transform of its own (its resting place
// is on the group inside it), so CSS can move it without losing that place: the letters k, a1, r, m, a2,
// n; the bowl of the first a, filled, with the fox's shadow on it (bowl); the fox's head (fox); his ears
// (ear1, ear2) and his eyes (lid).

/** The logo's frame, as in the drawn files. */
export const LOGO_VIEWBOX = "-14 -181.5 656 199";
/** Width over height, for CSS (aspect-ratio). */
export const LOGO_RATIO = "656 / 199";

/** The three colors that change between the light and the dark logo. */
export const LOGO_TONES = {
  light: { ink: "#E88E1A", shade: "#A9570A", tip: "#2A2A2A" },
  dark: { ink: "#F9B548", shade: "#B4690F", tip: "#5A4335" },
} as const;

/**
 * Which logo a screen gets, light or dark, read from the theme the screen really shows. Every rule reads
 * an attribute that the page's own boot script sets before the first paint, so the right logo is the
 * first one drawn.
 * - `site`: the website's own switch (`data-mode` on `.ks`);
 * - `app`: the signed-in screens' palette (`.dark` on the root);
 * - `portal`: the portal shell's rule (`data-kp-mode`, else the device);
 * - `device`: the device's setting;
 * - `light` or `dark`: a screen that is always one or the other.
 */
export type LogoTone = "site" | "app" | "portal" | "device" | "light" | "dark";

const dark = `--kl-ink:${LOGO_TONES.dark.ink};--kl-shade:${LOGO_TONES.dark.shade};--kl-tip:${LOGO_TONES.dark.tip}`;
/** The logo's own rules: the light colors unless the screen is dark, and its shape for sizing by height. */
export const LOGO_STYLE =
  `.k-logo{--kl-ink:${LOGO_TONES.light.ink};--kl-shade:${LOGO_TONES.light.shade};--kl-tip:${LOGO_TONES.light.tip};display:block;width:auto;aspect-ratio:${LOGO_RATIO}}` +
  `.k-logo[data-tone="dark"],.ks[data-mode="dark"] .k-logo[data-tone="site"],:root.dark .k-logo[data-tone="app"],:root[data-kp-mode="dark"] .k-logo[data-tone="portal"]{${dark}}` +
  `@media (prefers-color-scheme:dark){.k-logo[data-tone="device"],:root:not([data-kp-mode="light"]) .k-logo[data-tone="portal"]{${dark}}}`;

/** The fox's outline, for its soft shadow. */
const OUTLINE = "M-34 -80L-8 -56L0 -58L8 -56L34 -80L30 -42L40 -32L30 0L0 8L-30 0L-40 -32L-30 -42Z";

/** The fox's head, drawn around (0, 0); the ear tips read --kl-tip. */
const HEAD =
  '<g data-part="ear1"><path d="M-30 -42 L-34 -80 L-8 -56Z" fill="#E89A2C"/><path d="M-34 -80 L-32 -68 L-22 -72Z" style="fill:var(--kl-tip,#2A2A2A)"/><path d="M-28 -48 L-30 -68 L-16 -56Z" fill="#FFF0DA"/></g><g data-part="ear2"><path d="M30 -42 L34 -80 L8 -56Z" fill="#E89A2C"/><path d="M34 -80 L32 -68 L22 -72Z" style="fill:var(--kl-tip,#2A2A2A)"/><path d="M28 -48 L30 -68 L16 -56Z" fill="#FFF0DA"/></g><path d="M-40 -32 L0 -58 L40 -32 L0 -26Z" fill="#F6B652"/><path d="M-40 -32 L0 -26 L-4 8 L-30 0Z" fill="#E89A2C"/><path d="M40 -32 L0 -26 L4 8 L30 0Z" fill="#CC8020"/><path d="M-40 -32 L-16 -14 L0 8 L-30 0Z M40 -32 L16 -14 L0 8 L30 0Z" fill="#FFF8EE"/><g><path d="M-16 -14 L0 -24 L16 -14 L0 8Z" fill="#FFF8EE"/><path d="M-40 -32 L0 -58" stroke="#fff" stroke-width="1" opacity=".28"/><g><g><g data-part="lid"><ellipse cx="-15" cy="-28" rx="6.0" ry="6.8" fill="#24180F"/><ellipse cx="15" cy="-28" rx="6.0" ry="6.8" fill="#24180F"/><g><circle cx="-12.6" cy="-30.8" r="2.3" fill="#fff"/><circle cx="17.4" cy="-30.8" r="2.3" fill="#fff"/><circle cx="-17" cy="-25" r="1" fill="#fff" opacity=".7"/><circle cx="13" cy="-25" r="1" fill="#fff" opacity=".7"/></g></g></g></g><ellipse cx="-26" cy="-16" rx="6" ry="3.4" fill="#F28B7E" opacity=".55"/><ellipse cx="26" cy="-16" rx="6" ry="3.4" fill="#F28B7E" opacity=".55"/><path d="M-5 -15 L5 -15 L0 -10Z" fill="#24180F"/><path d="M-4 -7 Q0 -4 4 -7" stroke="#24180F" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>';

/** The logo's inner markup, its rules first. `id` names this copy's mask: letters, digits, "-" and "_"
 *  only. */
export function logoMarkup(id: string): string {
  return `<style>${LOGO_STYLE}</style><g fill="none" style="stroke:var(--kl-ink,#E88E1A)" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"><g data-part="k"><g transform="translate(0.00 0)"><path d="M13.0,-151.0 V-13.0"/><path d="M73,-91.0 L17.0,-46"/><path d="M36,-61 L75,-13.0"/></g></g><g data-part="a1"><g transform="translate(94.00 0)"><path d="M13.0,-52 a39.0,39.0 0 1,0 78.0,0 a39.0,39.0 0 1,0 -78.0,0"/><path d="M91.0,-52 V-13.0"/></g></g><g data-part="r"><g transform="translate(207.00 0)"><path d="M13.0,-13.0 V-54.96 C13.0,-74.86 28.22,-91.0 47.0,-91.0"/></g></g><g data-part="m"><g transform="translate(271.00 0)"><path d="M13.0,-13.0 V-60.79 C13.0,-77.47 25.76,-91.0 41.5,-91.0 C57.24,-91.0 70.0,-77.47 70.0,-60.79 V-13.0"/><path d="M70.0,-13.0 V-60.79 C70.0,-77.47 82.76,-91.0 98.5,-91.0 C114.24,-91.0 127.0,-77.47 127.0,-60.79 V-13.0"/></g></g><g data-part="a2"><g transform="translate(420.00 0)"><path d="M13.0,-52 a39.0,39.0 0 1,0 78.0,0 a39.0,39.0 0 1,0 -78.0,0"/><path d="M91.0,-52 V-13.0"/></g></g><g data-part="n"><g transform="translate(534.00 0)"><path d="M13.0,-13.0 V-54.96 C13.0,-74.86 28.22,-91.0 47.0,-91.0 C65.78,-91.0 81.0,-74.86 81.0,-54.96 V-13.0"/></g></g></g><mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-140" width="160" height="170"><rect x="-20" y="-140" width="160" height="170" fill="#000"/><g fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round"><path d="M13.0,-52 a39.0,39.0 0 1,0 78.0,0 a39.0,39.0 0 1,0 -78.0,0"/><path d="M91.0,-52 V-13.0"/></g><circle cx="52" cy="-52" r="40" fill="#fff"/></mask><g data-part="bowl"><g transform="translate(94.00 0)"><circle cx="52" cy="-52" r="40" style="fill:var(--kl-ink,#E88E1A)"/><g mask="url(#${id})"><path d="${OUTLINE}" transform="translate(2.5 5) translate(50.5 -23.5) scale(1.17)" style="fill:var(--kl-shade,#A9570A);stroke:var(--kl-shade,#A9570A)" stroke-width="4.5" stroke-linejoin="round" opacity=".8"/></g></g></g><g data-part="fox"><g transform="translate(94.00 0)"><g transform="translate(50.5 -23.5) scale(1.17)">${HEAD}</g></g></g>`;
}

/** One moving piece of the logo, drawn alone on the logo's whole frame. */
export type LogoLayer = { part: string; markup: string; inside?: LogoLayer[] };

/** The logo cut into its moving pieces, back to front, so each can be a layer of its own on the page: the
 *  browser then moves it without drawing it again. Laid over each other they are logoMarkup's drawing. The
 *  ears are layers inside the fox's, behind his face. */
export function logoLayers(id: string): LogoLayer[] {
  const whole = logoMarkup(id);
  const pen = whole.slice(whole.indexOf("<g fill"), whole.indexOf('<g data-part="k">'));
  const bare = (markup: string) => markup.replace(/ data-part="[^"]+"/g, "");
  const letters = [...whole.matchAll(/<g data-part="(k|a1|r|m|a2|n)">.*?<\/g><\/g>/g)].map(
    (found) => ({
      part: found[1],
      markup: `${pen}${bare(found[0])}</g>`,
    })
  );
  const at = whole.indexOf('<g data-part="fox">');
  const fox = whole.slice(at);
  const place = fox.slice(0, fox.indexOf(HEAD));
  const ears = [...HEAD.matchAll(/<g data-part="(ear1|ear2)">.*?<\/g>/g)];
  const face = ears.reduce((rest, ear) => rest.replace(ear[0], ""), HEAD);
  const placed = (markup: string) => bare(`${place}${markup}</g></g></g>`);
  return [
    ...letters,
    { part: "bowl", markup: bare(whole.slice(whole.indexOf("<mask"), at)) },
    {
      part: "fox",
      markup: placed(face),
      inside: ears.map((ear) => ({ part: ear[1], markup: placed(ear[0]) })),
    },
  ];
}

/** The logo as SVG markup, for HTML built as text (the site password page). Size it with CSS. */
export function logoSvg(id: string, tone: LogoTone, attrs = ""): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" class="k-logo" data-tone="${tone}" viewBox="${LOGO_VIEWBOX}" role="img" aria-label="Karman"${attrs}>${logoMarkup(id)}</svg>`;
}

/** How the icon's square is cut: "round" as the app icon (rx 22.5), "square" for the systems that round
 *  the corners themselves (Apple's home screen, Android's maskable icons). */
export type IconShape = "round" | "square";

/**
 * The app icon (icon-yellow.svg) on a 100 by 100 frame: the fox's head on the yellow square. Only the
 * Apple home screen icon and the maskable icon use it now, since iOS and Android fill a transparent icon
 * themselves. `zoom` below 1 draws the head smaller around the middle, for maskable icons, whose safe zone
 * is the middle 80%.
 */
export function iconMarkup({
  shape = "round",
  zoom = 1,
}: { shape?: IconShape; zoom?: number } = {}): string {
  const at = "translate(50 77) rotate(5 0 -33) scale(.9)";
  const frame = zoom === 1 ? "" : ` transform="translate(50 50) scale(${zoom}) translate(-50 -50)"`;
  return (
    `<rect width="100" height="100" rx="${shape === "round" ? 22.5 : 0}" fill="#FBC55C"/>` +
    `<g${frame}>` +
    `<path d="${OUTLINE}" transform="translate(2 4.5) ${at}" fill="#B4690F" stroke="#B4690F" stroke-width="4.5" stroke-linejoin="round" opacity=".75"/>` +
    `<g transform="${at}" style="--kl-tip:#2A2A2A">${HEAD}</g></g>`
  );
}

/** The app icon as a whole SVG document (the Apple home screen and maskable pictures). */
export function iconSvg(opts?: Parameters<typeof iconMarkup>[0]): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${iconMarkup(opts)}</svg>`;
}

/** The fox's head on the logo's yellow circle, filling a 100 by 100 frame with nothing outside the circle:
 *  the tab icon and the manifest's ordinary icons (founder, 2026-12-22: a circle behind the fox, so his dark
 *  ear tips no longer disappear on a dark tab). */
export function foxSvg(): string {
  const at = "translate(50 80) scale(.86)";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#FBC55C"/>` +
    `<path d="${OUTLINE}" transform="translate(1.5 3) ${at}" fill="#B4690F" opacity=".5"/>` +
    `<g transform="${at}" style="--kl-tip:#2A2A2A">${HEAD}</g></svg>`
  );
}
