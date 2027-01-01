// A rule such as `.ks:has(.x) .y` makes the browser look at the whole page again each time anything is added to it or
// one of the marks inside :has() changes. Measured 2027-01-01 with the processor slowed four times: a press on the
// website's Menu took 224 to 264 ms on Home, and 64 to 120 ms with the rules about the menu and the museum's walk gone.
// Adding one empty box to the student portal took 15 ms on a fast computer, and 1 ms with every :has() rule gone.
//
// So there may be no new ones. Put a mark on the page's own element when the thing opens (as ShellBehaviour.tsx does
// with data-foot) and match that. When some of these go, lower the number here.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import postcss from "postcss";
import { expect, it } from "vitest";

const SRC = join(process.cwd(), "src");

const KEPT: Record<string, number> = {
  "app/(site)/styles/contact.css": 1,
  "app/(site)/styles/film.css": 3,
  "app/(site)/styles/gallery.css": 5,
  "app/(site)/styles/plans-phone.css": 1,
  "app/(site)/styles/program-phone.css": 3,
  "app/(site)/styles/way.css": 3,
  "app/dev/explain-ways/dev.module.css": 1,
  "components/consent/consent.css": 2,
  "components/learn/LearnLayout.tsx": 4,
  "components/shared/loadingLogo.module.css": 1,
};

const filesIn = (dir: string, ending: RegExp): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? filesIn(path, ending) : ending.test(entry.name) ? [path] : [];
  });

/** A rule that asks the whole page's element :has(), to style something else inside it. */
const PAGE =
  /^(?:html|body|\*|:root|:is\(html, ?body\)|:global\((?:html|body|\*|:root)\)|\.ks|#ks)/;
function pageWide(selector: string): boolean {
  const [first = "", ...rest] = selector.split(/\s+(?![^(]*\))/);
  return PAGE.test(first) && first.includes(":has(") && rest.length > 0;
}

it("knows a page-wide rule from a small one", () => {
  expect(pageWide(".ks:has(.gl[data-walk]) .ft")).toBe(true);
  expect(pageWide(":root:has(.kp-shell) .x")).toBe(true);
  expect(pageWide(".panelHead:has(> [role]) b")).toBe(false);
  expect(pageWide("html:has(dialog[open])")).toBe(false);
});

it("no new rule asks :has() of the whole page", () => {
  const found: Record<string, number> = {};
  const count = (path: string, n: number) => {
    if (n) found[relative(SRC, path)] = n;
  };
  for (const path of filesIn(SRC, /\.css$/)) {
    let n = 0;
    postcss.parse(readFileSync(path, "utf8")).walkRules((rule) => {
      n += rule.selectors.filter(pageWide).length;
    });
    count(path, n);
  }
  // the same rule written as a Tailwind class: [:root:has(.x)_&]:hidden
  for (const path of filesIn(SRC, /(?<!\.test)\.tsx$/))
    count(
      path,
      readFileSync(path, "utf8").match(/\[(?:html|body|:root):has\([^\s]*_&\]/g)?.length ?? 0
    );
  for (const [file, n] of Object.entries(found))
    expect(n, `${file}: page-wide :has() rules`).toBeLessThanOrEqual(KEPT[file] ?? 0);
});
