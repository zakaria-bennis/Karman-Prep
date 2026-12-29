// Fraunces italic for the portal's plan cards and the guarantee's number: the same file and the same variable as the
// website's own (components/site/display-font.ts), registered apart. The build packs whatever two places share into
// one style sheet, so a font shared with the website sent the quiz's styles to every public page (font-homes.test.ts).
import localFont from "next/font/local";

export const fraunces = localFont({
  src: "../../app/fonts/web/fraunces-latin-wght-italic.woff2",
  weight: "100 900",
  style: "italic",
  variable: "--font-fraunces",
  display: "swap",
});
