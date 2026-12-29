// Hanken Grotesk: the site's body face. Every site page has it through SitePage. The portals
// register the same face apart (components/portal/fonts.ts, and font-homes.test.ts beside it says why).
import localFont from "next/font/local";

export const hanken = localFont({
  src: "../../app/fonts/web/hanken-grotesk-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-hanken",
  display: "swap",
});
