// @vitest-environment jsdom
// While the scholarship's card is open the page carries a mark, and a phone puts the light and dark button away
// (shell-phone.css).
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import PlanCards from "./PlanCards";
import { everyPlanData } from "./pricing-data";

const { headline: _headline, ...plans } = everyPlanData(new Date("2026-11-13T18:00:00Z"));
afterEach(cleanup);

it("marks the page while the scholarship's card is open, and only then", () => {
  const { container } = render(
    <div className="ks">
      <PlanCards {...plans} />
    </div>
  );
  const page = container.querySelector(".ks")!;
  fireEvent.click(container.querySelector(".pz-award")!);
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect(page.hasAttribute("data-award")).toBe(true);
  fireEvent.click(container.querySelector(".pz-x")!);
  expect(page.hasAttribute("data-award")).toBe(false);
});
