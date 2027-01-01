import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

// The portal's pages are drawn larger or smaller by Settings, Text size (zoom in shell.module.css),
// and inside a zoomed page a browser counts 100dvh larger too: a card sized from dvh runs off the
// window's foot (founder, 2026-12-16). So every height in here comes from --win-h.
it("every height taken from the window allows for Text size", () => {
  const bare: string[] = [];
  for (const file of readdirSync(__dirname).filter((f) => f.endsWith(".module.css"))) {
    const css = readFileSync(path.join(__dirname, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const line of css.split("\n"))
      if (
        /\d[dsl]?vh\b/.test(line.replaceAll("var(--win-h, 100dvh)", "")) &&
        !line.includes("/ var(--text-k, 1)")
      )
        bare.push(`${file}: ${line.trim()}`);
  }
  expect(bare).toEqual([]);
});

// Shell.tsx draws the computer's page only for a wide window with a mouse. A rule for "a phone" that asks for a narrow
// window alone leaves out the wide touch screen: on an iPad on its side the chat had no height, and the message box
// stood below the screen (found 2027-01-01).
it("a height given to a phone's page is given to a wide touch screen too", () => {
  const left: string[] = [];
  for (const file of readdirSync(__dirname).filter((f) => f.endsWith(".module.css"))) {
    const css = readFileSync(path.join(__dirname, file), "utf8");
    if (!css.includes("@media (min-width: 960px) and (hover: hover)")) continue;
    for (const block of css.split(/(?=@media )/))
      if (
        block.startsWith("@media (max-width: 959px) {") &&
        /\n\s+height: [^;]*--win-h/.test(block.split("\n}")[0])
      )
        left.push(file);
  }
  expect(left).toEqual([]);
});
