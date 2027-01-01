// No email to a parent offers Pro, so none can offer it for a student whose school gives it to them (founder,
// 2026-12-31). An email that starts to must ask hiddenFromParents (school/offers.ts) first.
import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { SAMPLES } from "./samples";

it("offers Pro in no email to a parent", () => {
  const mine = SAMPLES.filter((s) => s.to === "parent");
  expect(mine.length).toBeGreaterThan(20);
  const sells =
    /get pro|upgrade|start pro|try pro|(start|try) [^".]*free|\/pricing|\/join\/pay\/[^?"]*"|\/checkout/i;
  expect(mine.filter((s) => sells.test(JSON.stringify(s.mail))).map((s) => s.id)).toEqual([]);
});
