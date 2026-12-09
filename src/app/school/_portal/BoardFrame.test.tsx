// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MODE_KEY } from "@/lib/themes/portal-mode";
import BoardFrame from "./BoardFrame";

vi.mock("@/components/portal/PortalFootage", () => ({ default: () => null }));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));

const frame = () => screen.getByRole("main").parentElement!;

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/school/board");
  document.documentElement.removeAttribute("data-kp-mode");
});
afterEach(cleanup);

describe("the classroom screen's light or dark", () => {
  it("wears the one choice every screen keeps, from its first frame", () => {
    localStorage.setItem(MODE_KEY, "light");
    render(<BoardFrame back="/school">Class</BoardFrame>);
    expect(frame()).toHaveAttribute("data-mode", "light");
    expect(document.documentElement).toHaveAttribute("data-kp-mode", "light");
  });

  it("no longer reads the school's old key: a teacher who chose dark since gets dark", () => {
    localStorage.setItem("kp-school-theme", "light");
    localStorage.setItem(MODE_KEY, "dark");
    render(<BoardFrame back="/school">Class</BoardFrame>);
    expect(frame()).toHaveAttribute("data-mode", "dark");
  });

  it("is dark when nothing is kept", () => {
    render(<BoardFrame back="/school">Class</BoardFrame>);
    expect(frame()).toHaveAttribute("data-mode", "dark");
  });
});
