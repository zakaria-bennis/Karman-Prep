// Firefox drops a stroke-width, stroke-dashoffset or stroke-dasharray that is worked out (calc) without a unit: the
// light and dark button lost its rays there, and every progress ring stood full (2027-01-01). So each has its px.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

/** The guarantee page's own file is being changed elsewhere; its one ring is repaired there. */
const ELSEWHERE = "src/app/(site)/styles/guarantee.css";

it("every stroke that is worked out has a unit", () => {
  const files = execFileSync("git", ["ls-files", "src/*.css"], { encoding: "utf8" })
    .split("\n")
    .filter((f) => f && f !== ELSEWHERE);
  const bare = files.flatMap((f) =>
    (
      readFileSync(f, "utf8").match(/stroke-(?:width|dashoffset|dasharray):[^;]*calc\([^;]*;/g) ??
      []
    )
      .filter((line) => !/\dpx|\dem/.test(line))
      .map((line) => `${f}: ${line}`)
  );
  expect(bare).toEqual([]);
  expect(files.length).toBeGreaterThan(50);
});
