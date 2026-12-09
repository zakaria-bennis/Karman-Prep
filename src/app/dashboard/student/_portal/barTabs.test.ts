import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The phone bar's tabs wait unseen until they are placed, but only on a bar that places them (the
// student's). The parent, admin and school bars share shell.module.css and never set data-placed: a
// rule that hid every unplaced bar left theirs as empty glass on a phone (live 2026-12-07 to 12-09).
const root = join(__dirname, "../../..");
const css = readFileSync(join(__dirname, "shell.module.css"), "utf8");
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("the phone bar's tabs", () => {
  it("hides unplaced tabs only on a bar that says it places them", () => {
    expect(css).toMatch(
      /\.items\[data-places\]:not\(\[data-placed\]\) > li\s*\{\s*visibility:\s*hidden;/
    );
    expect(css).not.toMatch(/\.items:not\(\[data-placed\]\)/);
  });

  it("is opted into by the student bar, which also marks itself placed", () => {
    const shell = read("dashboard/student/_portal/Shell.tsx");
    expect(shell).toMatch(/data-places=""\s+data-placed=/);
  });

  it("is never opted into by a bar that does not mark itself placed", () => {
    for (const path of [
      "dashboard/parent/_portal/Portal.tsx",
      "admin/_portal/AdminPortal.tsx",
      "school/_portal/Frame.tsx",
    ]) {
      const file = read(path);
      expect(file).toMatch(/shell\.items/);
      if (!/data-placed=/.test(file)) expect(file).not.toMatch(/data-places/);
    }
  });
});
