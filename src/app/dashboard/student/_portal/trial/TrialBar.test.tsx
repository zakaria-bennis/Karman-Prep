// The bar on the Free plan: the trial, and for a Cohort seat not open yet, the day it opens.
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import TrialBar from "./TrialBar";

it("offers the free trial", () => {
  expect(renderToStaticMarkup(<TrialBar />)).toContain("free trial");
  expect(renderToStaticMarkup(<TrialBar />)).not.toContain("data-long");
});

it("says the day a waiting Cohort seat opens", () => {
  const html = renderToStaticMarkup(<TrialBar cohortOpens={{ at: "2027-02-15T06:00:00.000Z" }} />);
  expect(html).toContain(
    "Your Cohort opens on February 15, two weeks before your first class. Want Pro before then?"
  );
  // the longer line keeps more room above the page (trial.module.css)
  expect(html).toContain("data-long");
  expect(renderToStaticMarkup(<TrialBar cohortOpens={{ at: null }} />)).toContain(
    "Your Cohort opens two weeks before your first class."
  );
});

it("names no free trial to a student who has had a plan before", () => {
  for (const cohortOpens of [undefined, { at: null }]) {
    const html = renderToStaticMarkup(<TrialBar cohortOpens={cohortOpens} hadPlan />);
    expect(html).not.toMatch(/trial|\$0/i);
    expect(html).toContain("See Pro");
  }
});
