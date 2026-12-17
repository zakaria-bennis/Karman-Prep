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
      // the examples in empty fields (1234 1234..., MM / YY) in the portal's hint ink, the --soft of
      // settings.module.css (ink 84% on the field): 9.8:1 at night, Stripe's own olive read poorly
      colorTextPlaceholder: dark ? "#d4d0cc" : "#413e44",
      colorBackground: dark ? "#23263d" : "#fffdf8",
      colorDanger: dark ? "#ffb4a6" : "#b23a26",
      borderRadius: "16px",
    },
  };
}
