// The main button's yellow for the two forms that draw themselves and cannot read our style sheets (Stripe's fields and
// Clerk's). Everywhere else the color comes from src/app/brand-buttons.css; button.test.ts keeps the two the same.
export const BUTTON = { light: "#e88e1a", dark: "#f9b548", ink: "#24160a" } as const;
