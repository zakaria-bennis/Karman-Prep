import type { Appearance } from "@stripe/stripe-js";

/** Stripe's own card fields dressed in the portal's type and ink, for paying for hours
 *  (SchedulePay.tsx) and for changing the card on file (billing/CardForm.tsx). */
export function look(dark: boolean): Appearance {
  const ink = dark ? "#f6f1e7" : "#1d1a22";
  return {
    theme: dark ? "night" : "flat",
    variables: {
      fontFamily: '"Hanken Grotesk", system-ui, sans-serif',
      fontSizeBase: "16px",
      fontWeightNormal: "600",
      colorPrimary: dark ? "#8fe6c3" : "#0a5a43",
      colorText: ink,
      colorTextSecondary: ink,
      colorBackground: dark ? "#23263d" : "#fffdf8",
      colorDanger: dark ? "#ffb4a6" : "#b23a26",
      borderRadius: "16px",
    },
  };
}
