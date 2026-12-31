// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Rings } from "./GuaranteeLooks";

it("says a complete ring is met, in its words and not in its color", () => {
  render(
    <Rings
      rings={[
        { key: "classes", name: "Classes attended", count: 16, of: 16, done: true },
        { key: "tests", name: "Weekly tests", count: 5, of: 9, done: false },
        {
          key: "practice",
          name: "Weekly practice",
          count: 94,
          of: 90,
          done: true,
          says: ["94%", "need 90%"],
        },
      ]}
    />
  );
  const says = (name: string) =>
    screen.getByRole("progressbar", { name }).getAttribute("aria-valuetext");
  expect(says("Classes attended")).toBe("16 of 16, met");
  expect(says("Weekly tests")).toBe("5 of 9");
  expect(says("Weekly practice")).toBe("94% need 90%, met");
  // one color, complete or not (founder, 2026-12-31)
  const css = readFileSync("src/app/dashboard/student/_portal/guarantee.module.css", "utf8");
  expect(css.match(/\.ring[^{]*circle:last-child\s*\{/g)).toHaveLength(1);
});
