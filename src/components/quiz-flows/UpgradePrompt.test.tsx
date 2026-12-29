import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { UpgradePrompt } from "./UpgradePrompt";

it("says when a waiting Cohort seat opens, beside the offer of Pro", () => {
  const at = "2027-02-15T06:00:00.000Z";
  expect(renderToStaticMarkup(<UpgradePrompt why="exam" cohortOpens={{ at }} />)).toContain(
    "Your Cohort opens on February 15, two weeks before your first class."
  );
  expect(renderToStaticMarkup(<UpgradePrompt why="exam" />)).not.toContain("Cohort");
});
