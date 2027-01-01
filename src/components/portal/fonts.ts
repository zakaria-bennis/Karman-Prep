/*
 * The portal type: Nunito for headings and big numbers (founder, 2026-12-30: "very easy to read, very
 * straightforward, nothing too flashy"), Hanken Grotesk for everything else, Caveat for handwritten tutor notes, Fredoka for buying hours and celebrations. They are kept in the project (src/app/fonts/web) and served from our own
 * domain with size-adjusted fallbacks, so text does not shift when the fonts arrive. The website's
 * own headings are set in src/components/site/home/fonts.ts.
 */
import localFont from "next/font/local";

export const hanken = localFont({
  src: "../../app/fonts/web/hanken-grotesk-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-hanken",
  display: "swap",
});

/** Headings and big numbers, always at 750. Drawn a touch smaller than its size says, so a line set beside
 *  Hanken Grotesk looks the same height. */
export const heading = localFont({
  src: "../../app/fonts/web/nunito-latin-wght-normal.woff2",
  weight: "200 1000",
  variable: "--font-heading",
  display: "swap",
  declarations: [{ prop: "size-adjust", value: "97%" }],
});

export const caveat = localFont({
  src: "../../app/fonts/web/caveat-latin-wght-normal.woff2",
  weight: "400 700",
  variable: "--font-caveat",
  display: "swap",
  preload: false,
});

/** A round, friendly face for the moments that should feel like a treat: buying hours and the
 *  celebrations on the Schedule tab (founder, 2026-11-17: "select a nicer font" for a "fun, engaging,
 *  point-of-payment page"). */
export const fredoka = localFont({
  src: "../../app/fonts/web/fredoka-latin-wght-normal.woff2",
  weight: "300 700",
  variable: "--font-fredoka",
  display: "swap",
  preload: false,
});

/** Class names that register the portal's font variables on an element. */
export const portalFontVars = `${hanken.variable} ${heading.variable} ${caveat.variable} ${fredoka.variable}`;
