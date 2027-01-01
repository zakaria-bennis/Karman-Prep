// How Stripe's own fields look on the payment page (PayStage.tsx).
import type { Appearance } from "@stripe/stripe-js";
import { BUTTON } from "@/lib/brand/button";

export const FONTS = [
  {
    cssSrc: "https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@600;700;800&display=swap",
  },
];

/** Stripe's fields, dressed like the site: glass rows and the page's one accent. They follow the page's
 *  light or dark mode. */
export function appearance(dark: boolean): Appearance {
  const ink = dark ? "#fffaf3" : "#1d1a22";
  // the page's one accent: the button's own color (brand-buttons.css)
  const accent = dark ? BUTTON.dark : BUTTON.light;
  const glass = dark ? "rgba(255, 250, 243, 0.08)" : "rgba(255, 253, 248, 0.6)";
  const line = `1.5px solid ${dark ? "rgba(255, 250, 243, 0.2)" : "rgba(29, 26, 34, 0.16)"}`;
  return {
    theme: dark ? "night" : "stripe",
    labels: "floating",
    variables: {
      fontFamily: '"Hanken Grotesk", system-ui, sans-serif',
      fontSizeBase: "16px",
      fontWeightNormal: "600",
      colorPrimary: accent,
      colorText: ink,
      colorTextSecondary: ink,
      colorBackground: dark ? "#24243c" : "#fffdf8",
      colorDanger: dark ? "#ffb4a6" : "#b23a26",
      // the one-tap buttons take this: 55 tall, so fully round like our own
      borderRadius: "28px",
      // tighter than Stripe's own, so the button is reached sooner (founder, 2026-12-21)
      spacingUnit: "3px",
    },
    rules: {
      ".Input": {
        boxShadow: "none",
        border: line,
        borderRadius: "22px",
        backgroundColor: glass,
        fontWeight: "700",
      },
      ".Input:focus": { boxShadow: "none", border: `2px solid ${accent}` },
      ".Label": { fontWeight: "700" },
      ".AccordionItem": {
        boxShadow: "none",
        border: line,
        backgroundColor: glass,
        fontWeight: "800",
      },
      ".AccordionItem--selected": { color: ink, fontWeight: "800" },
      ".Block, .Tab": { boxShadow: "none", border: line, backgroundColor: glass },
    },
  };
}
