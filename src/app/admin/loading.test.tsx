// @vitest-environment jsdom
// The admin's loading frame: the portal's loading panels in the page area, one tall pane of glass on a
// rebuilt page, the rows alone inside a workshop page's own pane (launch checklist, "Skeleton loaders on
// every loading state", 2026-12-10).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const at = vi.hoisted(() => ({ path: "/admin" }));
vi.mock("next/navigation", () => ({ usePathname: () => at.path }));

import Loading from "./loading";

afterEach(cleanup);

describe("the admin's loading frame", () => {
  it("says it is loading once, with the hopping logo, and hides the placeholder shapes", () => {
    at.path = "/admin";
    const { container } = render(<Loading />);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status", { name: "Loading" }).querySelector(".k-logo")).not.toBeNull();
    expect(container.querySelector("[data-kind]")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("stands one pane of glass where a rebuilt page's first panel goes", () => {
    at.path = "/admin/bank";
    const { container } = render(<Loading />);
    const frame = container.querySelector<HTMLElement>("[data-kind]")!;
    expect(frame.dataset.kind).toBe("page");
    expect(frame.querySelectorAll("i").length).toBeGreaterThan(3);
  });

  it("draws the rows alone inside a workshop page's own pane", () => {
    at.path = "/admin/questions/inspect";
    const { container } = render(<Loading />);
    const frame = container.querySelector<HTMLElement>("[data-kind]")!;
    expect(frame.dataset.kind).toBe("sheet");
    expect(frame.querySelectorAll("i").length).toBeGreaterThan(3);
  });
});
