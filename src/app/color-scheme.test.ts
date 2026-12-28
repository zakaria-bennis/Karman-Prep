// The browser's own scrollbars and form fields: a signed-in screen's follow the student's light or dark,
// and the website's follow the website's own switch, whatever the portal's choice left on the page.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import { expect, it } from "vitest";

const schemes = (file: string) => {
  const found: Record<string, string> = {};
  postcss.parse(readFileSync(join(__dirname, file), "utf8")).walkDecls("color-scheme", (d) => {
    if (d.parent?.type === "rule")
      for (const s of (d.parent as postcss.Rule).selectors) found[s] = d.value;
  });
  return found;
};

it("gives a signed-in screen the scheme of its own light or dark", () => {
  expect(schemes("globals.css")).toMatchObject({
    ':root[data-kp-mode="dark"]': "dark",
    ':root[data-kp-mode="light"]': "light",
  });
});

it("keeps a scheme of its own on every page of the website", () => {
  expect(schemes("(site)/styles/painted.css")).toMatchObject({
    ".ks.lit": "light",
    '.ks.lit[data-mode="dark"]': "dark",
  });
});
