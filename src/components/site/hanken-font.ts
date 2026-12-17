// Hanken Grotesk: the site's body face. Every site page has it through SitePage; the "Every plan"
// slide-over brings it too when it opens over the portal, which has no SitePage around it.
import localFont from "next/font/local";

export const hanken = localFont({
  src: "../../app/fonts/web/hanken-grotesk-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-hanken",
  display: "swap",
});
