// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { PLACE_CREDITS, SURVEYS } from "@/lib/places/credits";
import { PLACE_NAMES } from "@/lib/places/today";
import NeededCredits from "./NeededCredits";

it("names every source behind a place whose licence asks for it, and the laptop's maker", () => {
  const said = render(<NeededCredits />).container.textContent!;
  for (const n of PLACE_NAMES)
    for (const k of [PLACE_CREDITS[n].survey, ...(PLACE_CREDITS[n].also ?? [])])
      if (k && SURVEYS[k].terms !== "Public domain") expect(said).toContain(SURVEYS[k].by);
  expect(said).toContain("jackbaeten");
  expect(said).toContain("CC BY 4.0");
});
