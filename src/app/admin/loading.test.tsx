// @vitest-environment jsdom
// The admin's loading frame: the portal's loading panels in the page area, one tall pane of glass on a
// rebuilt page, the rows alone inside a workshop page's own pane (launch checklist, "Skeleton loaders on
// every loading state", 2026-12-10).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import lib from "@/app/dashboard/student/_portal/library.module.css";

const at = vi.hoisted(() => ({ path: "/admin" }));
vi.mock("next/navigation", () => ({ usePathname: () => at.path }));

import Loading from "./loading";

afterEach(cleanup);

const panes = (el: HTMLElement) =>
  [el, ...el.querySelectorAll("*")].filter((n) => n.classList.contains(lib.glass)).length;

describe("the admin's loading frame", () => {
  it("stands one pane of glass where a rebuilt page's first panel goes", () => {
    at.path = "/admin/bank";
    render(<Loading />);
    const frame = screen.getByRole("status", { name: "Loading" });
    expect(panes(frame)).toBe(1);
    expect(frame.querySelectorAll("i").length).toBeGreaterThan(3);
  });

  it("draws the rows alone inside a workshop page's own pane", () => {
    at.path = "/admin/questions/inspect";
    render(<Loading />);
    const frame = screen.getByRole("status", { name: "Loading" });
    expect(panes(frame)).toBe(0);
    expect(frame.querySelectorAll("i").length).toBeGreaterThan(3);
  });
});
