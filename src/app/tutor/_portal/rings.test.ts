// The portals' ring (portal-lit.css) outranks a page's own, and stands 4px outside the control. Where that is cut off
// or can't be seen, the page's own has to win.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const read = (file: string) => readFileSync(join(import.meta.dirname, file), "utf8");

it("the next session's card shows its ring inside its own edge", () => {
  const css = read("today.module.css");
  expect(css).toMatch(
    /\.today \.whole:focus-visible \{\s*outline: 3px solid #fff !important;\s*outline-offset: -5px !important;/
  );
  expect(css).toMatch(/\.today \.pill:focus-visible \{\s*outline: 3px solid #fff !important;/);
});

it("a heading the keyboard is put on shows none, and nothing focused stops under the phone's bar", () => {
  const css = read("keptFocus.module.css");
  expect(css).toMatch(/:is\(h1, h2, h3\):focus \{\s*outline: none !important;/);
  expect(css).toMatch(/scroll-padding-bottom: calc\(/);
});

it("a skill in the list under the field shows its ring whole", () => {
  expect(read("student.module.css")).toMatch(
    /\.hits button:focus-visible \{\s*outline-offset: -3px !important;/
  );
});

it("a class's student list is never wider than its card on a phone: the label goes under the name", () => {
  const css = read("class.module.css");
  expect(css).toMatch(/\.members \{[^}]*grid-template-columns: minmax\(0, 1fr\);/);
  const phone = css.slice(css.lastIndexOf("@media (max-width: 619px)"));
  expect(phone).toMatch(/\.members button > span:nth-child\(3\) \{\s*grid-column: 2 \/ -1;/);
});
