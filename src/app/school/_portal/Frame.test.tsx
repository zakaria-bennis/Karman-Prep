// @vitest-environment jsdom
// Each item of the menu is one stop for the Tab key: the link, and not the piece of glass it moves in. A page
// opened from it by keyboard takes the keyboard along, so the open menu does not stay over the page.
import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const at = vi.hoisted(() => ({ path: "/school" }));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => at.path,
  useSearchParams: () => new URLSearchParams(),
}));
import Frame from "./Frame";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    disconnect() {}
  }
);
const page = () => (
  <Frame admin name="Joan Pike" school="Lakeside High">
    <h1>Today</h1>
  </Frame>
);

it("has one tab stop for each item", () => {
  const { container } = render(page());
  const stops = [...container.querySelectorAll<HTMLElement>("nav *")].filter(
    (x) => x.tabIndex >= 0
  );
  expect(stops.length).toBeGreaterThan(3);
  expect(stops.filter((x) => x.tagName !== "A")).toEqual([]);
});

it("the keyboard leaves the menu with the page it opened", () => {
  const { container, rerender } = render(page());
  const link = container.querySelector<HTMLElement>('nav a[href="/school/classes"]')!;
  link.focus();
  rerender(page());
  expect(document.activeElement).toBe(link);
  at.path = "/school/classes";
  rerender(page());
  expect(document.activeElement).toBe(container.querySelector("main h1"));
});
