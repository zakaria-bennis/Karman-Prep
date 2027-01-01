// The faces of the home page and of every page in its world (SitePage's "lit" frame). Young Serif for headlines, and Caveat
// for the handwritten promise note. Everything else, numbers included, stays in Hanken Grotesk (SitePage.tsx).
import localFont from "next/font/local";
import { youngSerif } from "@/app/fonts/young-serif";

export { youngSerif };

export const caveat = localFont({
  src: "../../../app/fonts/web/caveat-latin-wght-normal.woff2",
  weight: "400 700",
  variable: "--font-caveat",
  display: "swap",
  preload: false,
});

/** Class names that register these font variables. */
export const litFonts = `${youngSerif.variable} ${caveat.variable}`;
