import { expect, it } from "vitest";
import { setsFor } from "./settingsFolders";

const keys = (plan: Parameters<typeof setsFor>[0]) => setsFor(plan, false).flatMap((s) => s.keys);

it("a plan with no sessions has no Notifications page, and the others do", () => {
  expect(keys("practice")).not.toContain("notify");
  expect(keys("cohort")).toContain("notify");
  expect(keys("private")).toContain("notify");
});
