// @vitest-environment jsdom
// Night is on the page before each screen is painted, also when one screen of an exam takes over from another.
import { useLayoutEffect } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/components/portal/PortalPlace", () => ({ default: () => null }));
import { QuizWorld } from "./QuizWorld";

const root = document.documentElement;
afterEach(cleanup);

it("shows no frame of day at night as one screen takes over from another", () => {
  localStorage.setItem("karman-portal-mode", "dark");
  window.history.replaceState(null, "", "/learn/exam/3");
  const painted: (string | null)[] = [];
  /** Runs after the world's own layout effect, and before the paint. */
  function Screen() {
    useLayoutEffect(() => void painted.push(root.getAttribute("data-kp-mode")), []);
    return <QuizWorld />;
  }
  const { rerender } = render(<Screen key="loading" />);
  rerender(<Screen key="exam" />);
  expect(painted).toEqual(["dark", "dark"]);
  cleanup();
  expect(root.hasAttribute("data-kp-mode")).toBe(false);
});
