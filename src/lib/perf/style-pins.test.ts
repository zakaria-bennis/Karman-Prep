// Two equally strong rules from two style files: the last file on the page wins, and the build may change their order with
// any release. These lost to the kit's or the Settings' rule as soon as it did, so each now wins on its own strength.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it.each([
  ["school/_portal/school", ".frame.frame .onSky {"],
  ["school/_portal/school", ".frame.frame .gear {"],
  ["school/_portal/school", ".frame .gear svg {"],
  ["school/_portal/school", ".frame label input {"],
  ["school/_portal/boardPage", ".frame.frame .exit {"],
  ["school/_portal/practice", ".start.start {"],
  ["admin/_portal/admin", ".admin label input {"],
])("%s: %s wins in any order of the style files", (file, rule) => {
  const css = readFileSync(`src/app/${file}.module.css`, "utf8");
  expect(css).toContain(rule);
  // and not once more in its weaker form, which would hang on the order again
  const weak = rule.replace(/(\.[\w-]+)\1/, "$1");
  if (weak !== rule) expect(css).not.toContain(`\n${weak}`);
});
