// The face of the plan names (Fraunces italic, as on Pricing: components/site/display-font.ts) for the "Every plan"
// slide-over, asked for only when a page is about to offer it. In a file of its own, and never preloaded: beside the
// other one, its 46 KB came before the first words of the sign-up questions, which do not wear it.
import localFont from "next/font/local";

export const planFace = localFont({
  src: "../../app/fonts/web/fraunces-latin-wght-italic.woff2",
  weight: "100 900",
  style: "italic",
  variable: "--font-fraunces",
  display: "swap",
  preload: false,
});
