// The place behind every portal and quiz has no words and no size of its own: only places.css gives it one.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("src/components/portal/places.css", "utf8");
const rule = (selector: string) => css.split(`\n${selector} {`)[1]?.split("}")[0] ?? "";

it("fills the window with the place, still and live", () => {
  expect(rule(".kp-backdrop")).toMatch(/position: fixed;\s+inset: 0;/);
  expect(rule(".kp-backdrop canvas")).toMatch(/width: 100%;\s+height: 100%;/);
});
