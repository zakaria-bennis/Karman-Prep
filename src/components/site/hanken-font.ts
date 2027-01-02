// Hanken Grotesk: the site's body face. Every site page has it through SitePage. What opens over the portal takes the
// portal's own (components/portal/fonts.ts): this one shares a style file with the site's headline face, which every
// portal page would then fetch ahead of its own first words.
import localFont from "next/font/local";

export const hanken = localFont({
  src: "../../app/fonts/web/hanken-grotesk-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-hanken",
  display: "swap",
});
