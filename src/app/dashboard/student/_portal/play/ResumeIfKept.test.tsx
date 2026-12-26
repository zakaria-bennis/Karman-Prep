// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const loaded = vi.hoisted(() => vi.fn());
vi.mock("../portalData", () => ({ usePortalData: () => ({ viewer: "user_a" }) }));
vi.mock("./ResumePlay", () => {
  loaded();
  return { ResumePlay: () => <p>back in it</p> };
});
const { ResumeIfKept } = await import("./ResumeIfKept");
const { KEPT_KEY, firstLook, resetFirstLook } = await import("./resumeLook");

beforeEach(() => {
  sessionStorage.clear();
  resetFirstLook();
});
afterEach(cleanup);

it("loads nothing when nothing was open, and the look is spent", () => {
  render(<ResumeIfKept />);
  expect(document.documentElement).toHaveAttribute("data-resume-looked", "none");
  expect(loaded).not.toHaveBeenCalled();
  expect(firstLook()).toBe(false);
});

it("brings back what was left open", async () => {
  sessionStorage.setItem(KEPT_KEY, "{}");
  render(<ResumeIfKept />);
  expect(await screen.findByText("back in it")).toBeInTheDocument();
});
