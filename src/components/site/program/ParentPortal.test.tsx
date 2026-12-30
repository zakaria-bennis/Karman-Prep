// @vitest-environment jsdom
// The parent portal's two panels: every picture is there by day and by night, and each says what it shows.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { MODES } from "@/components/site/ByMode";
import ParentPortal, { PANELS } from "./ParentPortal";

it("has every panel's picture, by day and by night", () => {
  for (const [panel] of PANELS)
    for (const mode of MODES)
      expect(
        existsSync(join(process.cwd(), `public/site/program/portal-${panel}-${mode}.webp`))
      ).toBe(true);
});

it("tells what each panel shows, and has no weeks to press", () => {
  render(<ParentPortal title="The portal" sees={["The score"]} alt="Score" today="Day" />);
  expect(screen.getAllByAltText("Score").length).toBeGreaterThan(0);
  expect(screen.getAllByAltText("Day").length).toBeGreaterThan(0);
  expect(screen.queryAllByRole("button")).toHaveLength(0);
});
