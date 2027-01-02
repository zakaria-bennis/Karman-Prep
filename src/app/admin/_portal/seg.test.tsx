// @vitest-environment jsdom
// A strip of choices: where it holds more than a phone is wide, the chosen one is in sight.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Seg } from "./Seg";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const size = (name: "scrollWidth" | "clientWidth" | "offsetWidth" | "offsetLeft", px: number) =>
  vi.spyOn(HTMLElement.prototype, name as "offsetWidth", "get").mockReturnValue(px);

const strip = (at: string) => (
  <Seg label="Who">
    {["Everyone", "Admins"].map((w) => (
      <a key={w} href="#" aria-current={w === at ? "page" : undefined}>
        {w}
      </a>
    ))}
  </Seg>
);

it("brings the chosen one to the middle, and leaves a strip he slid himself where it is", () => {
  vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(600);
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(300);
  size("offsetWidth", 100);
  size("offsetLeft", 400);
  const { rerender } = render(strip("Everyone"));
  const nav = screen.getByRole("navigation", { name: "Who" });
  expect(nav.scrollLeft).toBe(300);
  nav.scrollLeft = 20;
  rerender(strip("Everyone"));
  expect(nav.scrollLeft).toBe(20);
  rerender(strip("Admins"));
  expect(nav.scrollLeft).toBe(300);
});

it("is a group where it answers a question", () => {
  render(
    <Seg group label="Plan">
      <button type="button">Pro</button>
    </Seg>
  );
  expect(screen.getByRole("group", { name: "Plan" })).toBeTruthy();
});
