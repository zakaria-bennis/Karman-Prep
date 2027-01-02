// Fraunces italic: the livelier serif used for plan names on Pricing and for the promise number on the SAT
// Program page. Each page that wants it adds `fraunces.variable` to its SitePage, so no other page loads it.
import localFont from "next/font/local";

export const fraunces = localFont({
  src: "../../app/fonts/web/fraunces-latin-600-italic.woff2",
  weight: "600",
  style: "italic",
  variable: "--font-fraunces",
  display: "swap",
  // not fetched ahead: it shares a style file with the site's other faces, so every page of the site would carry its
  // 23 KB for a plan name only three of them show (phone speed, 2027-01-02)
  preload: false,
});
