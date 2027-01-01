// One yellow (founder, 2026-12-31): the button's color has one source, src/app/brand-buttons.css.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { BUTTON } from "./button";

const css = readFileSync("src/app/brand-buttons.css", "utf8");
const read = (name: string) => css.match(new RegExp(`--brand-${name}: (#[0-9a-f]{6});`))?.[1];

it("Stripe's and Clerk's fields are told the button's own yellow", () => {
  expect(BUTTON).toEqual({ light: read("go-light"), dark: read("go-dark"), ink: read("on-go") });
});

it("no page sheet writes a yellow of its own for the main button", () => {
  const sheets = [
    "src/app/(site)/styles",
    "src/app/auth",
    "src/components/auth",
    "src/app/tutors/welcome",
  ].flatMap((dir) =>
    readdirSync(dir)
      .filter((f) => f.endsWith(".css"))
      .map((f) => join(dir, f))
  );
  const own = sheets.filter((f) => /--(go|tw-go|light|marigold): *#/.test(readFileSync(f, "utf8")));
  expect(own).toEqual([]);
});
